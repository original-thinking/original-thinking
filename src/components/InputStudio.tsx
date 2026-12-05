import React, { useState } from 'react';
import {
  Sparkles, Brain, AlertCircle, CheckCircle2, Clock, MapPin,
  ChevronDown, ChevronUp, FileText, HardDrive
} from 'lucide-react';
import { PostData, DiffMetric } from '../types';
import { getDefaultPostSlug } from '../services/githubStorage';

interface InputStudioProps {
  post: PostData;
  onChange: (updated: Partial<PostData>) => void;
  metrics: DiffMetric;
  isGitHubConnected?: boolean;
  isProfileSaved?: boolean;
}

export const InputStudio: React.FC<InputStudioProps> = ({
  post,
  onChange,
  metrics,
  isGitHubConnected = false,
  isProfileSaved = false,
}) => {
  const [showAuthorSettings, setShowAuthorSettings] = useState(false);

  const polishedCharCount = post.polishedContent.length;
  const rawCharCount = post.rawContent.length;
  const targetSlug = getDefaultPostSlug(post);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 sm:p-5 shadow-xl flex flex-col gap-4 sm:gap-5">
      {/* Author Bar Accordion */}
      <div className="border border-slate-800 rounded-xl bg-slate-950/60 overflow-hidden">
        <button
          onClick={() => setShowAuthorSettings(!showAuthorSettings)}
          className="w-full px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-slate-900/50 transition"
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={post.authorAvatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(post.authorName || 'User')}&background=4f46e5&color=fff`}
              alt={post.authorName}
              className="w-8 h-8 rounded-full object-cover ring-2 ring-indigo-500/30 shrink-0"
              onError={(e) => {
                (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(post.authorName || 'User')}&background=4f46e5&color=fff`;
              }}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-xs font-semibold text-white truncate">{post.authorName || 'Anonymous'}</p>
                {isGitHubConnected && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    GitHub Avatar
                  </span>
                )}
                {isProfileSaved && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 hidden sm:inline-flex items-center gap-1">
                    <HardDrive className="w-2.5 h-2.5" /> Saved Locally
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 truncate max-w-[200px] sm:max-w-md">{post.authorTitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-400 shrink-0">
            <span className="hidden sm:inline">Author & Bio</span>
            {showAuthorSettings ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </button>

        {showAuthorSettings && (
          <div className="p-4 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-950/40">
            <div>
              <label className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={post.authorName}
                onChange={(e) => onChange({ authorName: e.target.value })}
                placeholder="Your full name"
                className="w-full text-xs bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block mb-1">
                Handle (X / Twitter)
              </label>
              <input
                type="text"
                value={post.authorHandle}
                onChange={(e) => onChange({ authorHandle: e.target.value })}
                placeholder="@yourhandle"
                className="w-full text-xs bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block mb-1">
                Headline / Title (LinkedIn)
              </label>
              <input
                type="text"
                value={post.authorTitle}
                onChange={(e) => onChange({ authorTitle: e.target.value })}
                placeholder="Your role, company, or headline"
                className="w-full text-xs bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block mb-1">
                Profile Avatar URL (Auto-filled on GitHub Connect)
              </label>
              <input
                type="text"
                value={post.authorAvatar}
                onChange={(e) => onChange({ authorAvatar: e.target.value })}
                placeholder="https://avatars.githubusercontent.com/..."
                className="w-full text-xs font-mono bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-300 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>
        )}
      </div>

      {/* Optional Post Title Bar (used for GitHub commit filename) */}
      <div className="border border-slate-800 rounded-xl bg-slate-950/60 px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <FileText className="w-4 h-4 text-amber-400" />
          <label htmlFor="post-title-input" className="text-xs font-semibold text-slate-300">
            Post Title <span className="text-slate-500 font-normal">(Optional)</span>
          </label>
        </div>
        <input
          id="post-title-input"
          type="text"
          value={post.title}
          onChange={(e) => onChange({ title: e.target.value })}
          placeholder="Optional title — used as the filename when committing to GitHub..."
          className="flex-1 text-xs sm:text-sm bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
        />
        <div className="text-[11px] font-mono text-slate-400 bg-slate-900/90 border border-slate-800 px-2.5 py-1.5 rounded-lg shrink-0 truncate max-w-full sm:max-w-[240px]" title={`Target path: posts/${targetSlug}.md`}>
          posts/<span className="text-amber-400">{targetSlug}</span>.md
        </div>
      </div>

      {/* Two-Column Editor Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        
        {/* COLUMN 1: AI POLISHED VERSION */}
        <div className="flex flex-col bg-slate-950/70 border border-slate-800/80 rounded-xl p-4 relative group focus-within:border-indigo-500/50 transition">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                <Sparkles className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-xs font-semibold text-white uppercase tracking-wider">
                  Version 1: AI Polished Post
                </h2>
                <p className="text-[11px] text-slate-400">What audience sees first (LinkedIn / X format)</p>
              </div>
            </div>
            <div className="text-right">
              <span className={`text-[11px] font-mono ${polishedCharCount > 3000 ? 'text-red-400 font-bold' : 'text-slate-400'}`}>
                {polishedCharCount} chars
              </span>
              <p className="text-[10px] text-slate-500">
                {polishedCharCount <= 280 ? 'Fits X Tweet' : 'Multi-tweet / LinkedIn'}
              </p>
            </div>
          </div>

          <textarea
            value={post.polishedContent}
            onChange={(e) => onChange({ polishedContent: e.target.value })}
            placeholder="Paste or write the polished, structured post here with hooks, bullet points, and conclusions..."
            rows={15}
            className="w-full mt-3 bg-transparent text-slate-100 text-sm leading-relaxed placeholder-slate-600 focus:outline-none resize-none font-sans"
          />

          {/* Polishing Guardrail Footer */}
          <div className="mt-3 pt-3 border-t border-slate-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 text-slate-400">
              {metrics.aiFluffFiltered[0] === 'None detected (Clean rewrite)' ? (
                <span className="flex items-center gap-1 text-emerald-400 text-[11px]">
                  <CheckCircle2 className="w-3.5 h-3.5" /> No generic AI clichés
                </span>
              ) : (
                <span className="flex items-center gap-1 text-amber-400 text-[11px]">
                  <AlertCircle className="w-3.5 h-3.5" /> Found: {metrics.aiFluffFiltered.join(', ')}
                </span>
              )}
            </div>
            <button
              onClick={() => {
                // Quick clean helper to clean obvious AI tropes
                let cleaned = post.polishedContent
                  .replace(/in today's fast-paced world,?/gi, 'today')
                  .replace(/delve into/gi, 'explore')
                  .replace(/it's a testament to/gi, 'it proves')
                  .replace(/game-changer/gi, 'breakthrough');
                onChange({ polishedContent: cleaned });
              }}
              className="text-[11px] text-indigo-400 hover:text-indigo-300 transition"
              title="Replace detected generic AI filler with human phrasing"
            >
              Quick De-Cliché
            </button>
          </div>
        </div>

        {/* COLUMN 2: ORIGINAL HUMAN THINKING */}
        <div className="flex flex-col bg-slate-950/70 border border-slate-800/80 rounded-xl p-4 relative group focus-within:border-amber-500/50 transition">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
                <Brain className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-xs font-semibold text-amber-300 uppercase tracking-wider">
                  Version 2: Original Human Thinking
                </h2>
                <p className="text-[11px] text-slate-400">The raw notes, voice transcript, messy emotions</p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[11px] font-mono text-amber-400">
                {rawCharCount} chars
              </span>
              <p className="text-[10px] text-amber-500/80">
                Authenticity: {metrics.authenticityScore}%
              </p>
            </div>
          </div>

          {/* Context Origin Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3 p-2 rounded-lg bg-amber-500/5 border border-amber-500/10">
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <input
                type="text"
                value={post.rawNoteDate}
                onChange={(e) => onChange({ rawNoteDate: e.target.value })}
                placeholder="Date/Time (e.g. Nov 4 • 6:18 AM)"
                className="text-[11px] bg-transparent text-amber-200 placeholder-amber-700/60 focus:outline-none w-full"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <input
                type="text"
                value={post.rawNoteContext}
                onChange={(e) => onChange({ rawNoteContext: e.target.value })}
                placeholder="Context (e.g. Scrawled in Notes after incident)"
                className="text-[11px] bg-transparent text-amber-200 placeholder-amber-700/60 focus:outline-none w-full"
              />
            </div>
          </div>

          <textarea
            value={post.rawContent}
            onChange={(e) => onChange({ rawContent: e.target.value })}
            placeholder="Pour your raw thoughts here without editing. Voice transcripts, messy bullet points, frustrations, actual metrics, things you'd normally hesitate to post publicly..."
            rows={13}
            className="w-full mt-3 bg-transparent text-amber-100/90 text-sm leading-relaxed placeholder-slate-600 focus:outline-none resize-none font-mono"
          />

          {/* Authenticity Prompt Helper */}
          <div className="mt-3 pt-3 border-t border-slate-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[11px] text-slate-400 italic">
              💡 Tip: Include the real struggle or emotion to make the contrast pop.
            </span>
            <button
              onClick={() => {
                const sampleAdd = "\n\nNote: If we're being honest, this was 10x harder than I'm making it sound.";
                onChange({ rawContent: post.rawContent + sampleAdd });
              }}
              className="text-[11px] text-amber-400 hover:text-amber-300 transition"
            >
              + Add Real Note
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
