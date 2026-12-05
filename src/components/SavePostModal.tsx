import React, { useState, useEffect } from 'react';
import {
  X, Save, FilePlus2, FileEdit, RefreshCw, CheckCircle2,
  AlertCircle, ExternalLink, FolderGit2
} from 'lucide-react';
import { GithubIcon } from './icons/GithubIcon';
import confetti from 'canvas-confetti';
import { PostData } from '../types';
import {
  GitHubUser, GitHubSavedFile,
  listPostsFromGitHubRepo, getRepoInfo, savePostToGitHubRepo,
  getDefaultPostSlug, slugifyTitle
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
  const [selectedRepoFullName, setSelectedRepoFullName] = useState<string>(
    () => localStorage.getItem('ot_gh_repo') || ''
  );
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

  const parseOwnerAndRepo = (fullName: string): { owner: string; repo: string } | null => {
    if (!fullName) return null;
    if (fullName.includes('/')) {
      const [owner, repo] = fullName.split('/');
      if (owner && repo) return { owner, repo };
    }
    if (githubUser?.login) {
      return { owner: githubUser.login, repo: fullName };
    }
    return null;
  };

  // Refresh repo info & existing posts whenever modal opens
  useEffect(() => {
    if (!isOpen) return;

    const latestRepo = localStorage.getItem('ot_gh_repo') || '';
    const latestToken = localStorage.getItem('ot_gh_token') || token;
    setSelectedRepoFullName(latestRepo);
    setErrorMessage('');
    setSuccessMessage('');
    setCommittedUrl('');
    setCommitMessage('');
    setIsSlugManuallyEdited(false);
    setNewSlug(getDefaultPostSlug(currentPost));

    if (!githubUser || !latestRepo || !latestToken) return;

    const target = parseOwnerAndRepo(latestRepo);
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
          setErrorMessage(err.message || 'Could not inspect target repository');
        }
      } finally {
        if (!cancelled) setLoadingFiles(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, githubUser]);

  // Keep newSlug synced with post title unless manually edited
  useEffect(() => {
    if (!isSlugManuallyEdited) {
      setNewSlug(getDefaultPostSlug(currentPost));
    }
  }, [currentPost.title, isSlugManuallyEdited]);

  const handleSave = async () => {
    const activeToken = localStorage.getItem('ot_gh_token') || token;
    const target = parseOwnerAndRepo(selectedRepoFullName);
    if (!activeToken || !target) return;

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
          ? `Updated ${target.owner}/${target.repo}/${result.path}`
          : `Created new post at ${target.owner}/${target.repo}/${result.path}`
      );
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });

      // Refresh file list
      const updatedFiles = await listPostsFromGitHubRepo(
        activeToken,
        target.owner,
        target.repo,
        defaultBranch
      );
      setExistingFiles(updatedFiles);
      setSelectedExistingId(result.slug);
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-6 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header (reuses GitHub Account Modal styling) */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-950/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-slate-800 border border-slate-700 text-white shrink-0">
              <Save className="w-5 h-5 text-amber-400" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base text-white truncate">Save Post to GitHub</h3>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                Create a new post file or update an existing post in your repo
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
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center justify-between gap-2">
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
                  <span>View</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}

          {!githubUser || !selectedRepoFullName ? (
            <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 text-center space-y-3">
              <GithubIcon className="w-9 h-9 text-amber-400 mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-white">
                  {!githubUser ? 'GitHub Account Not Connected' : 'No Target Repository Selected'}
                </p>
                <p className="text-xs text-slate-400">
                  {!githubUser
                    ? 'Connect your GitHub account and choose a repository to save posts.'
                    : 'Select or create a repository in your GitHub Account settings first.'}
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
                <span>{!githubUser ? 'Connect GitHub Account' : 'Select Repository'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Target Repo Banner */}
              <div className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <FolderGit2 className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="text-slate-400 shrink-0">Repo:</span>
                  <strong className="text-amber-300 truncate">{selectedRepoFullName}</strong>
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

              {/* Save Mode Selector: Create New vs Update Existing */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSaveMode('create')}
                  className={`p-3 rounded-xl border text-left transition ${
                    saveMode === 'create'
                      ? 'bg-amber-500/15 border-amber-500 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <FilePlus2 className={`w-4 h-4 ${saveMode === 'create' ? 'text-amber-400' : 'text-slate-500'}`} />
                    <span>Create New Post</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Save as a brand-new file in <code className="text-amber-300">posts/</code>
                  </p>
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
                  className={`p-3 rounded-xl border text-left transition disabled:opacity-45 disabled:cursor-not-allowed ${
                    saveMode === 'update'
                      ? 'bg-indigo-600/20 border-indigo-500 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <FileEdit className={`w-4 h-4 ${saveMode === 'update' ? 'text-indigo-400' : 'text-slate-500'}`} />
                    <span>Update Existing Post</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {loadingFiles
                      ? 'Loading existing posts...'
                      : existingFiles.length > 0
                      ? `Overwrite one of ${existingFiles.length} saved posts`
                      : 'No existing posts in repo yet'}
                  </p>
                </button>
              </div>

              {/* Post Title (Optional) */}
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
                      New File Path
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
                      Select Existing Post to Update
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
                      saveMode === 'update'
                        ? `Update post: ${currentPost.title || selectedExistingId}`
                        : `Create post: ${currentPost.title || cleanNewSlug}`
                    }
                    className="w-full text-xs bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Save Action Button */}
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving || (saveMode === 'update' && !selectedExistingId)}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 via-amber-600 to-indigo-600 hover:from-amber-400 hover:to-indigo-500 text-slate-950 font-bold text-xs sm:text-sm shadow-lg shadow-amber-500/20 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>
                  {isSaving
                    ? 'Saving to GitHub...'
                    : saveMode === 'update'
                    ? 'Update Existing Post on GitHub'
                    : 'Create New Post on GitHub'}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between text-xs text-slate-400">
          <span>Committed as Markdown with metadata</span>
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
