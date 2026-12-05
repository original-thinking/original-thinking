import React, { useState, useEffect } from 'react';
import {
  X, FolderGit2, Save, RefreshCw, CheckCircle2,
  AlertCircle, ExternalLink, Trash2, Plus, ArrowUpRight, ShieldCheck, FileText, Lock
} from 'lucide-react';
import { GithubIcon } from './icons/GithubIcon';
import confetti from 'canvas-confetti';
import { PostData } from '../types';
import {
  GitHubUser, GitHubRepo, GitHubSavedFile,
  validateGitHubToken, listUserRepos, getRepoInfo, createPostsRepository,
  savePostToGitHubRepo, listPostsFromGitHubRepo, loadPostFromGitHubRepo, deletePostFromGitHubRepo,
  getDefaultPostSlug, slugifyTitle
} from '../services/githubStorage';

interface GitHubSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPost: PostData;
  onUpdatePost: (updated: Partial<PostData>) => void;
  onLoadPost: (post: PostData) => void;
  githubUser: GitHubUser | null;
  onUserConnected: (user: GitHubUser) => void;
  onUserDisconnected: () => void;
  initialTab?: 'sync' | 'browser';
}

export const GitHubSyncModal: React.FC<GitHubSyncModalProps> = ({
  isOpen,
  onClose,
  currentPost,
  onUpdatePost,
  onLoadPost,
  githubUser,
  onUserConnected,
  onUserDisconnected,
  initialTab = 'sync',
}) => {
  const [token, setToken] = useState<string>(() => localStorage.getItem('ot_gh_token') || '');
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [selectedRepoFullName, setSelectedRepoFullName] = useState<string>(
    () => localStorage.getItem('ot_gh_repo') || ''
  );
  const [customRepoInput, setCustomRepoInput] = useState('');
  const [showCustomRepoInput, setShowCustomRepoInput] = useState(false);
  const [savedPosts, setSavedPosts] = useState<GitHubSavedFile[]>([]);
  const [createPrivateRepo, setCreatePrivateRepo] = useState(true);

  const [fileSlug, setFileSlug] = useState<string>(() => getDefaultPostSlug(currentPost));
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'sync' | 'browser'>(initialTab);

  // Sync activeTab with initialTab when modal opens
  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  // Keep filename slug synced with currentPost when modal opens or post changes (unless manually overridden)
  useEffect(() => {
    if (isOpen) {
      setErrorMessage('');
      setSuccessMessage('');
      setIsSlugManuallyEdited(false);
      setFileSlug(getDefaultPostSlug(currentPost));
    }
  }, [isOpen, currentPost.id]);

  useEffect(() => {
    if (!isSlugManuallyEdited) {
      setFileSlug(getDefaultPostSlug(currentPost));
    }
  }, [currentPost.title, isSlugManuallyEdited]);

  // Verify stored token & load repos on open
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

  // Load posts whenever selected repo changes
  useEffect(() => {
    if (githubUser && selectedRepoFullName) {
      fetchRepoPosts();
    }
  }, [githubUser, selectedRepoFullName]);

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

      // Fetch repos
      const r = await listUserRepos(tok.trim());
      setRepos(r);

      // Select stored repo (supporting legacy repo.name or new owner/repo full_name)
      const storedRepo = localStorage.getItem('ot_gh_repo');
      const matchedStored = storedRepo
        ? r.find((repo) => repo.full_name === storedRepo || repo.name === storedRepo)
        : undefined;

      if (matchedStored) {
        setSelectedRepoFullName(matchedStored.full_name);
        localStorage.setItem('ot_gh_repo', matchedStored.full_name);
      } else if (storedRepo && storedRepo.includes('/')) {
        // Might be an org/private repo not in first page; verify directly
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
    setSavedPosts([]);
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

  const fetchRepoPosts = async () => {
    const target = parseOwnerAndRepo(selectedRepoFullName);
    if (!token || !target) return;
    try {
      const posts = await listPostsFromGitHubRepo(
        token,
        target.owner,
        target.repo,
        selectedRepoObj?.default_branch
      );
      setSavedPosts(posts);
    } catch (err: any) {
      console.warn('Could not list posts from repo:', err);
    }
  };

  const handleSaveCurrentPost = async () => {
    const target = parseOwnerAndRepo(selectedRepoFullName);
    if (!token || !target) return;

    const cleanSlug = slugifyTitle(fileSlug) || getDefaultPostSlug(currentPost);
    setIsSaving(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      const result = await savePostToGitHubRepo(
        token,
        target.owner,
        target.repo,
        currentPost,
        selectedRepoObj?.default_branch,
        cleanSlug
      );

      // Update currentPost ID to match saved slug so future updates target the same file
      if (currentPost.id !== result.slug) {
        onUpdatePost({ id: result.slug });
      }

      setSuccessMessage(`Post committed to ${target.owner}/${target.repo}/${result.path}!`);
      triggerConfetti();
      await fetchRepoPosts();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to save post to GitHub');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadPost = async (file: GitHubSavedFile) => {
    const target = parseOwnerAndRepo(selectedRepoFullName);
    if (!token || !target) return;
    setLoading(true);
    try {
      const post = await loadPostFromGitHubRepo(
        token,
        target.owner,
        target.repo,
        file.path,
        selectedRepoObj?.default_branch
      );
      onLoadPost(post);
      onClose();
      triggerConfetti();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to load post');
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePost = async (file: GitHubSavedFile) => {
    const target = parseOwnerAndRepo(selectedRepoFullName);
    if (!token || !target) return;
    if (!confirm(`Are you sure you want to delete ${file.name} from your repository?`)) return;
    try {
      await deletePostFromGitHubRepo(
        token,
        target.owner,
        target.repo,
        file.path,
        file.sha,
        selectedRepoObj?.default_branch
      );
      setSavedPosts((prev) => prev.filter((p) => p.sha !== file.sha));
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to delete post');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-6 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-950/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-slate-800 border border-slate-700 text-white shrink-0">
              <GithubIcon className="w-5 h-5 text-amber-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-sm sm:text-base text-white truncate">GitHub Repo Post Storage</h3>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hidden sm:inline-block">
                  GitHub Pages Native
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">Save and load dual-layer posts directly from your GitHub repo</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        {githubUser && (
          <div className="px-4 sm:px-6 pt-3 border-b border-slate-800 flex items-center gap-2 bg-slate-950/30 overflow-x-auto">
            <button
              onClick={() => setActiveTab('sync')}
              className={`pb-3 px-3 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 ${
                activeTab === 'sync'
                  ? 'border-amber-500 text-amber-400'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save & Sync</span>
            </button>
            <button
              onClick={() => setActiveTab('browser')}
              className={`pb-3 px-3 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 ${
                activeTab === 'browser'
                  ? 'border-indigo-500 text-indigo-400'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <FolderGit2 className="w-3.5 h-3.5" />
              <span>Browse Saved Posts ({savedPosts.length})</span>
            </button>
          </div>
        )}

        {/* Modal Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          
          {/* Messages */}
          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* STEP 1: NOT CONNECTED (TOKEN INPUT) */}
          {!githubUser ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 space-y-2">
                <p className="font-semibold text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  100% Client-Side & Zero-Server Hosting
                </p>
                <p className="text-slate-400 leading-relaxed">
                  When running on GitHub Pages, your posts are saved directly to any public or private Git repository under your account. Connecting also syncs your GitHub avatar into the Author Bio. Your token stays in your browser's <code className="text-amber-300">localStorage</code>.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-300">
                    GitHub Personal Access Token (Fine-Grained or Classic)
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
                    • Under <strong>Repository access</strong>: select your posts repo (set <strong>Resource owner</strong> if it's inside an organization).
                  </p>
                  <p>
                    • Under <strong>Permissions → Repository permissions</strong>: set <strong>Contents</strong> to <strong className="text-amber-300">Read and write</strong> (Read-only causes 404 on save).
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
            /* STEP 2: CONNECTED */
            <div className="space-y-4">
              
              {/* User & Repo Header Card */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src={githubUser.avatar_url}
                    alt={githubUser.name}
                    className="w-10 h-10 rounded-full object-cover ring-2 ring-amber-500/40"
                  />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-sm text-white">{githubUser.name}</span>
                      <span className="text-xs text-slate-500">(@{githubUser.login})</span>
                    </div>
                    <p className="text-xs text-slate-400 line-clamp-1">
                      Target Repo: <strong className="text-amber-400">{selectedRepoFullName || 'None selected'}</strong>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleDisconnect}
                    className="text-xs text-red-400 hover:text-red-300 px-3 py-1.5 rounded-lg border border-red-500/20 hover:bg-red-500/10 transition"
                  >
                    Disconnect
                  </button>
                </div>
              </div>

              {/* TAB 1: SYNC & COMMIT */}
              {activeTab === 'sync' && (
                <div className="space-y-4">
                  {/* Repo Selector */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                        <FolderGit2 className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Select Storage Repository</span>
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
                          title="Auto-create a repository called original-thinking-posts"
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

                    {/* Manual owner/repo entry fallback */}
                    <div className="flex items-center justify-between text-[11px]">
                      <button
                        type="button"
                        onClick={() => setShowCustomRepoInput(!showCustomRepoInput)}
                        className="text-slate-400 hover:text-indigo-400 transition"
                      >
                        {showCustomRepoInput ? 'Hide manual entry' : "Don't see your repo? Enter owner/repo manually"}
                      </button>
                    </div>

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

                  {/* Post Title & Filename Editor before Commit */}
                  <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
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

                  {/* Save Button */}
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

              {/* TAB 2: BROWSER */}
              {activeTab === 'browser' && (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-400">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span>Repository:</span>
                      <select
                        value={selectedRepoFullName}
                        onChange={(e) => handleSelectRepo(e.target.value)}
                        className="text-xs bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-amber-300 font-medium focus:outline-none focus:border-amber-500 max-w-[230px]"
                      >
                        {repos.map((r) => (
                          <option key={r.id} value={r.full_name}>
                            {r.full_name} {r.private ? '(Private)' : '(Public)'}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      onClick={fetchRepoPosts}
                      className="hover:text-white flex items-center gap-1 self-start sm:self-auto"
                    >
                      <RefreshCw className="w-3 h-3" /> Refresh
                    </button>
                  </div>

                  {savedPosts.length === 0 ? (
                    <div className="p-8 text-center border-2 border-dashed border-slate-800 rounded-xl bg-slate-950/40 text-slate-500 text-xs">
                      <FileText className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      <p>No saved posts found in <code className="text-amber-400">posts/</code> folder of this repository.</p>
                      <button
                        onClick={handleSaveCurrentPost}
                        className="mt-3 text-amber-400 hover:underline font-semibold"
                      >
                        Commit your current draft now ➔
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {savedPosts.map((postFile) => (
                        <div
                          key={postFile.sha}
                          className="p-3 rounded-xl bg-slate-950 border border-slate-800/80 flex items-center justify-between hover:border-slate-700 transition"
                        >
                          <div className="min-w-0 pr-3">
                            <h5 className="font-semibold text-xs text-white truncate">
                              {postFile.name}
                            </h5>
                            <a
                              href={postFile.html_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-slate-400 hover:text-amber-400 flex items-center gap-1 mt-0.5"
                            >
                              <span>View commit on GitHub</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => handleLoadPost(postFile)}
                              className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition"
                            >
                              Load
                            </button>
                            <button
                              onClick={() => handleDeletePost(postFile)}
                              className="p-1 rounded-lg text-slate-500 hover:text-red-400 transition"
                              title="Delete from repo"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

            </div>
          )}

        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between text-xs text-slate-400">
          <span>Static SPA Mode: Compatible with GitHub Pages</span>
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
