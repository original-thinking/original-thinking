import React, { useState, useEffect } from 'react';
import {
  X, Save, FilePlus2, FileEdit, RefreshCw, CheckCircle2,
  AlertCircle, ExternalLink, Lock
} from 'lucide-react';
import { GithubIcon } from './icons/GithubIcon';
import confetti from 'canvas-confetti';
import { PostData } from '../types';
import {
  GitHubUser, GitHubSavedFile,
  listPostsFromGitHubRepo, getRepoInfo, savePostToGitHubRepo,
  getDefaultPostSlug, slugifyTitle,
  getStoredDraftsRepo, getStoredPublicRepo, parseOwnerAndRepo
} from '../services/githubStorage';

interface SavePostModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPost: PostData;
  onUpdatePost: (updated: Partial<PostData>) => void;
  githubUser: GitHubUser | null;
  onOpenAccountModal: () => void;
}

export const SavePostModal: React.FC<SavePostModalProps> = ({
  isOpen,
  onClose,
  currentPost,
  onUpdatePost,
  githubUser,
  onOpenAccountModal,
}) => {
  const [token] = useState<string>(() => localStorage.getItem('ot_gh_token') || '');
  const [draftsRepoFullName, setDraftsRepoFullName] = useState<string>(() => getStoredDraftsRepo());

  const [defaultBranch, setDefaultBranch] = useState<string | undefined>(undefined);
  const [existingFiles, setExistingFiles] = useState<GitHubSavedFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);

  const [saveMode, setSaveMode] = useState<'create' | 'update'>('create');
  const [newSlug, setNewSlug] = useState<string>(() => getDefaultPostSlug(currentPost));
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false);
  const [selectedExistingId, setSelectedExistingId] = useState<string>('');
  const [commitMessage, setCommitMessage] = useState<string>('');

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [committedUrl, setCommittedUrl] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    const latestDraftsRepo = getStoredDraftsRepo();
    const latestToken = localStorage.getItem('ot_gh_token') || token;

    setDraftsRepoFullName(latestDraftsRepo);
    setErrorMessage('');
    setSuccessMessage('');
    setCommittedUrl('');
    setCommitMessage('');
    setIsSlugManuallyEdited(false);
    setNewSlug(getDefaultPostSlug(currentPost));

    if (!githubUser || !latestDraftsRepo || !latestToken) {
      setExistingFiles([]);
      return;
    }

    const target = parseOwnerAndRepo(latestDraftsRepo, githubUser.login);
    if (!target) return;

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
          setErrorMessage(err.message || 'Could not inspect private drafts repository');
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

  const handleSave = async () => {
    const activeToken = localStorage.getItem('ot_gh_token') || token;
    if (!activeToken || !githubUser) return;

    const target = parseOwnerAndRepo(draftsRepoFullName, githubUser.login);
    if (!target) {
      setErrorMessage('No Private Drafts repository selected.');
      return;
    }

    const chosenSlug =
      saveMode === 'update'
        ? selectedExistingId
        : slugifyTitle(newSlug) || getDefaultPostSlug(currentPost);

    if (!chosenSlug) {
      setErrorMessage('Please specify a valid filename or select an existing draft.');
      return;
    }

    setIsSaving(true);
    setErrorMessage('');
    setSuccessMessage('');
    setCommittedUrl('');

    try {
      const configuredPublicRepo = getStoredPublicRepo();
      const shouldClearPublicMeta =
        saveMode === 'create' ||
        Boolean(
          configuredPublicRepo &&
            draftsRepoFullName !== configuredPublicRepo &&
            currentPost.publishedRepo === draftsRepoFullName
        );

      const postForDraftSave: PostData = shouldClearPublicMeta
        ? {
            ...currentPost,
            publishedRepo: undefined,
            publicShareUrl: undefined,
          }
        : currentPost;

      const result = await savePostToGitHubRepo(
        activeToken,
        target.owner,
        target.repo,
        postForDraftSave,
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
        createdAt:
          saveMode === 'create'
            ? new Date().toISOString()
            : currentPost.createdAt || new Date().toISOString(),
        ...(shouldClearPublicMeta
          ? { publishedRepo: undefined, publicShareUrl: undefined }
          : {}),
      });

      setCommittedUrl(result.html_url);
      setSuccessMessage(
        saveMode === 'update'
          ? `Updated private draft at ${target.owner}/${target.repo}/${result.path}`
          : `Saved new private draft at ${target.owner}/${target.repo}/${result.path}`
      );

      confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });

      const updatedFiles = await listPostsFromGitHubRepo(
        activeToken,
        target.owner,
        target.repo,
        defaultBranch
      );
      setExistingFiles(updatedFiles);
      setSelectedExistingId(result.slug);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to save draft to GitHub');
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  const cleanNewSlug = slugifyTitle(newSlug) || getDefaultPostSlug(currentPost);
  const newSlugConflict =
    saveMode === 'create' && existingFiles.some((f) => f.id === cleanNewSlug);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-6 bg-stone-950/60 backdrop-blur-sm animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-post-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-stone-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-stone-200 flex items-center justify-between gap-2 bg-[#F4F1EA]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-amber-100 border border-amber-200 text-amber-800 shrink-0">
              <Save className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 id="save-post-modal-title" className="font-bold text-sm sm:text-base text-stone-900 truncate">Save Private Draft</h3>
              <p className="text-[11px] sm:text-xs text-stone-600 truncate">
                Create a new draft or update an existing draft in your Private Repo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Save Private Draft modal"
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
            <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-xs flex items-center justify-between gap-2">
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
          )}

          {!githubUser || !draftsRepoFullName ? (
            <div className="p-5 rounded-xl bg-[#FCFBF8] border border-stone-200 text-center space-y-3">
              <GithubIcon className="w-9 h-9 text-amber-600 mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-stone-900">
                  {!githubUser ? 'GitHub Account Not Connected' : 'No Private Drafts Repository Selected'}
                </p>
                <p className="text-xs text-stone-600">
                  {!githubUser
                    ? 'Connect your GitHub account to save drafts privately in your repository.'
                    : 'Select or create a Private Drafts repository in your GitHub Account settings.'}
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
                <span>{!githubUser ? 'Connect GitHub Account' : 'Configure Private Repo'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Target Private Repo Banner */}
              <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Lock className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                  <span className="text-stone-600 shrink-0">Private Repo:</span>
                  <strong className="text-amber-950 truncate">{draftsRepoFullName}</strong>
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

              {/* Create New vs Update Existing */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSaveMode('create')}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition ${
                    saveMode === 'create'
                      ? 'bg-amber-50 border-amber-400 text-amber-950'
                      : 'bg-[#FCFBF8] border-stone-200 text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <FilePlus2 className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                  <span>Create New Draft</span>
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
                      ? 'bg-teal-50 border-teal-500 text-teal-950'
                      : 'bg-[#FCFBF8] border-stone-200 text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <FileEdit className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                  <span>
                    {loadingFiles
                      ? 'Checking repo...'
                      : existingFiles.length > 0
                      ? `Update Existing (${existingFiles.length})`
                      : 'No Drafts Yet'}
                  </span>
                </button>
              </div>

              {/* Title, File & Commit Message */}
              <div className="p-3.5 sm:p-4 rounded-xl bg-[#FCFBF8] border border-stone-200 space-y-3">
                <div>
                  <label htmlFor="save-draft-title" className="text-[11px] font-semibold text-stone-600 uppercase tracking-wider block mb-1">
                    Post Title (Optional)
                  </label>
                  <input
                    id="save-draft-title"
                    type="text"
                    value={currentPost.title}
                    onChange={(e) => onUpdatePost({ title: e.target.value })}
                    placeholder="Enter a title for this draft..."
                    className="w-full text-xs bg-white border border-stone-300 rounded-lg px-3 py-2 text-stone-900 focus:outline-none focus:border-teal-600"
                  />
                </div>

                {saveMode === 'create' ? (
                  <div>
                    <label htmlFor="save-draft-slug" className="text-[11px] font-semibold text-stone-600 uppercase tracking-wider block mb-1">
                      Draft File Path
                    </label>
                    <div className="flex items-center bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-mono">
                      <span className="text-stone-400">posts/</span>
                      <input
                        id="save-draft-slug"
                        type="text"
                        value={newSlug}
                        onChange={(e) => {
                          setIsSlugManuallyEdited(true);
                          setNewSlug(e.target.value);
                        }}
                        className="flex-1 bg-transparent text-amber-800 font-semibold focus:outline-none min-w-0"
                      />
                      <span className="text-stone-400">.md</span>
                    </div>
                    {newSlugConflict && (
                      <p className="text-[11px] text-amber-800 mt-1.5 flex items-center justify-between gap-2">
                        <span>Draft already exists. Rename or switch to Update Existing.</span>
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
                    <label htmlFor="save-draft-existing" className="text-[11px] font-semibold text-stone-600 uppercase tracking-wider block mb-1">
                      Select Existing Draft to Update
                    </label>
                    <select
                      id="save-draft-existing"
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
                  <label htmlFor="save-draft-commit" className="text-[11px] font-semibold text-stone-600 uppercase tracking-wider block mb-1">
                    Commit Message (Optional)
                  </label>
                  <input
                    id="save-draft-commit"
                    type="text"
                    value={commitMessage}
                    onChange={(e) => setCommitMessage(e.target.value)}
                    placeholder={
                      saveMode === 'update'
                        ? `Update post: ${currentPost.title || selectedExistingId}`
                        : `Create post: ${currentPost.title || cleanNewSlug}`
                    }
                    className="w-full text-xs bg-white border border-stone-300 rounded-lg px-3 py-2 text-stone-900 placeholder-stone-400 focus:outline-none focus:border-teal-600"
                  />
                </div>
              </div>

              {/* Save Button */}
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving || (saveMode === 'update' && !selectedExistingId)}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs sm:text-sm shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSaving ? <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Save className="w-4 h-4" aria-hidden="true" />}
                <span>
                  {isSaving
                    ? 'Saving Draft...'
                    : saveMode === 'update'
                    ? 'Update Private Draft on GitHub'
                    : 'Save New Private Draft on GitHub'}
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
