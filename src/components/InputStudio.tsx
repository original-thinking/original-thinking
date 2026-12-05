import React, { useState, lazy, Suspense } from 'react';
import {
  Sparkles, Brain, Clock, MapPin, RotateCcw,
  ChevronDown, ChevronUp, FileText, HardDrive, Maximize2, Loader2
} from 'lucide-react';
import { PostData } from '../types';
import { getDefaultPostSlug } from '../services/githubStorage';
import { formatOriginTimestamp } from '../utils/formatters';
import type { ExpandedPane } from './FullScreenMarkdownEditor';

const FullScreenMarkdownEditor = lazy(() =>
  import('./FullScreenMarkdownEditor').then((m) => ({
    default: m.FullScreenMarkdownEditor,
  }))
);

interface InputStudioProps {
  post: PostData;
  onChange: (updated: Partial<PostData>) => void;
  isGitHubConnected?: boolean;
  isProfileSaved?: boolean;
}

export const InputStudio: React.FC<InputStudioProps> = ({
  post,
  onChange,
  isGitHubConnected = false,
  isProfileSaved = false,
}) => {
  const [showAuthorSettings, setShowAuthorSettings] = useState(false);
  const [expandedPane, setExpandedPane] = useState<ExpandedPane | null>(null);

  const polishedCharCount = post.polishedContent.length;
  const rawCharCount = post.rawContent.length;
  const targetSlug = getDefaultPostSlug(post);

  return (
    <div className="bg-[#F4F1EA] border border-stone-200 rounded-3xl p-3.5 sm:p-5 shadow-sm flex flex-col gap-4 sm:gap-5">
      {/* Author Bar Accordion */}
      <div className="border border-stone-200 rounded-2xl bg-white overflow-hidden shadow-sm">
        <button
          type="button"
          onClick={() => setShowAuthorSettings(!showAuthorSettings)}
          aria-expanded={showAuthorSettings}
          className="w-full px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-[#FCFBF8] transition"
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={post.authorAvatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(post.authorName || 'User')}&background=0f766e&color=fff`}
              alt={post.authorName}
              className="w-8 h-8 rounded-full object-cover ring-2 ring-teal-600/25 shrink-0"
              onError={(e) => {
                (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(post.authorName || 'User')}&background=0f766e&color=fff`;
              }}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-xs font-bold text-stone-900 truncate">{post.authorName || 'Anonymous'}</p>
                {isGitHubConnected && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200">
                    GitHub Avatar
                  </span>
                )}
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-stone-100 text-stone-700 border border-stone-200 hidden sm:inline-flex items-center gap-1">
                  <HardDrive className="w-2.5 h-2.5 text-teal-700" aria-hidden="true" /> Auto-saved offline
                </span>
              </div>
              <p className="text-[11px] text-stone-500 truncate max-w-[200px] sm:max-w-md">{post.authorTitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-stone-600 shrink-0">
            <span className="hidden sm:inline">Author &amp; Bio</span>
            {showAuthorSettings ? <ChevronUp className="w-4 h-4" aria-hidden="true" /> : <ChevronDown className="w-4 h-4" aria-hidden="true" />}
          </div>
        </button>

        {showAuthorSettings && (
          <div className="p-4 border-t border-stone-200 grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FCFBF8]">
            <div>
              <label htmlFor="author-name-input" className="text-[11px] font-semibold text-stone-600 uppercase tracking-wider block mb-1">
                Full Name
              </label>
              <input
                id="author-name-input"
                type="text"
                value={post.authorName}
                onChange={(e) => onChange({ authorName: e.target.value })}
                placeholder="Your full name"
                className="w-full text-xs bg-white border border-stone-200 rounded-xl px-3 py-2 text-stone-900 placeholder-stone-400 focus:outline-none focus:border-teal-600"
              />
            </div>
            <div>
              <label htmlFor="author-handle-input" className="text-[11px] font-semibold text-stone-600 uppercase tracking-wider block mb-1">
                Handle (X / Twitter)
              </label>
              <input
                id="author-handle-input"
                type="text"
                value={post.authorHandle}
                onChange={(e) => onChange({ authorHandle: e.target.value })}
                placeholder="@yourhandle"
                className="w-full text-xs bg-white border border-stone-200 rounded-xl px-3 py-2 text-stone-900 placeholder-stone-400 focus:outline-none focus:border-teal-600"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="author-title-input" className="text-[11px] font-semibold text-stone-600 uppercase tracking-wider block mb-1">
                Headline / Title (LinkedIn)
              </label>
              <input
                id="author-title-input"
                type="text"
                value={post.authorTitle}
                onChange={(e) => onChange({ authorTitle: e.target.value })}
                placeholder="Your role, company, or headline"
                className="w-full text-xs bg-white border border-stone-200 rounded-xl px-3 py-2 text-stone-900 placeholder-stone-400 focus:outline-none focus:border-teal-600"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="author-avatar-input" className="text-[11px] font-semibold text-stone-600 uppercase tracking-wider block mb-1">
                Profile Avatar URL (Auto-filled on GitHub Connect)
              </label>
              <input
                id="author-avatar-input"
                type="text"
                value={post.authorAvatar}
                onChange={(e) => onChange({ authorAvatar: e.target.value })}
                placeholder="https://avatars.githubusercontent.com/..."
                className="w-full text-xs font-mono bg-white border border-stone-200 rounded-xl px-3 py-2 text-stone-700 placeholder-stone-400 focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>
        )}
      </div>

      {/* Optional Post Title Bar (used for GitHub commit filename) */}
      <div className="border border-stone-200 rounded-2xl bg-white px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3 shadow-sm">
        <div className="flex items-center gap-2 shrink-0">
          <FileText className="w-4 h-4 text-amber-600" aria-hidden="true" />
          <label htmlFor="post-title-input" className="text-xs font-semibold text-stone-800">
            Post Title <span className="text-stone-400 font-normal">(Optional)</span>
          </label>
        </div>
        <input
          id="post-title-input"
          type="text"
          value={post.title}
          onChange={(e) => onChange({ title: e.target.value })}
          placeholder="Optional title — used as the filename when committing to GitHub..."
          className="flex-1 text-xs sm:text-sm bg-[#FCFBF8] border border-stone-200 rounded-xl px-3 py-1.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:border-teal-600"
        />
        <div className="text-[11px] font-mono text-stone-600 bg-[#F4F1EA] border border-stone-200 px-2.5 py-1.5 rounded-lg shrink-0 truncate max-w-full sm:max-w-[240px]" title={`Target path: posts/${targetSlug}.md`}>
          posts/<span className="text-teal-800 font-semibold">{targetSlug}</span>.md
        </div>
      </div>

      {/* Two-Column Editor Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        
        {/* COLUMN 1: AI POLISHED VERSION */}
        <div className="flex flex-col bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 shadow-sm relative group focus-within:border-teal-600 transition">
          <div className="mb-1.5">
            <span className="block text-[9px] font-mono font-medium uppercase tracking-[0.2em] text-stone-400/75 select-none pointer-events-none">
              Left Pane
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-stone-100">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="p-1.5 rounded-xl bg-teal-50 text-teal-700 border border-teal-200 shrink-0">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-xs font-bold text-teal-900 uppercase tracking-wider truncate">
                  AI Polished Post
                </h2>
                <p className="text-[11px] text-stone-500 truncate">What audience sees first (LinkedIn / X format)</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="text-right">
                <span className={`text-[11px] font-mono ${polishedCharCount > 3000 ? 'text-red-600 font-bold' : 'text-stone-600'}`}>
                  {polishedCharCount.toLocaleString()} / 3,000
                </span>
                <p className="text-[10px] text-stone-500">
                  {polishedCharCount <= 280 ? `X: ${polishedCharCount}/280 · Fits Tweet` : 'LinkedIn / Thread'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpandedPane('polished')}
                title="Expand AI Polished Post in full-screen rich Markdown editor"
                aria-label="Expand AI Polished Post to full-screen editor"
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#F4F1EA] hover:bg-teal-50 border border-stone-200 hover:border-teal-300 text-stone-700 hover:text-teal-800 text-[11px] font-semibold inline-flex items-center gap-1 transition"
              >
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Expand</span>
              </button>
            </div>
          </div>

          <textarea
            aria-label="AI Polished Post content"
            value={post.polishedContent}
            onChange={(e) => onChange({ polishedContent: e.target.value })}
            placeholder="Paste or write the polished, structured post here with hooks, bullet points, and conclusions..."
            rows={16}
            className="w-full mt-3 flex-1 bg-transparent text-stone-900 text-sm leading-relaxed placeholder-stone-400 focus:outline-none resize-none font-sans"
          />
        </div>

        {/* COLUMN 2: ORIGINAL HUMAN THINKING */}
        <div className="flex flex-col bg-[#FBF7EC] border border-amber-200/80 rounded-2xl p-4 sm:p-5 shadow-sm relative group focus-within:border-amber-500 transition">
          <div className="mb-1.5">
            <span className="block text-[9px] font-mono font-medium uppercase tracking-[0.2em] text-amber-800/45 select-none pointer-events-none">
              Right Pane
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-amber-200/70">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="p-1.5 rounded-xl bg-amber-100/90 text-amber-800 border border-amber-200 shrink-0">
                <Brain className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-xs font-bold text-amber-950 uppercase tracking-wider truncate">
                  Original Human Thinking
                </h2>
                <p className="text-[11px] text-amber-900/75 truncate">Raw notes, mind maps, drafts, voice transcripts &amp; resources</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="text-right">
                <span className="text-[11px] font-mono font-semibold text-amber-800">
                  {rawCharCount} chars
                </span>
                <p className="text-[10px] text-amber-800/70">
                  Unedited draft
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpandedPane('raw')}
                title="Expand Original Human Thinking in full-screen rich Markdown editor"
                aria-label="Expand Original Human Thinking to full-screen editor"
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-amber-100/70 hover:bg-amber-200/70 border border-amber-200 hover:border-amber-300 text-amber-950 text-[11px] font-semibold inline-flex items-center gap-1 transition"
              >
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Expand</span>
              </button>
            </div>
          </div>

          {/* Context Origin Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3 p-2.5 rounded-xl bg-amber-100/40 border border-amber-200/70">
            <div className="flex items-center gap-1.5 min-w-0">
              <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
              <input
                aria-label="Origin note date and time"
                type="text"
                value={post.rawNoteDate}
                onChange={(e) => onChange({ rawNoteDate: e.target.value })}
                placeholder="Auto-set when you start writing..."
                className="text-[11px] bg-transparent text-amber-950 placeholder-amber-700/50 focus:outline-none w-full min-w-0"
              />
              <button
                type="button"
                onClick={() => onChange({ rawNoteDate: formatOriginTimestamp() })}
                title="Reset date & time to current time"
                aria-label="Reset origin note date and time to current time"
                className="p-1 rounded-md text-amber-700/75 hover:text-amber-950 hover:bg-amber-200/60 transition shrink-0"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
              <input
                aria-label="Origin note context"
                type="text"
                value={post.rawNoteContext}
                onChange={(e) => onChange({ rawNoteContext: e.target.value })}
                placeholder="Context (e.g. Scrawled in Notes after incident)"
                className="text-[11px] bg-transparent text-amber-950 placeholder-amber-700/50 focus:outline-none w-full"
              />
            </div>
          </div>

          <textarea
            aria-label="Original Human Thinking raw content"
            value={post.rawContent}
            onChange={(e) => onChange({ rawContent: e.target.value })}
            placeholder="Pour your raw thoughts here without editing. Voice transcripts, messy bullet points, mind maps, links, frustrations, actual metrics..."
            rows={14}
            className="w-full mt-3 flex-1 bg-transparent text-stone-900 text-sm leading-relaxed placeholder-stone-400 focus:outline-none resize-none font-mono"
          />
        </div>

      </div>

      {/* Lazy-Loaded Full-Screen Rich Markdown Editor */}
      {expandedPane && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-[#FCFBF8] flex flex-col items-center justify-center gap-3 text-stone-600 text-sm">
              <Loader2 className="w-6 h-6 animate-spin text-teal-700" aria-hidden="true" />
              <span>Opening full-screen rich Markdown editor...</span>
            </div>
          }
        >
          <FullScreenMarkdownEditor
            pane={expandedPane}
            post={post}
            onChange={onChange}
            onSwitchPane={setExpandedPane}
            onClose={() => setExpandedPane(null)}
          />
        </Suspense>
      )}
    </div>
  );
};
