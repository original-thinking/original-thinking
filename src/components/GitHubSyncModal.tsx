import React, { useState, useEffect } from 'react';
import {
  X, FolderGit2, Save, RefreshCw, CheckCircle2,
  AlertCircle, Plus, ArrowUpRight, ShieldCheck, Lock, ExternalLink
} from 'lucide-react';
import { GithubIcon } from './icons/GithubIcon';
import confetti from 'canvas-confetti';
import { PostData } from '../types';
import {
  GitHubUser, GitHubRepo,
  validateGitHubToken, listUserRepos, getRepoInfo, createPostsRepository,
  savePostToGitHubRepo, getDefaultPostSlug, slugifyTitle
} from '../services/githubStorage';

interface GitHubSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPost: PostData;
  onUpdatePost: (updated: Partial<PostData>) => void;
  githubUser: GitHubUser | null;
  onUserConnected: (user: GitHubUser) => void;
  onUserDisconnected: () => void;
}

export const GitHubSyncModal: React.FC<GitHubSyncModalProps> = ({
  isOpen,
  onClose,
  currentPost,
  onUpdatePost,
  githubUser,
  onUserConnected,
  onUserDisconnected,
}) => {
  const [token, setToken] = useState<string>(() => localStorage.getItem('ot_gh_token') || '');
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [selectedRepoFullName, setSelectedRepoFullName] = useState<string>(
    () => localStorage.getItem('ot_gh_repo') || ''
  );
  const [customRepoInput, setCustomRepoInput] = useState('');
  const [showCustomRepoInput, setShowCustomRepoInput] = useState(false);
  const [createPrivateRepo, setCreatePrivateRepo] = useState(true);

  const [fileSlug, setFileSlug] = useState<string>(() => getDefaultPostSlug(currentPost));
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [committedUrl, setCommittedUrl] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setErrorMessage('');
      setSuccessMessage('');
      setCommittedUrl('');
      setIsSlugManuallyEdited(false);
      setFileSlug(getDefaultPostSlug(currentPost));
    }
  }, [isOpen, currentPost.id]);

  useEffect(() => {
    if (!isSlugManuallyEdited) {
      setFileSlug(getDefaultPostSlug(currentPost));
    }
  }, [currentPost.title, isSlugManuallyEdited]);

  useEffect(() => {
    if (isOpen && token && (!githubUser || repos.length === 0)) {
      handleValidate(token);
    }
  }, [isOpen]);

  const selectedRepoObj = repos.find((r) => r.full_name === selectedRepoFullName);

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

  const triggerConfetti = () => {
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
  };

  const handleValidate = async (tok: string) => {
    if (!tok.trim()) return;
    setLoading(true);
    setErrorMessage('');
    try {
      const u = await validateGitHubToken(tok.trim());
      localStorage.setItem('ot_gh_token', tok.trim());
      onUserConnected(u);

      const r = await listUserRepos(tok.trim());
      setRepos(r);

      const storedRepo = localStorage.getItem('ot_gh_repo');
      const matchedStored = storedRepo
        ? r.find((repo) => repo.full_name === storedRepo || repo.name === storedRepo)
        : undefined;

      if (matchedStored) {
        setSelectedRepoFullName(matchedStored.full_name);
        localStorage.setItem('ot_gh_repo', matchedStored.full_name);
      } else if (storedRepo && storedRepo.includes('/')) {
        const parts = parseOwnerAndRepo(storedRepo);
        if (parts) {
          try {
            const directRepo = await getRepoInfo(tok.trim(), parts.owner, parts.repo);
            setRepos((prev) => [directRepo, ...prev.filter((p) => p.id !== directRepo.id)]);
            setSelectedRepoFullName(directRepo.full_name);
          } catch {
            if (r.length > 0) {
              setSelectedRepoFullName(r[0].full_name);
              localStorage.setItem('ot_gh_repo', r[0].full_name);
            }
          }
        }
      } else if (r.length > 0) {
        const matching = r.find(
          (repo) => repo.name.toLowerCase().includes('thinking') || repo.name.toLowerCase().includes('posts')
        );
        const chosen = matching ? matching.full_name : r[0].full_name;
        setSelectedRepoFullName(chosen);
        localStorage.setItem('ot_gh_repo', chosen);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to authenticate with GitHub');
      onUserDisconnected();
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = () => {
    setRepos([]);
    setSelectedRepoFullName('');
    setToken('');
    localStorage.removeItem('ot_gh_token');
    localStorage.removeItem('ot_gh_repo');
    onUserDisconnected();
  };

  const handleSelectRepo = (fullName: string) => {
    setSelectedRepoFullName(fullName);
    localStorage.setItem('ot_gh_repo', fullName);
    setErrorMessage('');
  };

  const handleAddCustomRepo = async () => {
    const trimmed = customRepoInput.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '');
    const parts = parseOwnerAndRepo(trimmed);
    if (!parts || !token) {
      setErrorMessage('Enter repository as owner/repo-name (e.g. krishnakumar4a4/my-posts)');
      return;
    }
    setLoading(true);
    setErrorMessage('');
    try {
      const repoInfo = await getRepoInfo(token, parts.owner, parts.repo);
      setRepos((prev) => [repoInfo, ...prev.filter((r) => r.id !== repoInfo.id)]);
      setSelectedRepoFullName(repoInfo.full_name);
      localStorage.setItem('ot_gh_repo', repoInfo.full_name);
      setShowCustomRepoInput(false);
      setCustomRepoInput('');
      setSuccessMessage(`Connected repository: ${repoInfo.full_name}`);
    } catch (err: any) {
      setErrorMessage(err.message || 'Could not find that repository');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRepo = async () => {
    if (!token || !githubUser) return;
    setLoading(true);
    setErrorMessage('');
    try {
      const newRepo = await createPostsRepository(token, 'original-thinking-posts', createPrivateRepo);
      setRepos((prev) => [newRepo, ...prev]);
      setSelectedRepoFullName(newRepo.full_name);
      localStorage.setItem('ot_gh_repo', newRepo.full_name);
      setSuccessMessage(`Created ${createPrivateRepo ? 'private' : 'public'} repository: ${newRepo.full_name}`);
      triggerConfetti();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to create repository');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveCurrentPost = async () => {
    const target = parseOwnerAndRepo(selectedRepoFullName);
    if (!token || !target) return;

    const cleanSlug = slugifyTitle(fileSlug) || getDefaultPostSlug(currentPost);
    setIsSaving(true);
    setErrorMessage('');
    setSuccessMessage('');
    setCommittedUrl('');

    try {
      const result = await savePostToGitHubRepo(
        token,
        target.owner,
        target.repo,
        currentPost,
        selectedRepoObj?.default_branch,
        cleanSlug
      );

      onUpdatePost({
        id: result.slug,
        savedAt: new Date().toISOString(),
        createdAt: currentPost.createdAt || new Date().toISOString(),
      });

      setCommittedUrl(result.html_url);
      setSuccessMessage(`Post committed to ${target.owner}/${target.repo}/${result.path}!`);
      triggerConfetti();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to save post to GitHub');
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-6 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-950/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-slate-800 border border-slate-700 text-white shrink-0">
              <GithubIcon className="w-5 h-5 text-amber-400" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base text-white truncate">GitHub Account & Commit</h3>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                Connect your GitHub repository and commit your current post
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

        {/* Content */}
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

          {!githubUser ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 space-y-2">
                <p className="font-semibold text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  100% Client-Side & Zero-Server Hosting
                </p>
                <p className="text-slate-400 leading-relaxed">
                  Your posts are committed directly to any public or private Git repository under your GitHub account. Connecting also syncs your GitHub avatar into the Author Bio. Your token stays only in your browser&apos;s <code className="text-amber-300">localStorage</code>.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-300">
                    GitHub Personal Access Token
                  </label>
                  <a
                    href="https://github.com/settings/personal-access-tokens/new"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-amber-400 hover:underline flex items-center gap-1"
                  >
                    <span>Generate Fine-Grained Token</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </a>
                </div>
                <input
                  type="password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="github_pat_... or ghp_..."
                  className="w-full text-xs font-mono bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-amber-500"
                />
                <div className="text-[11px] text-slate-400 space-y-1 bg-slate-950/50 p-2.5 rounded-lg border border-slate-800/60">
                  <p>
                    • Under <strong>Repository access</strong>: select your posts repo (set <strong>Resource owner</strong> if inside an org).
                  </p>
                  <p>
                    • Under <strong>Repository permissions</strong>: set <strong>Contents</strong> to <strong className="text-amber-300">Read and write</strong>.
                  </p>
                </div>
              </div>

              <button
                onClick={() => handleValidate(token)}
                disabled={loading || !token.trim()}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-indigo-600 hover:from-amber-400 hover:to-indigo-500 text-white font-bold text-xs sm:text-sm shadow-md transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <GithubIcon className="w-4 h-4" />}
                <span>{loading ? 'Authenticating...' : 'Connect GitHub Account'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Connected User Card */}
              <div className="p-3.5 sm:p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={githubUser.avatar_url}
                    alt={githubUser.name}
                    className="w-10 h-10 rounded-full object-cover ring-2 ring-amber-500/40 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-sm text-white truncate">{githubUser.name}</span>
                      <span className="text-xs text-slate-500">(@{githubUser.login})</span>
                    </div>
                    <p className="text-xs text-slate-400 truncate">
                      Repo: <strong className="text-amber-400">{selectedRepoFullName || 'None selected'}</strong>
                    </p>
                  </div>
                </div>

                <button
                  onClick={handleDisconnect}
                  className="text-xs text-red-400 hover:text-red-300 px-3 py-1.5 rounded-lg border border-red-500/20 hover:bg-red-500/10 transition shrink-0"
                >
                  Disconnect
                </button>
              </div>

              {/* Repo Selector */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <FolderGit2 className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Target Storage Repository</span>
                  </label>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1 text-[11px] text-slate-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={createPrivateRepo}
                        onChange={(e) => setCreatePrivateRepo(e.target.checked)}
                        className="rounded bg-slate-800 border-slate-700 text-amber-500"
                      />
                      <Lock className="w-3 h-3" />
                      <span>Private</span>
                    </label>
                    <button
                      onClick={handleCreateRepo}
                      disabled={loading}
                      className="text-[11px] text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Create Repo</span>
                    </button>
                  </div>
                </div>

                <select
                  value={selectedRepoFullName}
                  onChange={(e) => handleSelectRepo(e.target.value)}
                  className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-amber-500"
                >
                  {repos.length === 0 && (
                    <option value="">No repositories returned for this token</option>
                  )}
                  {repos.map((r) => (
                    <option key={r.id} value={r.full_name}>
                      {r.full_name} {r.private ? '(Private)' : '(Public)'}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setShowCustomRepoInput(!showCustomRepoInput)}
                  className="text-[11px] text-slate-400 hover:text-indigo-400 transition"
                >
                  {showCustomRepoInput ? 'Hide manual entry' : "Don't see your repo? Enter owner/repo manually"}
                </button>

                {showCustomRepoInput && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customRepoInput}
                      onChange={(e) => setCustomRepoInput(e.target.value)}
                      placeholder="owner/repo-name"
                      className="flex-1 text-xs font-mono bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-white focus:outline-none focus:border-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomRepo}
                      disabled={loading}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
                    >
                      Use Repo
                    </button>
                  </div>
                )}
              </div>

              {/* Post Title & Filename */}
              <div className="p-3.5 sm:p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
                <div>
                  <label className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block mb-1">
                    Post Title (Optional)
                  </label>
                  <input
                    type="text"
                    value={currentPost.title}
                    onChange={(e) => onUpdatePost({ title: e.target.value })}
                    placeholder="Enter a title for this post (e.g. Lessons from Scaling AI)..."
                    className="w-full text-xs bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block mb-1">
                    GitHub Commit Filename
                  </label>
                  <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs font-mono">
                    <span className="text-slate-500">posts/</span>
                    <input
                      type="text"
                      value={fileSlug}
                      onChange={(e) => {
                        setIsSlugManuallyEdited(true);
                        setFileSlug(e.target.value);
                      }}
                      className="flex-1 bg-transparent text-amber-400 focus:outline-none min-w-0"
                    />
                    <span className="text-slate-500">.md</span>
                  </div>
                </div>
              </div>

              {/* Commit Button */}
              <button
                onClick={handleSaveCurrentPost}
                disabled={isSaving || !selectedRepoFullName}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 via-amber-600 to-indigo-600 hover:from-amber-400 hover:to-indigo-500 text-slate-950 font-bold text-xs sm:text-sm shadow-lg shadow-amber-500/20 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{isSaving ? 'Committing to GitHub...' : 'Commit Post to GitHub Repo'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between text-xs text-slate-400">
          <span>Use &ldquo;Saved Posts&rdquo; in top menu to browse committed posts</span>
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
