import React, { useState, useEffect } from 'react';
import {
  X, FolderGit2, RefreshCw, CheckCircle2,
  AlertCircle, Plus, ArrowUpRight, ShieldCheck, Lock, Globe
} from 'lucide-react';
import { GithubIcon } from './icons/GithubIcon';
import confetti from 'canvas-confetti';
import {
  GitHubUser, GitHubRepo,
  validateGitHubToken, listUserRepos, getRepoInfo, createPostsRepository,
  getStoredDraftsRepo, setStoredDraftsRepo, getStoredPublicRepo, setStoredPublicRepo,
  parseOwnerAndRepo
} from '../services/githubStorage';

interface GitHubSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  githubUser: GitHubUser | null;
  onUserConnected: (user: GitHubUser) => void;
  onUserDisconnected: () => void;
  onReposConfigured?: (user: GitHubUser) => void;
  onContinueToStudio?: () => void;
}

export const GitHubSyncModal: React.FC<GitHubSyncModalProps> = ({
  isOpen,
  onClose,
  githubUser,
  onUserConnected,
  onUserDisconnected,
  onReposConfigured,
  onContinueToStudio,
}) => {
  const [token, setToken] = useState<string>(() => localStorage.getItem('ot_gh_token') || '');
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [draftsRepoFullName, setDraftsRepoFullName] = useState<string>(() => getStoredDraftsRepo());
  const [publicRepoFullName, setPublicRepoFullName] = useState<string>(() => getStoredPublicRepo());

  const [customRepoInput, setCustomRepoInput] = useState('');
  const [customRepoTarget, setCustomRepoTarget] = useState<'drafts' | 'public'>('drafts');
  const [showCustomRepoInput, setShowCustomRepoInput] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    if (isOpen) {
      setErrorMessage('');
      setSuccessMessage('');
      setDraftsRepoFullName(getStoredDraftsRepo());
      setPublicRepoFullName(getStoredPublicRepo());
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen && token && (!githubUser || repos.length === 0)) {
      handleValidate(token);
    }
  }, [isOpen]);

  const triggerConfetti = () => {
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
  };

  const resolveInitialRepos = async (tok: string, fetchedRepos: GitHubRepo[], login: string) => {
    let workingRepos = [...fetchedRepos];

    const ensureRepoInList = async (stored: string): Promise<string> => {
      if (!stored) return '';
      const matched = workingRepos.find((r) => r.full_name === stored || r.name === stored);
      if (matched) return matched.full_name;
      const parts = parseOwnerAndRepo(stored, login);
      if (parts) {
        try {
          const direct = await getRepoInfo(tok, parts.owner, parts.repo);
          workingRepos = [direct, ...workingRepos.filter((p) => p.id !== direct.id)];
          return direct.full_name;
        } catch {
          return '';
        }
      }
      return '';
    };

    const storedDrafts = await ensureRepoInList(getStoredDraftsRepo());
    if (storedDrafts) {
      setDraftsRepoFullName(storedDrafts);
      setStoredDraftsRepo(storedDrafts);
    } else if (workingRepos.length > 0) {
      const preferredPrivate =
        workingRepos.find((r) => r.private && (r.name.includes('draft') || r.name.includes('thinking'))) ||
        workingRepos.find((r) => r.private) ||
        workingRepos[0];
      setDraftsRepoFullName(preferredPrivate.full_name);
      setStoredDraftsRepo(preferredPrivate.full_name);
    }

    const storedPublic = await ensureRepoInList(getStoredPublicRepo());
    if (storedPublic) {
      setPublicRepoFullName(storedPublic);
      setStoredPublicRepo(storedPublic);
    } else {
      const preferredPublic =
        workingRepos.find((r) => !r.private && (r.name.includes('post') || r.name.includes('thinking'))) ||
        workingRepos.find((r) => !r.private);
      if (preferredPublic) {
        setPublicRepoFullName(preferredPublic.full_name);
        setStoredPublicRepo(preferredPublic.full_name);
      }
    }

    setRepos(workingRepos);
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
      await resolveInitialRepos(tok.trim(), r, u.login);
      onReposConfigured?.(u);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to authenticate with GitHub');
      onUserDisconnected();
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = () => {
    setRepos([]);
    setDraftsRepoFullName('');
    setPublicRepoFullName('');
    setToken('');
    setSuccessMessage('');
    setErrorMessage('');
    localStorage.removeItem('ot_gh_token');
    setStoredDraftsRepo('');
    setStoredPublicRepo('');
    onUserDisconnected();
  };

  const handleSelectDraftsRepo = (fullName: string) => {
    setDraftsRepoFullName(fullName);
    setStoredDraftsRepo(fullName);
    setErrorMessage('');
    setSuccessMessage(`Private Drafts repo set to ${fullName}`);
    if (githubUser) onReposConfigured?.(githubUser);
  };

  const handleSelectPublicRepo = (fullName: string) => {
    setPublicRepoFullName(fullName);
    setStoredPublicRepo(fullName);
    setErrorMessage('');
    setSuccessMessage(fullName ? `Public Published repo set to ${fullName}` : 'Cleared Public Published repo');
    if (githubUser) onReposConfigured?.(githubUser);
  };

  const handleAddCustomRepo = async () => {
    const trimmed = customRepoInput.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '');
    const parts = parseOwnerAndRepo(trimmed, githubUser?.login);
    if (!parts || !token) {
      setErrorMessage('Enter repository as owner/repo-name (e.g. krishnakumar4a4/my-posts)');
      return;
    }
    setLoading(true);
    setErrorMessage('');
    try {
      const repoInfo = await getRepoInfo(token, parts.owner, parts.repo);
      setRepos((prev) => [repoInfo, ...prev.filter((r) => r.id !== repoInfo.id)]);
      if (customRepoTarget === 'drafts') {
        setDraftsRepoFullName(repoInfo.full_name);
        setStoredDraftsRepo(repoInfo.full_name);
      } else {
        setPublicRepoFullName(repoInfo.full_name);
        setStoredPublicRepo(repoInfo.full_name);
      }
      setShowCustomRepoInput(false);
      setCustomRepoInput('');
      setSuccessMessage(`Selected ${customRepoTarget} repository: ${repoInfo.full_name}`);
    } catch (err: any) {
      setErrorMessage(err.message || 'Could not find that repository');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRepo = async (target: 'drafts' | 'public') => {
    if (!token || !githubUser) return;
    const isPrivate = target === 'drafts';
    const defaultName = isPrivate ? 'original-thinking-drafts' : 'original-thinking-posts';

    setLoading(true);
    setErrorMessage('');
    try {
      const newRepo = await createPostsRepository(token, defaultName, isPrivate);
      setRepos((prev) => [newRepo, ...prev]);
      if (isPrivate) {
        setDraftsRepoFullName(newRepo.full_name);
        setStoredDraftsRepo(newRepo.full_name);
      } else {
        setPublicRepoFullName(newRepo.full_name);
        setStoredPublicRepo(newRepo.full_name);
      }
      setSuccessMessage(`Created ${isPrivate ? 'private drafts' : 'public posts'} repo: ${newRepo.full_name}`);
      triggerConfetti();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to create repository');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const selectedPublicRepoObj = repos.find((r) => r.full_name === publicRepoFullName);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-6 bg-stone-950/60 backdrop-blur-sm animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="github-sync-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-stone-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-stone-200 flex items-center justify-between gap-2 bg-[#F4F1EA]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-stone-900 text-white shrink-0">
              <GithubIcon className="w-5 h-5 text-amber-400" />
            </div>
            <div className="min-w-0">
              <h3 id="github-sync-modal-title" className="font-bold text-sm sm:text-base text-stone-900 truncate">GitHub Account &amp; Repositories</h3>
              <p className="text-[11px] sm:text-xs text-stone-600 truncate">
                Connect your account and choose Private Drafts &amp; Public Share repos
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close GitHub modal"
            className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-200/70 transition shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-teal-700" aria-hidden="true" />
              <span>{successMessage}</span>
            </div>
          )}

          {!githubUser ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-teal-50/70 border border-teal-200 text-xs text-stone-700 space-y-2">
                <p className="font-bold text-stone-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-teal-700" aria-hidden="true" />
                  100% Client-Side &amp; Zero-Server Hosting
                </p>
                <p className="text-stone-600 leading-relaxed">
                  Save drafts privately in your Private Drafts repo, then publish individual posts to a Public Repo to generate a zero-login shareable link. Your token stays only in your browser&apos;s <code className="text-teal-800 bg-white px-1 py-0.5 rounded border border-teal-200">localStorage</code>.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="github-pat-input" className="text-xs font-semibold text-stone-800">
                    GitHub Personal Access Token
                  </label>
                  <div className="flex items-center gap-3">
                    <a
                      href="https://github.com/signup"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-stone-600 hover:text-stone-900 hover:underline flex items-center gap-1"
                    >
                      <span>Create GitHub account</span>
                      <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                    </a>
                    <a
                      href="https://github.com/settings/personal-access-tokens/new"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-semibold text-teal-700 hover:underline flex items-center gap-1"
                    >
                      <span>Generate Fine-Grained Token</span>
                      <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </div>
                </div>
                <input
                  id="github-pat-input"
                  type="password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="github_pat_... or ghp_..."
                  className="w-full text-xs font-mono bg-[#FCFBF8] border border-stone-300 rounded-xl px-3.5 py-2.5 text-stone-900 focus:outline-none focus:border-teal-600"
                />
                <div className="text-[11px] text-stone-600 space-y-1 bg-[#F4F1EA] p-3 rounded-xl border border-stone-200">
                  <p>
                    • Under <strong>Repository access</strong>: select both your private drafts repo and public posts repo (or All repositories).
                  </p>
                  <p>
                    • Under <strong>Repository permissions</strong>: set <strong>Contents</strong> to <strong className="text-teal-800">Read and write</strong>.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleValidate(token)}
                disabled={loading || !token.trim()}
                className="w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs sm:text-sm shadow-sm transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" /> : <GithubIcon className="w-4 h-4" />}
                <span>{loading ? 'Authenticating...' : 'Connect GitHub Account'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Connected User Card */}
              <div className="p-3.5 sm:p-4 rounded-xl bg-[#FCFBF8] border border-stone-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={githubUser.avatar_url}
                    alt={githubUser.name}
                    className="w-10 h-10 rounded-full object-cover ring-2 ring-teal-600/30 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-sm text-stone-900 truncate">{githubUser.name}</span>
                      <span className="text-xs text-stone-500">(@{githubUser.login})</span>
                    </div>
                    <p className="text-[11px] text-stone-500 truncate">
                      GitHub session active in browser
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="text-xs font-semibold text-red-700 hover:text-red-800 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 transition shrink-0"
                >
                  Disconnect
                </button>
              </div>

              {/* 1. PRIVATE DRAFTS REPOSITORY */}
              <div className="p-3.5 rounded-xl bg-[#FCFBF8] border border-stone-200 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="drafts-repo-select" className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                    <span>Private Drafts Repository</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleCreateRepo('drafts')}
                    disabled={loading}
                    className="text-[11px] text-amber-700 hover:text-amber-900 font-bold flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    <span>Create Private Repo</span>
                  </button>
                </div>

                <select
                  id="drafts-repo-select"
                  value={draftsRepoFullName}
                  onChange={(e) => handleSelectDraftsRepo(e.target.value)}
                  className="w-full text-xs bg-white border border-stone-300 rounded-lg px-3 py-2 text-stone-900 focus:outline-none focus:border-teal-600"
                >
                  {repos.length === 0 && <option value="">No repositories returned</option>}
                  {repos.map((r) => (
                    <option key={r.id} value={r.full_name}>
                      {r.full_name} {r.private ? '(Private)' : '(Public)'}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-stone-500">
                  Where work-in-progress drafts are saved privately via the &ldquo;Save&rdquo; button.
                </p>
              </div>

              {/* 2. PUBLIC PUBLISHED REPOSITORY */}
              <div className="p-3.5 rounded-xl bg-[#FCFBF8] border border-stone-200 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="public-repo-select" className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                    <span>Public Published Repository (For Share Links)</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleCreateRepo('public')}
                    disabled={loading}
                    className="text-[11px] text-teal-700 hover:text-teal-900 font-bold flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    <span>Create Public Repo</span>
                  </button>
                </div>

                <select
                  id="public-repo-select"
                  value={publicRepoFullName}
                  onChange={(e) => handleSelectPublicRepo(e.target.value)}
                  className="w-full text-xs bg-white border border-stone-300 rounded-lg px-3 py-2 text-stone-900 focus:outline-none focus:border-teal-600"
                >
                  <option value="">-- Select a Public Repository --</option>
                  {repos.map((r) => (
                    <option key={r.id} value={r.full_name}>
                      {r.full_name} {r.private ? '(Private)' : '(Public)'}
                    </option>
                  ))}
                </select>

                {selectedPublicRepoObj?.private && (
                  <p className="text-[11px] text-amber-800 font-medium">
                    Warning: Selected repo is private — unauthenticated readers will not be able to open public links to it.
                  </p>
                )}
                <p className="text-[11px] text-stone-500">
                  When you publish or create a share link, the post moves here so anyone can view it without logging in.
                </p>
              </div>

              {/* Manual owner/repo entry */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setShowCustomRepoInput(!showCustomRepoInput)}
                  className="text-[11px] font-medium text-stone-600 hover:text-teal-700 transition flex items-center gap-1"
                >
                  <FolderGit2 className="w-3 h-3" aria-hidden="true" />
                  <span>{showCustomRepoInput ? 'Hide manual entry' : "Don't see a repo? Enter owner/repo manually"}</span>
                </button>

                {showCustomRepoInput && (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      aria-label="Target repository role"
                      value={customRepoTarget}
                      onChange={(e) => setCustomRepoTarget(e.target.value as 'drafts' | 'public')}
                      className="text-xs bg-white border border-stone-300 rounded-lg px-2.5 py-1.5 text-stone-800"
                    >
                      <option value="drafts">Drafts Repo</option>
                      <option value="public">Public Repo</option>
                    </select>
                    <input
                      aria-label="Repository owner and name"
                      type="text"
                      value={customRepoInput}
                      onChange={(e) => setCustomRepoInput(e.target.value)}
                      placeholder="owner/repo-name"
                      className="flex-1 text-xs font-mono bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-stone-900 focus:outline-none focus:border-teal-600"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomRepo}
                      disabled={loading}
                      className="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold shrink-0"
                    >
                      Use Repo
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-stone-200 bg-[#F4F1EA] flex items-center justify-between gap-2 text-xs text-stone-600">
          <span className="truncate">Use &ldquo;Save&rdquo; to save drafts or publish public links</span>
          <div className="flex items-center gap-2 shrink-0">
            {githubUser && onContinueToStudio ? (
              <button
                type="button"
                onClick={onContinueToStudio}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-teal-700 hover:bg-teal-800 text-white transition"
              >
                Continue to Studio &rarr;
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-stone-700 hover:text-stone-900 hover:bg-stone-200/70 transition"
              >
                Done
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
