import React, { useState, useEffect } from 'react';
import {
  X, Globe, FilePlus2, FileEdit, RefreshCw, CheckCircle2,
  AlertCircle, ExternalLink, Copy, Check, Link2, FolderGit2
} from 'lucide-react';
import { GithubIcon } from './icons/GithubIcon';
import confetti from 'canvas-confetti';
import { PostData } from '../types';
import {
  GitHubUser, GitHubSavedFile,
  listPostsFromGitHubRepo, getRepoInfo, publishDraftToPublicRepo,
  getDefaultPostSlug, slugifyTitle,
  getStoredDraftsRepo, getStoredPublicRepo, parseOwnerAndRepo
} from '../services/githubStorage';

interface PublishPublicModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPost: PostData;
  onUpdatePost: (updated: Partial<PostData>) => void;
  githubUser: GitHubUser | null;
  onOpenAccountModal: () => void;
}

export const PublishPublicModal: React.FC<PublishPublicModalProps> = ({
  isOpen,
  onClose,
  currentPost,
  onUpdatePost,
  githubUser,
  onOpenAccountModal,
}) => {
  const [token] = useState<string>(() => localStorage.getItem('ot_gh_token') || '');
  const [draftsRepoFullName, setDraftsRepoFullName] = useState<string>(() => getStoredDraftsRepo());
  const [publicRepoFullName, setPublicRepoFullName] = useState<string>(() => getStoredPublicRepo());

  const [existingFiles, setExistingFiles] = useState<GitHubSavedFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);

  const [saveMode, setSaveMode] = useState<'create' | 'update'>('create');
  const [newSlug, setNewSlug] = useState<string>(() => getDefaultPostSlug(currentPost));
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false);
  const [selectedExistingId, setSelectedExistingId] = useState<string>('');
  const [commitMessage, setCommitMessage] = useState<string>('');
  const [removeFromPrivate, setRemoveFromPrivate] = useState<boolean>(true);

  const [isPublishing, setIsPublishing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [committedUrl, setCommittedUrl] = useState('');
  const [generatedShareUrl, setGeneratedShareUrl] = useState('');
  const [copiedShare, setCopiedShare] = useState(false);

  // Sync on open & load existing files from Public Repo
  useEffect(() => {
    if (!isOpen) return;

    const latestPublicRepo = getStoredPublicRepo();
    const latestDraftsRepo = getStoredDraftsRepo();
    const latestToken = localStorage.getItem('ot_gh_token') || token;

    setPublicRepoFullName(latestPublicRepo);
    setDraftsRepoFullName(latestDraftsRepo);
    setErrorMessage('');
    setSuccessMessage('');
    setCommittedUrl('');
    setGeneratedShareUrl(currentPost.publicShareUrl || '');
    setCommitMessage('');
    setIsSlugManuallyEdited(false);
    setNewSlug(getDefaultPostSlug(currentPost));

    if (!githubUser || !latestPublicRepo || !latestToken) {
      setExistingFiles([]);
      return;
    }

    const target = parseOwnerAndRepo(latestPublicRepo, githubUser.login);
    if (!target) return;

    let cancelled = false;
    setLoadingFiles(true);

    (async () => {
      try {
        const repoInfo = await getRepoInfo(latestToken, target.owner, target.repo);
        if (cancelled) return;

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
          setErrorMessage(err.message || 'Could not inspect public repository');
        }
      } finally {
        if (!cancelled) setLoadingFiles(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, githubUser]);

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

  const handlePublishPublic = async () => {
    const activeToken = localStorage.getItem('ot_gh_token') || token;
    if (!activeToken || !githubUser) return;

    const publicTarget = parseOwnerAndRepo(publicRepoFullName, githubUser.login);
    if (!publicTarget) {
      setErrorMessage('No Public Published repository selected.');
      return;
    }

    const chosenSlug =
      saveMode === 'update'
        ? selectedExistingId
        : slugifyTitle(newSlug) || getDefaultPostSlug(currentPost);

    if (!chosenSlug) {
      setErrorMessage('Please specify a valid filename or select an existing public post.');
      return;
    }

    const privateTarget = parseOwnerAndRepo(draftsRepoFullName, githubUser.login);

    setIsPublishing(true);
    setErrorMessage('');
    setSuccessMessage('');
    setCommittedUrl('');

    try {
      // If creating a new public post and file already exists, guard against unintended overwrite
      if (saveMode === 'create' && existingFiles.some((f) => f.id === chosenSlug)) {
        throw new Error(
          `A public post already exists at "posts/${chosenSlug}.md". Choose a different filename or switch to "Update Existing".`
        );
      }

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
          : saveMode === 'update'
          ? `Updated public post at ${publicTarget.owner}/${publicTarget.repo}/${pubResult.path}`
          : `Published new public post at ${publicTarget.owner}/${publicTarget.repo}/${pubResult.path}`
      );

      confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });

      const updatedFiles = await listPostsFromGitHubRepo(
        activeToken,
        publicTarget.owner,
        publicTarget.repo,
        pubResult.branch
      );
      setExistingFiles(updatedFiles);
      setSelectedExistingId(pubResult.slug);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to publish post to public repository');
    } finally {
      setIsPublishing(false);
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
              <Globe className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base text-white truncate">Make Post Public &amp; Share Link</h3>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                Save or update directly to your Public Repo &amp; generate a zero-login link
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

          {!githubUser || !publicRepoFullName ? (
            <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 text-center space-y-3">
              <GithubIcon className="w-9 h-9 text-emerald-400 mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-white">
                  {!githubUser ? 'GitHub Account Not Connected' : 'No Public Repository Selected'}
                </p>
                <p className="text-xs text-slate-400">
                  {!githubUser
                    ? 'Connect your GitHub account and choose a Public Published repository to create shareable links.'
                    : 'Select or create a Public Published repository in your GitHub Account settings.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAccountModal();
                }}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-indigo-600 hover:from-emerald-400 hover:to-indigo-500 text-white font-bold text-xs inline-flex items-center gap-2 transition"
              >
                <GithubIcon className="w-4 h-4" />
                <span>{!githubUser ? 'Connect GitHub Account' : 'Configure Public Repo'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Target Public Repo Banner */}
              <div className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-emerald-500/30 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <FolderGit2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-slate-400 shrink-0">Public Repo:</span>
                  <strong className="text-emerald-300 truncate">{publicRepoFullName}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAccountModal();
                  }}
                  className="text-[11px] text-indigo-400 hover:underline shrink-0"
                >
                  Change
                </button>
              </div>

              {/* Create New vs Update Existing in Public Repo */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSaveMode('create')}
                  className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-2 transition ${
                    saveMode === 'create'
                      ? 'bg-slate-800 border-emerald-500 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <FilePlus2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Create New Public Post</span>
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
                      : 'No Public Posts Yet'}
                  </span>
                </button>
              </div>

              {/* Title, File Path & Commit Message */}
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
                    className="w-full text-xs bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {saveMode === 'create' ? (
                  <div>
                    <label className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block mb-1">
                      Public File Path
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
                        className="flex-1 bg-transparent text-emerald-400 focus:outline-none min-w-0"
                      />
                      <span className="text-slate-500">.md</span>
                    </div>
                    {newSlugConflict && (
                      <p className="text-[11px] text-amber-400 mt-1.5 flex items-center justify-between gap-2">
                        <span>Public post already exists. Rename or switch to Update Existing.</span>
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
                      Select Public Post to Update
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
                    placeholder={`Publish post: ${currentPost.title || cleanNewSlug}`}
                    className="w-full text-xs bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 placeholder-slate-600 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {hasDifferentPrivateRepo && (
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

              {/* Publish Button */}
              <button
                type="button"
                onClick={handlePublishPublic}
                disabled={isPublishing || (saveMode === 'update' && !selectedExistingId)}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-indigo-600 hover:from-emerald-400 hover:to-indigo-500 text-slate-950 font-bold text-xs sm:text-sm shadow-lg shadow-emerald-500/20 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isPublishing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
                <span>
                  {isPublishing
                    ? 'Publishing to Public Repo...'
                    : saveMode === 'update'
                    ? 'Update Public Post & Share Link'
                    : 'Publish to Public Repo & Create Link'}
                </span>
              </button>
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
