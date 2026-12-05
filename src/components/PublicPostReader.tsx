import React, { useState, useEffect } from 'react';
import {
  Sparkles, Brain, ExternalLink, Copy, Check, Loader2,
  AlertCircle, ArrowRight, Layers, Calendar, Clock, Edit3
} from 'lucide-react';
import { PostData } from '../types';
import { fetchPublicPostFromGitHub } from '../services/githubStorage';

interface PublicPostReaderProps {
  owner: string;
  repo: string;
  postSlug: string;
  branch?: string;
  onExitToStudio: (loadedPost?: PostData) => void;
}

export const PublicPostReader: React.FC<PublicPostReaderProps> = ({
  owner,
  repo,
  postSlug,
  branch,
  onExitToStudio,
}) => {
  const [post, setPost] = useState<PostData | null>(null);
  const [githubUrl, setGithubUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<'polished' | 'raw' | 'split'>('polished');
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    fetchPublicPostFromGitHub(owner, repo, postSlug, branch)
      .then((res) => {
        if (cancelled) return;
        setPost(res.post);
        setGithubUrl(res.githubUrl);
      })
      .catch((err: any) => {
        if (cancelled) return;
        setError(err.message || 'Unable to load this public post.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [owner, repo, postSlug, branch]);

  // Keyboard shortcut: press T to toggle between Polished and Raw Thinking
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return;
      if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        setViewMode((prev) => (prev === 'polished' ? 'raw' : 'polished'));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const formattedDate = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      
      {/* Clean Reader Top Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-900/95 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 via-purple-500 to-amber-500 p-0.5 shadow-lg shadow-indigo-500/20 shrink-0">
              <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                <Brain className="w-4 h-4 text-amber-400" />
              </div>
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-sm sm:text-base text-white truncate">
                Original<span className="text-amber-400">Thinking</span>
              </h1>
              <p className="text-[11px] font-mono text-slate-400 truncate">
                @{owner}/{repo}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyLink}
              className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-750 border border-slate-700 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-amber-400" />}
              <span className="hidden sm:inline">{copiedLink ? 'Link Copied' : 'Copy Link'}</span>
            </button>

            <button
              type="button"
              onClick={() => onExitToStudio()}
              className="h-9 px-3.5 rounded-lg bg-gradient-to-r from-indigo-600 to-amber-500 hover:from-indigo-500 hover:to-amber-400 text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
            >
              <span>Create Your Own</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Reader Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-3 sm:px-6 py-6 sm:py-10">
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-400 text-sm">
            <Loader2 className="w-7 h-7 animate-spin text-amber-400" />
            <span>Loading dual-layer post from GitHub...</span>
          </div>
        ) : error ? (
          <div className="max-w-xl mx-auto p-6 rounded-2xl bg-slate-900 border border-red-500/30 text-center space-y-4">
            <AlertCircle className="w-10 h-10 text-red-400 mx-auto" />
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-white">Post Unavailable</h2>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => onExitToStudio()}
              className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <span>Go to Original Thinking Studio</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : post ? (
          <article className="space-y-5">
            
            {/* Author & Title Card */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={
                      post.authorAvatar ||
                      `https://ui-avatars.com/api/?name=${encodeURIComponent(post.authorName || owner)}&background=4f46e5&color=fff`
                    }
                    alt={post.authorName}
                    className="w-12 h-12 rounded-full object-cover ring-2 ring-indigo-500/40 shrink-0"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(post.authorName || owner)}&background=4f46e5&color=fff`;
                    }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm sm:text-base text-white truncate">
                        {post.authorName}
                      </span>
                      <span className="text-xs text-slate-400 font-mono">{post.authorHandle}</span>
                    </div>
                    {post.authorTitle && (
                      <p className="text-xs text-slate-400 line-clamp-1">{post.authorTitle}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 mt-1">
                      {(post.savedAt || post.createdAt) && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formattedDate(post.savedAt || post.createdAt)}
                        </span>
                      )}
                      {githubUrl && (
                        <a
                          href={githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-indigo-400 hover:underline inline-flex items-center gap-1"
                        >
                          <span>Source on GitHub</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onExitToStudio(post)}
                  className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-750 border border-slate-700 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition self-start sm:self-auto shrink-0"
                  title="Open a copy of this post in the Studio editor"
                >
                  <Edit3 className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Open in Studio</span>
                </button>
              </div>

              {post.title && post.title !== post.id && (
                <h2 className="text-lg sm:text-2xl font-bold text-white tracking-tight pt-2 border-t border-slate-800/80">
                  {post.title}
                </h2>
              )}
            </div>

            {/* Interactive Toggle Switch Bar */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                <span>Switch between the polished post &amp; the raw human thought behind it:</span>
              </div>

              <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() => setViewMode('polished')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition whitespace-nowrap ${
                    viewMode === 'polished'
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Polished</span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode('raw')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition whitespace-nowrap ${
                    viewMode === 'raw'
                      ? 'bg-amber-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Brain className="w-3.5 h-3.5" />
                  <span>Raw Mind</span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode('split')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition whitespace-nowrap ${
                    viewMode === 'split'
                      ? 'bg-slate-800 text-white shadow-md'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Both</span>
                </button>
              </div>
            </div>

            {/* Dual-Layer Content Display */}
            <div
              className={`grid gap-5 ${
                viewMode === 'split' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {(viewMode === 'polished' || viewMode === 'split') && (
                <div className="bg-slate-900 border border-indigo-500/30 rounded-2xl p-5 sm:p-7 shadow-xl space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-300">
                      <Sparkles className="w-4 h-4 text-indigo-400" />
                      AI Polished Post
                    </span>
                    {viewMode === 'polished' && (
                      <button
                        type="button"
                        onClick={() => setViewMode('raw')}
                        className="text-xs font-semibold text-amber-400 hover:text-amber-300 inline-flex items-center gap-1"
                      >
                        <span>See Raw Thinking</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="text-sm sm:text-base leading-relaxed text-slate-100 whitespace-pre-line">
                    {post.polishedContent}
                  </div>

                  {post.tags && post.tags.length > 0 && (
                    <div className="pt-3 border-t border-slate-800/80 flex flex-wrap gap-2">
                      {post.tags.map((tag, idx) => (
                        <span
                          key={idx}
                          className="text-xs font-semibold text-blue-400"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {(viewMode === 'raw' || viewMode === 'split') && (
                <div className="bg-[#fefce8] text-slate-900 border-2 border-amber-400 rounded-2xl p-5 sm:p-7 shadow-xl relative overflow-hidden space-y-4">
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-28 h-3.5 bg-amber-300/70 rounded-b border border-amber-400/40" />

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 pb-3 border-b border-amber-200">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-900">
                      <Brain className="w-4 h-4 text-amber-700" />
                      Original Human Thinking
                    </span>
                    {post.rawNoteDate && (
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] bg-amber-100 text-amber-900 px-2 py-0.5 rounded border border-amber-300">
                        <Clock className="w-3 h-3" />
                        {post.rawNoteDate}
                      </span>
                    )}
                  </div>

                  {post.rawNoteContext && (
                    <p className="text-xs italic text-amber-900 bg-amber-100/80 p-2.5 rounded-lg border-l-4 border-amber-500">
                      Origin Context: {post.rawNoteContext}
                    </p>
                  )}

                  <div className="font-mono text-xs sm:text-sm text-slate-900 whitespace-pre-line leading-relaxed">
                    {post.rawContent}
                  </div>

                  {viewMode === 'raw' && (
                    <div className="pt-3 border-t border-amber-200 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setViewMode('polished')}
                        className="text-xs font-bold text-amber-900 hover:underline inline-flex items-center gap-1"
                      >
                        <span>Back to Polished Post</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </article>
        ) : null}
      </main>

      <footer className="border-t border-slate-900 py-4 px-4 text-center text-xs text-slate-500">
        <p>Original Thinking • Public Post Reader (Powered by GitHub Pages)</p>
      </footer>
    </div>
  );
};
