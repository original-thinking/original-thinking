import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft, FolderGit2, RefreshCw, Search, Calendar, Clock,
  Sparkles, Brain, FileText, Share2, Send, GitCommit, ExternalLink,
  Trash2, Edit3, CheckCircle2, AlertCircle, Loader2, Layers, Globe, Copy, Check, Link2
} from 'lucide-react';
import { PostData, GitCommitRecord } from '../types';
import {
  GitHubUser, GitHubRepo, GitHubSavedFile,
  listUserRepos, getRepoInfo, getRepoBranchStatus, listPostsFromGitHubRepo,
  loadPostFromGitHubRepoWithBranch, listFileCommits, deletePostFromGitHubRepo,
  getStoredDraftsRepo, getStoredPublicRepo, parseOwnerAndRepo,
  publishDraftToPublicRepo, buildShareablePostUrl
} from '../services/githubStorage';

interface SavedPostsViewProps {
  isOpen: boolean;
  onClose: () => void;
  githubUser: GitHubUser;
  onOpenInStudio: (post: PostData) => void;
}

interface LoadedPostEntry {
  file: GitHubSavedFile;
  post?: PostData;
  loading: boolean;
  error?: string;
  commits?: GitCommitRecord[];
  commitsLoading?: boolean;
}

function formatDate(iso?: string): string {
  if (!iso) return 'Not recorded';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatShortLabel(fileName: string): string {
  return fileName
    .replace(/\.md$/, '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export const SavedPostsView: React.FC<SavedPostsViewProps> = ({
  isOpen,
  onClose,
  githubUser,
  onOpenInStudio,
}) => {
  const [token] = useState<string>(() => localStorage.getItem('ot_gh_token') || '');
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const draftsRepo = getStoredDraftsRepo();
  const publicRepo = getStoredPublicRepo();
  const [selectedRepoFullName, setSelectedRepoFullName] = useState<string>(
    () => getStoredDraftsRepo() || getStoredPublicRepo() || ''
  );
  const [resolvedBranch, setResolvedBranch] = useState<string>('main');

  const [entries, setEntries] = useState<LoadedPostEntry[]>([]);
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [listLoading, setListLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [publishingPath, setPublishingPath] = useState<string | null>(null);
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);
  const [contentViewMode, setContentViewMode] = useState<'polished' | 'raw' | 'split'>('split');
  const [mobileShowDetail, setMobileShowDetail] = useState(false);

  // Load accessible repositories when view opens
  useEffect(() => {
    if (!isOpen || !token) return;

    let cancelled = false;
    setSuccessMsg('');
    (async () => {
      try {
        const fetchedRepos = await listUserRepos(token);
        if (cancelled) return;
        let working = [...fetchedRepos];

        const ensureStored = async (stored: string) => {
          if (!stored) return '';
          const matched = working.find((r) => r.full_name === stored || r.name === stored);
          if (matched) return matched.full_name;
          const parts = parseOwnerAndRepo(stored, githubUser.login);
          if (parts) {
            try {
              const direct = await getRepoInfo(token, parts.owner, parts.repo);
              working = [direct, ...working.filter((r) => r.id !== direct.id)];
              return direct.full_name;
            } catch {
              return '';
            }
          }
          return '';
        };

        const resolvedDrafts = await ensureStored(getStoredDraftsRepo());
        const resolvedPublic = await ensureStored(getStoredPublicRepo());
        if (cancelled) return;
        setRepos(working);

        if (resolvedDrafts) {
          setSelectedRepoFullName(resolvedDrafts);
        } else if (resolvedPublic) {
          setSelectedRepoFullName(resolvedPublic);
        } else if (working.length > 0) {
          const preferred = working.find(
            (r) => r.name.toLowerCase().includes('thinking') || r.name.toLowerCase().includes('posts')
          );
          setSelectedRepoFullName((preferred || working[0]).full_name);
        }
      } catch (err: any) {
        if (!cancelled) setErrorMsg(err.message || 'Failed to load repositories');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, token]);

  // Load post index + auto-load last 10 posts whenever selected repo changes
  const fetchAllPostsIndex = async () => {
    const target = parseOwnerAndRepo(selectedRepoFullName, githubUser.login);
    if (!token || !target) return;

    setListLoading(true);
    setErrorMsg('');
    setEntries([]);
    setSelectedFilePath(null);

    try {
      const repoObj = repos.find((r) => r.full_name === selectedRepoFullName);
      const { branch, isEmpty } = await getRepoBranchStatus(
        token,
        target.owner,
        target.repo,
        repoObj?.default_branch
      );
      setResolvedBranch(branch);

      if (isEmpty) {
        setListLoading(false);
        return;
      }

      const files = await listPostsFromGitHubRepo(token, target.owner, target.repo, branch);

      // Reverse so most recent timestamped / appended files come first, then take last 10 by default
      const orderedFiles = [...files].reverse();
      const initialLoadCount = Math.min(10, orderedFiles.length);

      const initialEntries: LoadedPostEntry[] = orderedFiles.map((file, idx) => ({
        file,
        loading: idx < initialLoadCount,
      }));
      setEntries(initialEntries);

      if (orderedFiles.length > 0) {
        setSelectedFilePath(orderedFiles[0].path);
      }

      // Auto-load the last 10 posts in parallel
      const batchToLoad = orderedFiles.slice(0, initialLoadCount);
      const results = await Promise.allSettled(
        batchToLoad.map((file) =>
          loadPostFromGitHubRepoWithBranch(token, target.owner, target.repo, file.path, branch)
        )
      );

      setEntries((prev) => {
        const updated = prev.map((entry, idx) => {
          if (idx >= initialLoadCount) return entry;
          const res = results[idx];
          if (res.status === 'fulfilled') {
            return { ...entry, post: res.value, loading: false };
          }
          return {
            ...entry,
            loading: false,
            error: res.reason?.message || 'Failed to load post',
          };
        });

        // Sort loaded entries newest-first by savedAt/createdAt while keeping remaining ones below
        const loadedPart = updated
          .slice(0, initialLoadCount)
          .sort((a, b) => {
            const ta = new Date(a.post?.savedAt || a.post?.createdAt || 0).getTime();
            const tb = new Date(b.post?.savedAt || b.post?.createdAt || 0).getTime();
            return tb - ta;
          });
        const remainingPart = updated.slice(initialLoadCount);
        const combined = [...loadedPart, ...remainingPart];

        if (combined.length > 0) {
          setSelectedFilePath(combined[0].file.path);
        }
        return combined;
      });
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load saved posts');
    } finally {
      setListLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && selectedRepoFullName) {
      fetchAllPostsIndex();
    }
  }, [isOpen, selectedRepoFullName]);

  // Fetch Git commit history when selecting a post
  useEffect(() => {
    if (!isOpen || !selectedFilePath || !token) return;
    const target = parseOwnerAndRepo(selectedRepoFullName, githubUser.login);
    if (!target) return;

    const currentEntry = entries.find((e) => e.file.path === selectedFilePath);
    if (!currentEntry || currentEntry.commits !== undefined || currentEntry.commitsLoading) return;

    setEntries((prev) =>
      prev.map((e) =>
        e.file.path === selectedFilePath ? { ...e, commitsLoading: true } : e
      )
    );

    listFileCommits(token, target.owner, target.repo, selectedFilePath, resolvedBranch)
      .then((commits) => {
        setEntries((prev) =>
          prev.map((e) =>
            e.file.path === selectedFilePath
              ? { ...e, commits, commitsLoading: false }
              : e
          )
        );
      })
      .catch(() => {
        setEntries((prev) =>
          prev.map((e) =>
            e.file.path === selectedFilePath
              ? { ...e, commits: [], commitsLoading: false }
              : e
          )
        );
      });
  }, [isOpen, selectedFilePath, entries.length]);

  // Load an unloaded post on click
  const handleSelectPost = async (entry: LoadedPostEntry) => {
    setSelectedFilePath(entry.file.path);
    setMobileShowDetail(true);

    if (entry.post || entry.loading) return;

    const target = parseOwnerAndRepo(selectedRepoFullName, githubUser.login);
    if (!target || !token) return;

    setEntries((prev) =>
      prev.map((e) =>
        e.file.path === entry.file.path ? { ...e, loading: true, error: undefined } : e
      )
    );

    try {
      const post = await loadPostFromGitHubRepoWithBranch(
        token,
        target.owner,
        target.repo,
        entry.file.path,
        resolvedBranch
      );
      setEntries((prev) =>
        prev.map((e) =>
          e.file.path === entry.file.path ? { ...e, post, loading: false } : e
        )
      );
    } catch (err: any) {
      setEntries((prev) =>
        prev.map((e) =>
          e.file.path === entry.file.path
            ? { ...e, loading: false, error: err.message || 'Failed to load post' }
            : e
        )
      );
    }
  };

  const handleDelete = async (entry: LoadedPostEntry) => {
    const target = parseOwnerAndRepo(selectedRepoFullName, githubUser.login);
    if (!target || !token) return;
    if (!confirm(`Delete "${entry.post?.title || entry.file.name}" from ${selectedRepoFullName}?`)) {
      return;
    }

    try {
      await deletePostFromGitHubRepo(
        token,
        target.owner,
        target.repo,
        entry.file.path,
        entry.file.sha,
        resolvedBranch
      );
      setEntries((prev) => {
        const remaining = prev.filter((e) => e.file.path !== entry.file.path);
        if (selectedFilePath === entry.file.path) {
          setSelectedFilePath(remaining[0]?.file.path || null);
        }
        return remaining;
      });
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to delete post');
    }
  };

  const handlePublishAndCreateLink = async (entry: LoadedPostEntry) => {
    if (!entry.post || !token) return;
    const publicTarget = parseOwnerAndRepo(publicRepo, githubUser.login);
    if (!publicTarget) {
      setErrorMsg('Please configure a Public Published Repository in GitHub Account settings first.');
      return;
    }
    const privateTarget = parseOwnerAndRepo(selectedRepoFullName, githubUser.login);

    setPublishingPath(entry.file.path);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const result = await publishDraftToPublicRepo({
        token,
        publicOwner: publicTarget.owner,
        publicRepo: publicTarget.repo,
        post: entry.post,
        slug: entry.post.id || entry.file.id,
        privateOwner: privateTarget?.owner,
        privateRepo: privateTarget?.repo,
        sourcePrivateSlug: entry.file.id,
        removeFromPrivate: Boolean(privateTarget && `${privateTarget.owner}/${privateTarget.repo}` !== `${publicTarget.owner}/${publicTarget.repo}`),
      });

      if (result.removedFromPrivate) {
        // Switch view or update entries list
        setSuccessMsg(`Moved to ${publicTarget.owner}/${publicTarget.repo} & created public link!`);
        setEntries((prev) => {
          const remaining = prev.filter((e) => e.file.path !== entry.file.path);
          if (selectedFilePath === entry.file.path) {
            setSelectedFilePath(remaining[0]?.file.path || null);
          }
          return remaining;
        });
      } else {
        setSuccessMsg(`Published to ${publicTarget.owner}/${publicTarget.repo} & created public link!`);
        setEntries((prev) =>
          prev.map((e) =>
            e.file.path === entry.file.path && e.post
              ? {
                  ...e,
                  post: {
                    ...e.post,
                    publishedRepo: `${publicTarget.owner}/${publicTarget.repo}`,
                    publicShareUrl: result.shareUrl,
                  },
                }
              : e
          )
        );
      }

      navigator.clipboard.writeText(result.shareUrl).catch(() => {});
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to publish post to public repository');
    } finally {
      setPublishingPath(null);
    }
  };

  const handleCopyShareUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedShareUrl(true);
    setTimeout(() => setCopiedShareUrl(false), 2000);
  };

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((e) => {
      const nameMatch = e.file.name.toLowerCase().includes(q);
      const titleMatch = e.post?.title?.toLowerCase().includes(q);
      const contentMatch =
        e.post?.polishedContent?.toLowerCase().includes(q) ||
        e.post?.rawContent?.toLowerCase().includes(q);
      return nameMatch || titleMatch || contentMatch;
    });
  }, [entries, searchQuery]);

  const selectedEntry = entries.find((e) => e.file.path === selectedFilePath) || null;
  const loadedCount = entries.filter((e) => Boolean(e.post)).length;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 text-slate-100 flex flex-col">
      
      {/* FULL-SCREEN HEADER */}
      <header className="border-b border-slate-800 bg-slate-900/95 backdrop-blur-md px-3 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-750 border border-slate-700 text-xs font-semibold text-slate-200 hover:text-white inline-flex items-center gap-1.5 transition shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Back to Studio</span>
            <span className="sm:hidden">Back</span>
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <FolderGit2 className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-sm sm:text-base text-white truncate">Saved Posts</h2>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-400/10 text-amber-300 border border-amber-400/20 font-medium whitespace-nowrap">
                  {loadedCount}/{entries.length} loaded
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden md:block">
                Last 10 posts loaded automatically • Click any post in the index to inspect
              </p>
            </div>
          </div>
        </div>

        {/* Right Controls: Repo Selector & Refresh */}
        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <select
            value={selectedRepoFullName}
            onChange={(e) => {
              setSelectedRepoFullName(e.target.value);
              setSuccessMsg('');
            }}
            className="h-9 text-xs bg-slate-950 border border-slate-700 rounded-lg px-2.5 text-amber-300 font-medium focus:outline-none focus:border-amber-500 flex-1 sm:flex-initial max-w-[260px]"
          >
            {repos.map((r) => {
              const roleTag =
                r.full_name === draftsRepo && r.full_name === publicRepo
                  ? '[Drafts & Public]'
                  : r.full_name === draftsRepo
                  ? '[Drafts]'
                  : r.full_name === publicRepo
                  ? '[Published]'
                  : r.private
                  ? '(Private)'
                  : '(Public)';
              return (
                <option key={r.id} value={r.full_name}>
                  {roleTag} {r.full_name}
                </option>
              );
            })}
          </select>

          <button
            type="button"
            onClick={fetchAllPostsIndex}
            disabled={listLoading}
            className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-750 border border-slate-700 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition shrink-0"
            title="Refresh posts from GitHub"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${listLoading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </header>

      {/* Status Banners */}
      {errorMsg && (
        <div className="px-4 sm:px-6 py-2.5 bg-red-500/10 border-b border-red-500/20 text-red-300 text-xs flex items-center gap-2 shrink-0">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="px-4 sm:px-6 py-2.5 bg-emerald-500/10 border-b border-emerald-500/20 text-emerald-300 text-xs flex items-center gap-2 shrink-0">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* SPLIT-PANE WORKSPACE */}
      <div className="flex-1 flex overflow-hidden relative">
        
        {/* LEFT SIDEBAR: INDEX OF ALL POSTS */}
        <aside
          className={`w-full lg:w-80 xl:w-96 border-r border-slate-800 bg-slate-900/50 flex flex-col shrink-0 ${
            mobileShowDetail ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Search Input */}
          <div className="p-3 border-b border-slate-800">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter posts by title or filename..."
                className="w-full h-9 pl-8 pr-3 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {/* Index List */}
          <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
            {listLoading && entries.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
                <span>Loading saved posts index...</span>
              </div>
            ) : filteredEntries.length === 0 ? (
              <div className="py-12 px-4 text-center text-xs text-slate-500 space-y-2">
                <FileText className="w-8 h-8 mx-auto opacity-40" />
                <p>No saved posts found in <code className="text-amber-400">{selectedRepoFullName}/posts/</code>.</p>
                <button
                  type="button"
                  onClick={onClose}
                  className="text-amber-400 hover:underline font-semibold"
                >
                  Return to Studio to create one ➔
                </button>
              </div>
            ) : (
              filteredEntries.map((entry) => {
                const isSelected = selectedFilePath === entry.file.path;
                const post = entry.post;
                const displayTitle = post?.title?.trim() || formatShortLabel(entry.file.name);
                const hasSocial = Boolean(post?.socialPosts && post.socialPosts.length > 0);
                const artifactCount = post?.artifactsGenerated?.length || 0;

                return (
                  <button
                    key={entry.file.path}
                    type="button"
                    onClick={() => handleSelectPost(entry)}
                    className={`w-full text-left p-3 rounded-xl border transition flex flex-col gap-1.5 ${
                      isSelected
                        ? 'bg-indigo-600/15 border-indigo-500/50 shadow-sm'
                        : 'bg-slate-950/60 border-slate-800/80 hover:border-slate-700 hover:bg-slate-900/80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-white line-clamp-1">
                        {displayTitle}
                      </span>
                      {entry.loading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400 shrink-0" />
                      ) : post ? (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
                          Loaded
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700 shrink-0">
                          Click to load
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] font-mono text-slate-400 truncate">
                      {entry.file.path}
                    </p>

                    {post && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[10px] text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5 text-slate-500" />
                          {formatDate(post.createdAt || post.savedAt)}
                        </span>
                        {hasSocial && (
                          <span className="px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/30 font-medium">
                            Posted
                          </span>
                        )}
                        {artifactCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-medium">
                            {artifactCount} artifact{artifactCount > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* RIGHT PANE: SELECTED POST DETAILS, METADATA & CHANGE HISTORY */}
        <section
          className={`flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 ${
            mobileShowDetail ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Mobile Back to Index button */}
          <div className="lg:hidden mb-4">
            <button
              type="button"
              onClick={() => setMobileShowDetail(false)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Posts Index ({entries.length})</span>
            </button>
          </div>

          {!selectedEntry ? (
            <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-slate-500 text-sm text-center gap-2">
              <FileText className="w-10 h-10 opacity-40" />
              <p>Select a post from the index on the left to inspect its content and metadata.</p>
            </div>
          ) : selectedEntry.loading ? (
            <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-slate-400 text-xs gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
              <span>Loading post &amp; metadata from GitHub...</span>
            </div>
          ) : selectedEntry.error ? (
            <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-xs">
              {selectedEntry.error}
            </div>
          ) : selectedEntry.post ? (
            <div className="max-w-5xl mx-auto space-y-6">
              
              {/* POST HEADER & ACTIONS */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <img
                    src={
                      selectedEntry.post.authorAvatar ||
                      githubUser.avatar_url ||
                      `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedEntry.post.authorName || 'User')}&background=4f46e5&color=fff`
                    }
                    alt={selectedEntry.post.authorName}
                    className="w-11 h-11 rounded-full object-cover ring-2 ring-indigo-500/30 shrink-0"
                  />
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-xl font-bold text-white break-words">
                      {selectedEntry.post.title || selectedEntry.file.name}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 mt-1">
                      <span>{selectedEntry.post.authorName} ({selectedEntry.post.authorHandle})</span>
                      <span className="font-mono text-amber-400/90">{selectedEntry.file.path}</span>
                      <a
                        href={selectedEntry.file.html_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-indigo-400 hover:underline inline-flex items-center gap-1"
                      >
                        <span>View on GitHub</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {publicRepo && selectedRepoFullName !== publicRepo && (
                    <button
                      type="button"
                      disabled={publishingPath === selectedEntry.file.path}
                      onClick={() => handlePublishAndCreateLink(selectedEntry)}
                      className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition disabled:opacity-50"
                      title={`Move to ${publicRepo} and create public share link`}
                    >
                      {publishingPath === selectedEntry.file.path ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Globe className="w-3.5 h-3.5" />
                      )}
                      <span>Publish &amp; Create Link</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const currentRepoObj = repos.find((r) => r.full_name === selectedRepoFullName);
                      const ownerRepo = parseOwnerAndRepo(selectedRepoFullName, githubUser.login);
                      const isViewingPublic = currentRepoObj ? !currentRepoObj.private : selectedRepoFullName === publicRepo;
                      const derivedShareUrl =
                        selectedEntry.post!.publicShareUrl ||
                        (isViewingPublic && ownerRepo
                          ? buildShareablePostUrl(ownerRepo.owner, ownerRepo.repo, selectedEntry.file.id, resolvedBranch)
                          : undefined);

                      onOpenInStudio({
                        ...selectedEntry.post!,
                        publishedRepo:
                          selectedEntry.post!.publishedRepo ||
                          (isViewingPublic ? selectedRepoFullName : undefined),
                        publicShareUrl: derivedShareUrl,
                      });
                      onClose();
                    }}
                    className="h-9 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Open in Studio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(selectedEntry)}
                    className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-red-500/15 border border-slate-700 hover:border-red-500/40 text-slate-300 hover:text-red-300 text-xs font-medium inline-flex items-center gap-1.5 transition"
                    title="Delete from GitHub repo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Delete</span>
                  </button>
                </div>
              </div>

              {/* PUBLIC SHARE LINK BANNER (if in public repo or has publicShareUrl) */}
              {(() => {
                const currentRepoObj = repos.find((r) => r.full_name === selectedRepoFullName);
                const ownerRepo = parseOwnerAndRepo(selectedRepoFullName, githubUser.login);
                const isViewingPublic = currentRepoObj ? !currentRepoObj.private : selectedRepoFullName === publicRepo;
                const shareUrl =
                  selectedEntry.post.publicShareUrl ||
                  (isViewingPublic && ownerRepo
                    ? buildShareablePostUrl(ownerRepo.owner, ownerRepo.repo, selectedEntry.file.id, resolvedBranch)
                    : '');

                if (!shareUrl) return null;

                return (
                  <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                        <Link2 className="w-4 h-4" />
                        <span>Public Shareable Link (Anyone can open without signing in)</span>
                      </p>
                      <p className="text-xs font-mono text-slate-200 truncate">{shareUrl}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyShareUrl(shareUrl)}
                        className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
                      >
                        {copiedShareUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedShareUrl ? 'Copied!' : 'Copy Link'}</span>
                      </button>
                      <a
                        href={shareUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-8 px-3 rounded-lg bg-slate-900 border border-slate-700 hover:border-slate-500 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition"
                      >
                        <span>Open</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                );
              })()}

              {/* METADATA SUMMARY GRID */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                
                {/* Card 1: Post Metadata */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Post Metadata</span>
                  </h4>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">Created:</span>
                      <span className="text-slate-200 font-medium text-right">
                        {formatDate(selectedEntry.post.createdAt || selectedEntry.post.savedAt)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">Last Saved:</span>
                      <span className="text-slate-200 font-medium text-right">
                        {formatDate(selectedEntry.post.savedAt)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">Origin Note:</span>
                      <span className="text-amber-300 font-medium text-right truncate max-w-[160px]" title={selectedEntry.post.rawNoteDate}>
                        {selectedEntry.post.rawNoteDate || 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card 2: Artifacts Generated */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Share2 className="w-3.5 h-3.5 text-amber-400" />
                    <span>Artifacts Generated</span>
                  </h4>
                  {selectedEntry.post.artifactsGenerated && selectedEntry.post.artifactsGenerated.length > 0 ? (
                    <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                      {selectedEntry.post.artifactsGenerated.map((art, i) => (
                        <div
                          key={`${art.type}-${i}`}
                          className="p-2 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-[11px]"
                        >
                          <span className="text-amber-300 font-medium truncate">{art.label}</span>
                          <span className="text-slate-500 shrink-0">{formatDate(art.generatedAt)}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800/80 text-xs text-slate-500">
                      No exported artifacts recorded yet (LinkedIn Text, PDF Carousel, X Thread, or Embed).
                    </div>
                  )}
                </div>

                {/* Card 3: Direct Social Posting Status */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Send className="w-3.5 h-3.5 text-sky-400" />
                    <span>Direct Social Publishing</span>
                  </h4>
                  {selectedEntry.post.socialPosts && selectedEntry.post.socialPosts.length > 0 ? (
                    <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                      {selectedEntry.post.socialPosts.map((sp, i) => (
                        <div
                          key={`${sp.platform}-${i}`}
                          className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-[11px] space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-emerald-400 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              {sp.platform === 'linkedin' ? 'LinkedIn' : 'X (Twitter)'} • {sp.format}
                            </span>
                            {sp.postUrl && (
                              <a
                                href={sp.postUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sky-400 hover:underline inline-flex items-center gap-0.5"
                              >
                                View <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            )}
                          </div>
                          <p className="text-slate-500">{formatDate(sp.publishedAt)}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800/80 text-xs text-slate-500">
                      Not posted directly from connected LinkedIn/X accounts yet.
                    </div>
                  )}
                </div>

              </div>

              {/* DUAL-LAYER POST CONTENT VIEWER */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-indigo-400" />
                    <span>Saved Content</span>
                  </h4>
                  <div className="inline-flex p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                    <button
                      type="button"
                      onClick={() => setContentViewMode('split')}
                      className={`px-2.5 py-1 rounded-lg font-medium transition ${
                        contentViewMode === 'split' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Side-by-Side
                    </button>
                    <button
                      type="button"
                      onClick={() => setContentViewMode('polished')}
                      className={`px-2.5 py-1 rounded-lg font-medium transition ${
                        contentViewMode === 'polished' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      AI Polished
                    </button>
                    <button
                      type="button"
                      onClick={() => setContentViewMode('raw')}
                      className={`px-2.5 py-1 rounded-lg font-medium transition ${
                        contentViewMode === 'raw' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Raw Thinking
                    </button>
                  </div>
                </div>

                <div
                  className={`grid gap-4 ${
                    contentViewMode === 'split' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {(contentViewMode === 'split' || contentViewMode === 'polished') && (
                    <div className="p-4 rounded-xl bg-slate-950 border border-indigo-500/30 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-300 uppercase tracking-wider">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>AI Polished Version</span>
                      </div>
                      <div className="text-xs sm:text-sm text-slate-200 whitespace-pre-line leading-relaxed">
                        {selectedEntry.post.polishedContent || '(Empty)'}
                      </div>
                    </div>
                  )}

                  {(contentViewMode === 'split' || contentViewMode === 'raw') && (
                    <div className="p-4 rounded-xl bg-[#fefce8] text-slate-900 border border-amber-300 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs font-bold text-amber-900 uppercase tracking-wider">
                        <span className="flex items-center gap-1.5">
                          <Brain className="w-3.5 h-3.5 text-amber-700" />
                          <span>Original Human Thinking</span>
                        </span>
                      </div>
                      {selectedEntry.post.rawNoteContext && (
                        <p className="text-[11px] italic text-amber-800 bg-amber-100/80 px-2.5 py-1.5 rounded border-l-2 border-amber-500">
                          {selectedEntry.post.rawNoteContext}
                        </p>
                      )}
                      <div className="font-mono text-xs text-slate-800 whitespace-pre-line leading-relaxed">
                        {selectedEntry.post.rawContent || '(Empty)'}
                      </div>
                    </div>
                  )}
                </div>

                {selectedEntry.post.tags && selectedEntry.post.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {selectedEntry.post.tags.map((tag, idx) => (
                      <span
                        key={idx}
                        className="text-[11px] px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-blue-400"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* CHANGE HISTORY (GIT COMMITS) */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <GitCommit className="w-4 h-4 text-emerald-400" />
                  <span>Change History (Git Commits)</span>
                </h4>

                {selectedEntry.commitsLoading ? (
                  <div className="py-4 text-xs text-slate-400 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                    <span>Fetching commit history from GitHub...</span>
                  </div>
                ) : selectedEntry.commits && selectedEntry.commits.length > 0 ? (
                  <div className="space-y-2">
                    {selectedEntry.commits.map((commit) => (
                      <div
                        key={commit.sha}
                        className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                          {commit.authorAvatar ? (
                            <img
                              src={commit.authorAvatar}
                              alt={commit.authorName}
                              className="w-6 h-6 rounded-full object-cover shrink-0"
                            />
                          ) : (
                            <GitCommit className="w-4 h-4 text-emerald-400 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="text-slate-200 font-medium truncate">{commit.message}</p>
                            <p className="text-[11px] text-slate-500">
                              {commit.authorName} • {formatDate(commit.date)}
                            </p>
                          </div>
                        </div>
                        <a
                          href={commit.html_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-[11px] px-2 py-1 rounded bg-slate-900 border border-slate-800 text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1 self-start sm:self-auto shrink-0"
                        >
                          <span>{commit.sha.slice(0, 7)}</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">No commit history available for this file.</p>
                )}
              </div>

            </div>
          ) : null}
        </section>

      </div>
    </div>
  );
};
