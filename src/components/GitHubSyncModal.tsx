import React, { useState, useEffect } from 'react';
import {
  X, FolderGit2, Save, Download, RefreshCw, CheckCircle2,
  AlertCircle, ExternalLink, Trash2, Plus, ArrowUpRight, ShieldCheck, FileText
} from 'lucide-react';
import { GithubIcon } from './icons/GithubIcon';
import confetti from 'canvas-confetti';
import { PostData } from '../types';
import {
  GitHubUser, GitHubRepo, GitHubSavedFile,
  validateGitHubToken, listUserRepos, createPostsRepository,
  savePostToGitHubRepo, listPostsFromGitHubRepo, loadPostFromGitHubRepo, deletePostFromGitHubRepo
} from '../services/githubStorage';

interface GitHubSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPost: PostData;
  onLoadPost: (post: PostData) => void;
}

export const GitHubSyncModal: React.FC<GitHubSyncModalProps> = ({
  isOpen,
  onClose,
  currentPost,
  onLoadPost,
}) => {
  const [token, setToken] = useState<string>(() => localStorage.getItem('ot_gh_token') || '');
  const [user, setUser] = useState<GitHubUser | null>(null);
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [selectedRepo, setSelectedRepo] = useState<string>(() => localStorage.getItem('ot_gh_repo') || '');
  const [savedPosts, setSavedPosts] = useState<GitHubSavedFile[]>([]);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'sync' | 'browser'>('sync');

  // Verify stored token on open
  useEffect(() => {
    if (isOpen && token && !user) {
      handleValidate(token);
    }
  }, [isOpen]);

  // Load posts whenever selected repo changes
  useEffect(() => {
    if (user && selectedRepo) {
      fetchRepoPosts();
    }
  }, [user, selectedRepo]);

  const triggerConfetti = () => {
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
  };

  const handleValidate = async (tok: string) => {
    if (!tok.trim()) return;
    setLoading(true);
    setErrorMessage('');
    try {
      const u = await validateGitHubToken(tok.trim());
      setUser(u);
      localStorage.setItem('ot_gh_token', tok.trim());

      // Fetch repos
      const r = await listUserRepos(tok.trim());
      setRepos(r);

      // Select default repo or first repo
      const storedRepo = localStorage.getItem('ot_gh_repo');
      if (storedRepo && r.some((repo) => repo.name === storedRepo)) {
        setSelectedRepo(storedRepo);
      } else if (r.length > 0) {
        // Look for original-thinking-posts
        const matching = r.find((repo) => repo.name.toLowerCase().includes('thinking') || repo.name.toLowerCase().includes('posts'));
        const chosen = matching ? matching.name : r[0].name;
        setSelectedRepo(chosen);
        localStorage.setItem('ot_gh_repo', chosen);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to authenticate with GitHub');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = () => {
    setUser(null);
    setRepos([]);
    setSelectedRepo('');
    setSavedPosts([]);
    setToken('');
    localStorage.removeItem('ot_gh_token');
    localStorage.removeItem('ot_gh_repo');
  };

  const handleSelectRepo = (repoName: string) => {
    setSelectedRepo(repoName);
    localStorage.setItem('ot_gh_repo', repoName);
  };

  const handleCreateRepo = async () => {
    if (!token || !user) return;
    setLoading(true);
    setErrorMessage('');
    try {
      const newRepo = await createPostsRepository(token, 'original-thinking-posts', false);
      setRepos((prev) => [newRepo, ...prev]);
      setSelectedRepo(newRepo.name);
      localStorage.setItem('ot_gh_repo', newRepo.name);
      setSuccessMessage(`Created repository: ${newRepo.full_name}`);
      triggerConfetti();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to create repository');
    } finally {
      setLoading(false);
    }
  };

  const fetchRepoPosts = async () => {
    if (!token || !user || !selectedRepo) return;
    try {
      const posts = await listPostsFromGitHubRepo(token, user.login, selectedRepo);
      setSavedPosts(posts);
    } catch (err) {
      console.warn('Could not list posts from repo:', err);
    }
  };

  const handleSaveCurrentPost = async () => {
    if (!token || !user || !selectedRepo) return;
    setIsSaving(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const result = await savePostToGitHubRepo(token, user.login, selectedRepo, currentPost);
      setSuccessMessage(`Post committed to ${user.login}/${selectedRepo}/${result.path}!`);
      triggerConfetti();
      await fetchRepoPosts();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to save post to GitHub');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadPost = async (file: GitHubSavedFile) => {
    if (!token || !user || !selectedRepo) return;
    setLoading(true);
    try {
      const post = await loadPostFromGitHubRepo(token, user.login, selectedRepo, file.path);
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
    if (!token || !user || !selectedRepo) return;
    if (!confirm(`Are you sure you want to delete ${file.name} from your repository?`)) return;
    try {
      await deletePostFromGitHubRepo(token, user.login, selectedRepo, file.path, file.sha);
      setSavedPosts((prev) => prev.filter((p) => p.sha !== file.sha));
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to delete post');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-slate-800 border border-slate-700 text-white">
              <GithubIcon className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base text-white">GitHub Repo Post Storage</h3>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  GitHub Pages Native
                </span>
              </div>
              <p className="text-xs text-slate-400">Save and load your dual-layer posts directly from your GitHub repo</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        {user && (
          <div className="px-6 pt-3 border-b border-slate-800 flex items-center gap-2 bg-slate-950/30">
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
        <div className="p-6 overflow-y-auto space-y-4">
          
          {/* Messages */}
          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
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
          {!user ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 space-y-2">
                <p className="font-semibold text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  100% Client-Side & Zero-Server Hosting
                </p>
                <p className="text-slate-400 leading-relaxed">
                  When running on GitHub Pages, your posts can be saved directly to any Git repository under your GitHub account via GitHub's CORS-enabled REST API. Your token is stored only in your browser's <code className="text-amber-300">localStorage</code>.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-300">
                    GitHub Personal Access Token (Fine-Grained or Classic)
                  </label>
                  <a
                    href="https://github.com/settings/tokens?type=beta"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-amber-400 hover:underline flex items-center gap-1"
                  >
                    <span>Generate token on GitHub</span>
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
                <p className="text-[11px] text-slate-500">
                  Required permission: Repository access with <strong>Contents: Read and write</strong>.
                </p>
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
                    src={user.avatar_url}
                    alt={user.name}
                    className="w-10 h-10 rounded-full object-cover ring-2 ring-amber-500/40"
                  />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-sm text-white">{user.name}</span>
                      <span className="text-xs text-slate-500">(@{user.login})</span>
                    </div>
                    <p className="text-xs text-slate-400 line-clamp-1">
                      Target Repo: <strong className="text-amber-400">{selectedRepo || 'None selected'}</strong>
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
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                        <FolderGit2 className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Select Storage Repository</span>
                      </label>
                      <button
                        onClick={handleCreateRepo}
                        disabled={loading}
                        className="text-[11px] text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1"
                        title="Auto-create a repository called original-thinking-posts"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Create "original-thinking-posts" Repo</span>
                      </button>
                    </div>

                    <select
                      value={selectedRepo}
                      onChange={(e) => handleSelectRepo(e.target.value)}
                      className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-amber-500"
                    >
                      {repos.map((r) => (
                        <option key={r.id} value={r.name}>
                          {r.full_name} {r.private ? '(Private)' : '(Public)'}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Current Post Summary to Save */}
                  <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
                    <p className="text-xs font-semibold text-slate-300">Ready to Commit Current Post:</p>
                    <p className="text-sm font-bold text-white line-clamp-1">{currentPost.title}</p>
                    <p className="text-xs text-slate-400">
                      Destination: <code className="text-amber-400">{user.login}/{selectedRepo}/posts/{currentPost.id}.md</code>
                    </p>
                  </div>

                  {/* Save Button */}
                  <button
                    onClick={handleSaveCurrentPost}
                    disabled={isSaving || !selectedRepo}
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
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Saved in <strong>{user.login}/{selectedRepo}/posts/</strong>:</span>
                    <button
                      onClick={fetchRepoPosts}
                      className="hover:text-white flex items-center gap-1"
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
