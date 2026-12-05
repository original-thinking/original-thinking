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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-6 bg-stone-950/60 backdrop-blur-sm animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="publish-public-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-stone-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-stone-200 flex items-center justify-between gap-2 bg-[#F4F1EA]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 shrink-0">
              <Globe className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 id="publish-public-modal-title" className="font-bold text-sm sm:text-base text-stone-900 truncate">Make Post Public &amp; Share Link</h3>
              <p className="text-[11px] sm:text-xs text-stone-600 truncate">
                Save or update directly to your Public Repo &amp; generate a zero-login link
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Make Post Public modal"
            className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-200/70 transition shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-teal-700" aria-hidden="true" />
                  <span className="truncate">{successMessage}</span>
                </div>
                {committedUrl && (
                  <a
                    href={committedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-teal-800 hover:underline flex items-center gap-1 shrink-0 font-semibold"
                  >
                    <span>GitHub</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                )}
              </div>

              {generatedShareUrl && (
                <div className="p-2.5 rounded-lg bg-white border border-teal-200 space-y-1.5">
                  <p className="text-[11px] font-semibold text-teal-800 flex items-center gap-1">
                    <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Public Shareable Link (No login required for readers):
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      aria-label="Public shareable URL"
                      type="text"
                      readOnly
                      value={generatedShareUrl}
                      className="flex-1 text-[11px] font-mono bg-[#FCFBF8] border border-stone-200 rounded px-2 py-1 text-stone-800 focus:outline-none min-w-0"
                    />
                    <button
                      type="button"
                      onClick={() => handleCopyShareUrl(generatedShareUrl)}
                      className="px-2.5 py-1 rounded bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                    >
                      {copiedShare ? <Check className="w-3 h-3" aria-hidden="true" /> : <Copy className="w-3 h-3" aria-hidden="true" />}
                      <span>{copiedShare ? 'Copied' : 'Copy'}</span>
                    </button>
                    <a
                      href={generatedShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded bg-stone-100 hover:bg-stone-200 text-stone-700 shrink-0"
                      title="Open public post link"
                    >
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}

          {!githubUser || !publicRepoFullName ? (
            <div className="p-5 rounded-xl bg-[#FCFBF8] border border-stone-200 text-center space-y-3">
              <GithubIcon className="w-9 h-9 text-teal-700 mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-stone-900">
                  {!githubUser ? 'GitHub Account Not Connected' : 'No Public Repository Selected'}
                </p>
                <p className="text-xs text-stone-600">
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
                className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs inline-flex items-center gap-2 transition"
              >
                <GithubIcon className="w-4 h-4" />
                <span>{!githubUser ? 'Connect GitHub Account' : 'Configure Public Repo'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Target Public Repo Banner */}
              <div className="px-3.5 py-2.5 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <FolderGit2 className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                  <span className="text-stone-600 shrink-0">Public Repo:</span>
                  <strong className="text-teal-900 truncate">{publicRepoFullName}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAccountModal();
                  }}
                  className="text-[11px] font-semibold text-teal-700 hover:underline shrink-0"
                >
                  Change
                </button>
              </div>

              {/* Create New vs Update Existing in Public Repo */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSaveMode('create')}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition ${
                    saveMode === 'create'
                      ? 'bg-teal-50 border-teal-500 text-teal-950'
                      : 'bg-[#FCFBF8] border-stone-200 text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <FilePlus2 className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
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
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition disabled:opacity-45 disabled:cursor-not-allowed ${
                    saveMode === 'update'
                      ? 'bg-amber-50 border-amber-400 text-amber-950'
                      : 'bg-[#FCFBF8] border-stone-200 text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <FileEdit className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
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
              <div className="p-3.5 sm:p-4 rounded-xl bg-[#FCFBF8] border border-stone-200 space-y-3">
                <div>
                  <label htmlFor="pub-post-title" className="text-[11px] font-semibold text-stone-600 uppercase tracking-wider block mb-1">
                    Post Title (Optional)
                  </label>
                  <input
                    id="pub-post-title"
                    type="text"
                    value={currentPost.title}
                    onChange={(e) => onUpdatePost({ title: e.target.value })}
                    placeholder="Enter a title for this post..."
                    className="w-full text-xs bg-white border border-stone-300 rounded-lg px-3 py-2 text-stone-900 focus:outline-none focus:border-teal-600"
                  />
                </div>

                {saveMode === 'create' ? (
                  <div>
                    <label htmlFor="pub-post-slug" className="text-[11px] font-semibold text-stone-600 uppercase tracking-wider block mb-1">
                      Public File Path
                    </label>
                    <div className="flex items-center bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-mono">
                      <span className="text-stone-400">posts/</span>
                      <input
                        id="pub-post-slug"
                        type="text"
                        value={newSlug}
                        onChange={(e) => {
                          setIsSlugManuallyEdited(true);
                          setNewSlug(e.target.value);
                        }}
                        className="flex-1 bg-transparent text-teal-800 font-semibold focus:outline-none min-w-0"
                      />
                      <span className="text-stone-400">.md</span>
                    </div>
                    {newSlugConflict && (
                      <p className="text-[11px] text-amber-800 mt-1.5 flex items-center justify-between gap-2">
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
                    <label htmlFor="pub-post-existing" className="text-[11px] font-semibold text-stone-600 uppercase tracking-wider block mb-1">
                      Select Public Post to Update
                    </label>
                    <select
                      id="pub-post-existing"
                      value={selectedExistingId}
                      onChange={(e) => setSelectedExistingId(e.target.value)}
                      className="w-full text-xs font-mono bg-white border border-stone-300 rounded-lg px-3 py-2 text-teal-800 focus:outline-none focus:border-teal-600"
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
                  <label htmlFor="pub-post-commit" className="text-[11px] font-semibold text-stone-600 uppercase tracking-wider block mb-1">
                    Commit Message (Optional)
                  </label>
                  <input
                    id="pub-post-commit"
                    type="text"
                    value={commitMessage}
                    onChange={(e) => setCommitMessage(e.target.value)}
                    placeholder={`Publish post: ${currentPost.title || cleanNewSlug}`}
                    className="w-full text-xs bg-white border border-stone-300 rounded-lg px-3 py-2 text-stone-900 placeholder-stone-400 focus:outline-none focus:border-teal-600"
                  />
                </div>

                {hasDifferentPrivateRepo && (
                  <label className="flex items-start gap-2 pt-1 text-xs text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={removeFromPrivate}
                      onChange={(e) => setRemoveFromPrivate(e.target.checked)}
                      className="mt-0.5 rounded bg-white border-stone-300 text-teal-700"
                    />
                    <span>
                      Move draft out of Private Repo (<code className="text-amber-800 font-semibold text-[11px]">{draftsRepoFullName}</code>) after publishing
                    </span>
                  </label>
                )}
              </div>

              {/* Publish Button */}
              <button
                type="button"
                onClick={handlePublishPublic}
                disabled={isPublishing || (saveMode === 'update' && !selectedExistingId)}
                className="w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs sm:text-sm shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isPublishing ? <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Globe className="w-4 h-4" aria-hidden="true" />}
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
        <div className="px-4 sm:px-6 py-3 border-t border-stone-200 bg-[#F4F1EA] flex items-center justify-between text-xs text-stone-600">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAccountModal();
            }}
            className="text-teal-700 font-semibold hover:underline"
          >
            Repo Settings
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-stone-700 hover:text-stone-900 hover:bg-stone-200/70 transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
