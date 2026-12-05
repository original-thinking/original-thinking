import React, { useState, useEffect } from 'react';
import {
  X, Save, FilePlus2, FileEdit, RefreshCw, CheckCircle2,
  AlertCircle, ExternalLink, Lock, Globe, Copy, Check, Link2
} from 'lucide-react';
import { GithubIcon } from './icons/GithubIcon';
import confetti from 'canvas-confetti';
import { PostData } from '../types';
import {
  GitHubUser, GitHubSavedFile,
  listPostsFromGitHubRepo, getRepoInfo, savePostToGitHubRepo,
  publishDraftToPublicRepo, getDefaultPostSlug, slugifyTitle,
  getStoredDraftsRepo, getStoredPublicRepo, parseOwnerAndRepo
} from '../services/githubStorage';

interface SavePostModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPost: PostData;
  onUpdatePost: (updated: Partial<PostData>) => void;
  githubUser: GitHubUser | null;
  onOpenAccountModal: () => void;
  initialDestination?: 'drafts' | 'public';
}

export const SavePostModal: React.FC<SavePostModalProps> = ({
  isOpen,
  onClose,
  currentPost,
  onUpdatePost,
  githubUser,
  onOpenAccountModal,
  initialDestination = 'drafts',
}) => {
  const [token] = useState<string>(() => localStorage.getItem('ot_gh_token') || '');
  const [draftsRepoFullName, setDraftsRepoFullName] = useState<string>(() => getStoredDraftsRepo());
  const [publicRepoFullName, setPublicRepoFullName] = useState<string>(() => getStoredPublicRepo());

  const [destination, setDestination] = useState<'drafts' | 'public'>(initialDestination);
  const [defaultBranch, setDefaultBranch] = useState<string | undefined>(undefined);
  const [existingFiles, setExistingFiles] = useState<GitHubSavedFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);

  const [saveMode, setSaveMode] = useState<'create' | 'update'>('create');
  const [newSlug, setNewSlug] = useState<string>(() => getDefaultPostSlug(currentPost));
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false);
  const [selectedExistingId, setSelectedExistingId] = useState<string>('');
  const [commitMessage, setCommitMessage] = useState<string>('');
  const [removeFromPrivate, setRemoveFromPrivate] = useState<boolean>(true);

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [committedUrl, setCommittedUrl] = useState('');
  const [generatedShareUrl, setGeneratedShareUrl] = useState('');
  const [copiedShare, setCopiedShare] = useState(false);

  const activeRepoFullName = destination === 'drafts' ? draftsRepoFullName : publicRepoFullName;

  // Sync on open
  useEffect(() => {
    if (!isOpen) return;
    setDestination(initialDestination);
    setDraftsRepoFullName(getStoredDraftsRepo());
    setPublicRepoFullName(getStoredPublicRepo());
    setErrorMessage('');
    setSuccessMessage('');
    setCommittedUrl('');
    setGeneratedShareUrl(currentPost.publicShareUrl || '');
    setCommitMessage('');
    setIsSlugManuallyEdited(false);
    setNewSlug(getDefaultPostSlug(currentPost));
  }, [isOpen, initialDestination]);

  // Load existing files when destination or repo changes
  useEffect(() => {
    if (!isOpen || !githubUser) return;

    const latestToken = localStorage.getItem('ot_gh_token') || token;
    const target = parseOwnerAndRepo(activeRepoFullName, githubUser.login);
    if (!latestToken || !target) {
      setExistingFiles([]);
      return;
    }

    let cancelled = false;
    setLoadingFiles(true);

    (async () => {
      try {
        const repoInfo = await getRepoInfo(latestToken, target.owner, target.repo);
        if (cancelled) return;
        setDefaultBranch(repoInfo.default_branch);

        const files = await listPostsFromGitHubRepo(
          latestToken,
          target.owner,
          target.repo,
          repoInfo.default_branch
        );
        if (cancelled) return;
        setExistingFiles(files);

        const matchingExisting = files.find((f) => f.id === currentPost.id);
        if (matchingExisting) {
          setSaveMode('update');
          setSelectedExistingId(matchingExisting.id);
        } else {
          setSaveMode('create');
          setSelectedExistingId(files[0]?.id || '');
        }
      } catch (err: any) {
        if (!cancelled) {
          setErrorMessage(err.message || 'Could not inspect target repository');
        }
      } finally {
        if (!cancelled) setLoadingFiles(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, githubUser, activeRepoFullName]);

  useEffect(() => {
    if (!isSlugManuallyEdited) {
      setNewSlug(getDefaultPostSlug(currentPost));
    }
  }, [currentPost.title, isSlugManuallyEdited]);

  const handleCopyShareUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  const handleSave = async () => {
    const activeToken = localStorage.getItem('ot_gh_token') || token;
    if (!activeToken || !githubUser) return;

    const chosenSlug =
      saveMode === 'update'
        ? selectedExistingId
        : slugifyTitle(newSlug) || getDefaultPostSlug(currentPost);

    if (!chosenSlug) {
      setErrorMessage('Please specify a valid filename or select an existing post.');
      return;
    }

    setIsSaving(true);
    setErrorMessage('');
    setSuccessMessage('');
    setCommittedUrl('');

    try {
      if (destination === 'drafts') {
        const target = parseOwnerAndRepo(draftsRepoFullName, githubUser.login);
        if (!target) throw new Error('No Private Drafts repository selected.');

        const result = await savePostToGitHubRepo(
          activeToken,
          target.owner,
          target.repo,
          currentPost,
          defaultBranch,
          chosenSlug,
          {
            mode: saveMode,
            commitMessage: commitMessage.trim() || undefined,
          }
        );

        onUpdatePost({
          id: result.slug,
          savedAt: new Date().toISOString(),
          createdAt: currentPost.createdAt || new Date().toISOString(),
        });

        setCommittedUrl(result.html_url);
        setSuccessMessage(
          saveMode === 'update'
            ? `Updated draft at ${target.owner}/${target.repo}/${result.path}`
            : `Saved new draft at ${target.owner}/${target.repo}/${result.path}`
        );

        const updatedFiles = await listPostsFromGitHubRepo(
          activeToken,
          target.owner,
          target.repo,
          defaultBranch
        );
        setExistingFiles(updatedFiles);
        setSelectedExistingId(result.slug);
      } else {
        // PUBLISH TO PUBLIC REPO & CREATE SHARE LINK
        const publicTarget = parseOwnerAndRepo(publicRepoFullName, githubUser.login);
        if (!publicTarget) throw new Error('No Public Published repository selected.');

        const privateTarget = parseOwnerAndRepo(draftsRepoFullName, githubUser.login);

        const pubResult = await publishDraftToPublicRepo({
          token: activeToken,
          publicOwner: publicTarget.owner,
          publicRepo: publicTarget.repo,
          post: currentPost,
          slug: chosenSlug,
          commitMessage: commitMessage.trim() || undefined,
          privateOwner: privateTarget?.owner,
          privateRepo: privateTarget?.repo,
          sourcePrivateSlug: currentPost.id,
          removeFromPrivate,
        });

        onUpdatePost({
          id: pubResult.slug,
          savedAt: new Date().toISOString(),
          createdAt: currentPost.createdAt || new Date().toISOString(),
          publishedRepo: `${publicTarget.owner}/${publicTarget.repo}`,
          publicShareUrl: pubResult.shareUrl,
        });

        setCommittedUrl(pubResult.html_url);
        setGeneratedShareUrl(pubResult.shareUrl);
        setSuccessMessage(
          pubResult.removedFromPrivate
            ? `Published to ${publicTarget.owner}/${publicTarget.repo} & moved out of Private Drafts!`
            : `Published to ${publicTarget.owner}/${publicTarget.repo} with public share link!`
        );

        const updatedFiles = await listPostsFromGitHubRepo(
          activeToken,
          publicTarget.owner,
          publicTarget.repo,
          pubResult.branch
        );
        setExistingFiles(updatedFiles);
        setSelectedExistingId(pubResult.slug);
      }

      confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to save post to GitHub');
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  const cleanNewSlug = slugifyTitle(newSlug) || getDefaultPostSlug(currentPost);
  const newSlugConflict =
    saveMode === 'create' && existingFiles.some((f) => f.id === cleanNewSlug);
  const hasDifferentPrivateRepo =
    Boolean(draftsRepoFullName) &&
    Boolean(publicRepoFullName) &&
    draftsRepoFullName !== publicRepoFullName;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-6 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-950/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-slate-800 border border-slate-700 text-white shrink-0">
              {destination === 'public' ? (
                <Globe className="w-5 h-5 text-emerald-400" />
              ) : (
                <Save className="w-5 h-5 text-amber-400" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base text-white truncate">
                {destination === 'public' ? 'Publish & Create Share Link' : 'Save Draft to GitHub'}
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                Save privately as a draft or publish to your Public Repo with a share link
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span className="truncate">{successMessage}</span>
                </div>
                {committedUrl && (
                  <a
                    href={committedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald-200 hover:underline flex items-center gap-1 shrink-0 font-semibold"
                  >
                    <span>GitHub</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              {generatedShareUrl && (
                <div className="p-2.5 rounded-lg bg-slate-950/90 border border-emerald-500/30 space-y-1.5">
                  <p className="text-[11px] font-semibold text-emerald-300 flex items-center gap-1">
                    <Link2 className="w-3.5 h-3.5" />
                    Public Shareable Link (No login required for readers):
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={generatedShareUrl}
                      className="flex-1 text-[11px] font-mono bg-slate-900 border border-slate-800 rounded px-2 py-1 text-slate-200 focus:outline-none min-w-0"
                    />
                    <button
                      type="button"
                      onClick={() => handleCopyShareUrl(generatedShareUrl)}
                      className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                    >
                      {copiedShare ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedShare ? 'Copied' : 'Copy'}</span>
                    </button>
                    <a
                      href={generatedShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 shrink-0"
                      title="Open public post link"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}

          {!githubUser ? (
            <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 text-center space-y-3">
              <GithubIcon className="w-9 h-9 text-amber-400 mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-white">GitHub Account Not Connected</p>
                <p className="text-xs text-slate-400">
                  Connect your GitHub account to save drafts privately or publish public shareable posts.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAccountModal();
                }}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-indigo-600 hover:from-amber-400 hover:to-indigo-500 text-white font-bold text-xs inline-flex items-center gap-2 transition"
              >
                <GithubIcon className="w-4 h-4" />
                <span>Connect GitHub Account</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* DESTINATION TOGGLE: PRIVATE DRAFTS vs PUBLIC SHARE LINK */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setDestination('drafts');
                    setErrorMessage('');
                  }}
                  className={`p-3 rounded-xl border text-left transition ${
                    destination === 'drafts'
                      ? 'bg-amber-500/15 border-amber-500 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Lock className={`w-4 h-4 ${destination === 'drafts' ? 'text-amber-400' : 'text-slate-500'}`} />
                    <span>Save Private Draft</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 truncate">
                    {draftsRepoFullName || 'Select private repo'}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDestination('public');
                    setErrorMessage('');
                  }}
                  className={`p-3 rounded-xl border text-left transition ${
                    destination === 'public'
                      ? 'bg-emerald-500/15 border-emerald-500 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Globe className={`w-4 h-4 ${destination === 'public' ? 'text-emerald-400' : 'text-slate-500'}`} />
                    <span>Publish &amp; Create Link</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 truncate">
                    {publicRepoFullName || 'Select public repo'}
                  </p>
                </button>
              </div>

              {!activeRepoFullName ? (
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-center space-y-2.5">
                  <p className="text-xs text-slate-300">
                    {destination === 'public'
                      ? 'No Public Published repository configured yet.'
                      : 'No Private Drafts repository configured yet.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAccountModal();
                    }}
                    className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition"
                  >
                    Configure Repository in GitHub Settings
                  </button>
                </div>
              ) : (
                <>
                  {/* Create New vs Update Existing */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSaveMode('create')}
                      className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-2 transition ${
                        saveMode === 'create'
                          ? 'bg-slate-800 border-indigo-500 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <FilePlus2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>Create New Post</span>
                    </button>

                    <button
                      type="button"
                      disabled={existingFiles.length === 0 && !loadingFiles}
                      onClick={() => {
                        setSaveMode('update');
                        if (!selectedExistingId && existingFiles.length > 0) {
                          setSelectedExistingId(existingFiles[0].id);
                        }
                      }}
                      className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-2 transition disabled:opacity-45 disabled:cursor-not-allowed ${
                        saveMode === 'update'
                          ? 'bg-slate-800 border-indigo-500 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <FileEdit className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                      <span>
                        {loadingFiles
                          ? 'Checking repo...'
                          : existingFiles.length > 0
                          ? `Update Existing (${existingFiles.length})`
                          : 'No Existing Files'}
                      </span>
                    </button>
                  </div>

                  {/* Title, File & Commit Message */}
                  <div className="p-3.5 sm:p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
                    <div>
                      <label className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block mb-1">
                        Post Title (Optional)
                      </label>
                      <input
                        type="text"
                        value={currentPost.title}
                        onChange={(e) => onUpdatePost({ title: e.target.value })}
                        placeholder="Enter a title for this post..."
                        className="w-full text-xs bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    {saveMode === 'create' ? (
                      <div>
                        <label className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block mb-1">
                          File Path in <code className="text-amber-300">{activeRepoFullName}</code>
                        </label>
                        <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs font-mono">
                          <span className="text-slate-500">posts/</span>
                          <input
                            type="text"
                            value={newSlug}
                            onChange={(e) => {
                              setIsSlugManuallyEdited(true);
                              setNewSlug(e.target.value);
                            }}
                            className="flex-1 bg-transparent text-amber-400 focus:outline-none min-w-0"
                          />
                          <span className="text-slate-500">.md</span>
                        </div>
                        {newSlugConflict && (
                          <p className="text-[11px] text-amber-400 mt-1.5 flex items-center justify-between gap-2">
                            <span>File already exists. Rename or switch to Update Existing.</span>
                            <button
                              type="button"
                              onClick={() => {
                                setSaveMode('update');
                                setSelectedExistingId(cleanNewSlug);
                              }}
                              className="underline font-semibold shrink-0"
                            >
                              Switch to Update
                            </button>
                          </p>
                        )}
                      </div>
                    ) : (
                      <div>
                        <label className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block mb-1">
                          Select Existing Post in <code className="text-indigo-300">{activeRepoFullName}</code>
                        </label>
                        <select
                          value={selectedExistingId}
                          onChange={(e) => setSelectedExistingId(e.target.value)}
                          className="w-full text-xs font-mono bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-indigo-300 focus:outline-none focus:border-indigo-500"
                        >
                          {existingFiles.map((f) => (
                            <option key={f.sha} value={f.id}>
                              {f.path}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div>
                      <label className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block mb-1">
                        Commit Message (Optional)
                      </label>
                      <input
                        type="text"
                        value={commitMessage}
                        onChange={(e) => setCommitMessage(e.target.value)}
                        placeholder={
                          destination === 'public'
                            ? `Publish post: ${currentPost.title || cleanNewSlug}`
                            : saveMode === 'update'
                            ? `Update post: ${currentPost.title || selectedExistingId}`
                            : `Create post: ${currentPost.title || cleanNewSlug}`
                        }
                        className="w-full text-xs bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    {destination === 'public' && hasDifferentPrivateRepo && (
                      <label className="flex items-start gap-2 pt-1 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={removeFromPrivate}
                          onChange={(e) => setRemoveFromPrivate(e.target.checked)}
                          className="mt-0.5 rounded bg-slate-800 border-slate-700 text-emerald-500"
                        />
                        <span>
                          Move draft out of Private Repo (<code className="text-amber-300 text-[11px]">{draftsRepoFullName}</code>) after publishing
                        </span>
                      </label>
                    )}
                  </div>

                  {/* Save / Publish Button */}
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={isSaving || (saveMode === 'update' && !selectedExistingId)}
                    className={`w-full py-3 rounded-xl font-bold text-xs sm:text-sm shadow-lg transition flex items-center justify-center gap-2 disabled:opacity-50 ${
                      destination === 'public'
                        ? 'bg-gradient-to-r from-emerald-500 to-indigo-600 hover:from-emerald-400 hover:to-indigo-500 text-slate-950 shadow-emerald-500/20'
                        : 'bg-gradient-to-r from-amber-500 via-amber-600 to-indigo-600 hover:from-amber-400 hover:to-indigo-500 text-slate-950 shadow-amber-500/20'
                    }`}
                  >
                    {isSaving ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : destination === 'public' ? (
                      <Globe className="w-4 h-4" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>
                      {isSaving
                        ? destination === 'public'
                          ? 'Publishing & Creating Link...'
                          : 'Saving Draft...'
                        : destination === 'public'
                        ? 'Move to Public Repo & Create Share Link'
                        : saveMode === 'update'
                        ? 'Update Private Draft on GitHub'
                        : 'Save New Private Draft on GitHub'}
                    </span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between text-xs text-slate-400">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAccountModal();
            }}
            className="text-indigo-400 hover:underline"
          >
            Repo Settings
          </button>
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
