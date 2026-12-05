import React, { useState, useRef, useEffect } from 'react';
import {
  Brain, Share2, BookOpen, Send, ChevronDown, Plus,
  FolderGit2, Menu, X, Check, Sparkles, Save
} from 'lucide-react';
import { GithubIcon } from './icons/GithubIcon';
import { samplePresets } from '../data/samplePresets';
import { PostData } from '../types';
import { GitHubUser } from '../services/githubStorage';

interface NavbarProps {
  currentPost: PostData;
  onSelectPreset: (post: PostData) => void;
  onOpenSave: () => void;
  onOpenExport: () => void;
  onOpenPublish: () => void;
  onOpenGitHubSync: () => void;
  onOpenSavedPosts: () => void;
  onNewDraft: () => void;
  githubUser: GitHubUser | null;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentPost,
  onSelectPreset,
  onOpenSave,
  onOpenExport,
  onOpenPublish,
  onOpenGitHubSync,
  onOpenSavedPosts,
  onNewDraft,
  githubUser,
}) => {
  const [examplesOpen, setExamplesOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileExamplesOpen, setMobileExamplesOpen] = useState(false);
  const examplesRef = useRef<HTMLDivElement>(null);

  // Close Examples dropdown on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (examplesRef.current && !examplesRef.current.contains(e.target as Node)) {
        setExamplesOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExamplesOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleSelectExample = (preset: PostData) => {
    onSelectPreset(preset);
    setExamplesOpen(false);
    setMobileMenuOpen(false);
    setMobileExamplesOpen(false);
  };

  const menuButtonClass =
    'h-9 px-3.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap border transition';

  return (
    <header className="sticky top-0 z-50 border-b border-slate-800 bg-slate-900/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center gap-4">
        
        {/* LEFT: Brand */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 via-purple-500 to-amber-500 p-0.5 shadow-lg shadow-indigo-500/20">
            <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
              <Brain className="w-4 h-4 text-amber-400" />
            </div>
          </div>
          <div className="leading-tight">
            <h1 className="font-bold text-base sm:text-lg tracking-tight text-white flex items-center gap-1.5">
              Original<span className="text-amber-400">Thinking</span>
            </h1>
            <p className="text-[11px] text-slate-400 hidden xl:block">
              AI Polish + Raw Human Authenticity
            </p>
          </div>
        </div>

        {/* Divider */}
        <div className="hidden lg:block h-6 w-px bg-slate-800 mx-1 shrink-0" />

        {/* TOP-LEVEL MENU OPTIONS (Desktop Ribbon - Uniformly Spaced & Sized) */}
        <nav className="hidden lg:flex items-center gap-2.5" aria-label="Primary menu">
          
          {/* Examples Top-Level Menu Item */}
          <div className="relative" ref={examplesRef}>
            <button
              type="button"
              onClick={() => setExamplesOpen((prev) => !prev)}
              aria-expanded={examplesOpen}
              className={`${menuButtonClass} ${
                examplesOpen
                  ? 'bg-slate-800 border-indigo-500/50 text-white'
                  : 'bg-slate-900/90 border-slate-700/80 text-slate-200 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
              <span>Examples</span>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${examplesOpen ? 'rotate-180' : ''}`} />
            </button>

            {examplesOpen && (
              <div className="absolute left-0 mt-2 w-80 bg-slate-900 border border-slate-700/80 rounded-xl shadow-2xl shadow-black/50 p-2 z-50 space-y-1">
                <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  <span>Load an Example Post</span>
                </div>
                {samplePresets.map((preset) => {
                  const isActive = currentPost.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectExample(preset)}
                      className={`w-full text-left px-3 py-2.5 rounded-lg transition flex items-start justify-between gap-2 ${
                        isActive
                          ? 'bg-indigo-600/20 border border-indigo-500/40 text-white'
                          : 'hover:bg-slate-800/80 border border-transparent text-slate-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{preset.title}</p>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {preset.rawNoteContext}
                        </p>
                      </div>
                      {isActive && <Check className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* New Blank Draft */}
          <button
            type="button"
            onClick={onNewDraft}
            className={`${menuButtonClass} bg-slate-900/90 border-slate-700/80 text-slate-200 hover:bg-slate-800 hover:text-white`}
            title="Start a blank post"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-400" />
            <span>New Blank</span>
          </button>

          {/* Save Post (Create New or Update Existing) */}
          <button
            type="button"
            onClick={onOpenSave}
            className={`${menuButtonClass} bg-slate-900/90 border-slate-700/80 text-slate-200 hover:bg-slate-800 hover:text-white`}
            title="Save post to GitHub as new or update existing"
          >
            <Save className="w-3.5 h-3.5 text-amber-400" />
            <span>Save</span>
          </button>

          {/* Saved Posts from Connected GitHub Account */}
          {githubUser && (
            <button
              type="button"
              onClick={onOpenSavedPosts}
              className={`${menuButtonClass} bg-slate-900/90 border-slate-700/80 text-slate-200 hover:bg-slate-800 hover:text-white`}
              title={`View saved posts from @${githubUser.login}'s GitHub repository`}
            >
              <FolderGit2 className="w-3.5 h-3.5 text-amber-400" />
              <span>Saved Posts</span>
            </button>
          )}

          {/* Copy & Export */}
          <button
            type="button"
            onClick={onOpenExport}
            className={`${menuButtonClass} bg-slate-900/90 border-slate-700/80 text-slate-200 hover:bg-slate-800 hover:text-white`}
            title="Copy formatted text, download PDF carousel, or copy embed code"
          >
            <Share2 className="w-3.5 h-3.5 text-indigo-400" />
            <span>Copy & Export</span>
          </button>
        </nav>

        {/* SPACER: Separates menu options cleanly from right-side Account Bubble + 1-Click Post */}
        <div className="flex-1" />

        {/* RIGHT: Connected Account Display Bubble + Single 1-Click Post CTA */}
        <div className="flex items-center gap-2.5 shrink-0">
          
          {/* Connected Account Display Bubble (GitHub Repo Storage) */}
          <button
            type="button"
            onClick={onOpenGitHubSync}
            className={`h-9 px-3 rounded-full text-xs font-medium inline-flex items-center gap-2 border transition whitespace-nowrap ${
              githubUser
                ? 'bg-slate-800/90 border-emerald-500/40 text-slate-100 hover:border-emerald-400/70'
                : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
            title={
              githubUser
                ? `Connected to GitHub as @${githubUser.login} — click to manage account & target repo`
                : 'Connect GitHub account and choose target repo'
            }
          >
            {githubUser ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                <img
                  src={githubUser.avatar_url}
                  alt={githubUser.login}
                  className="w-5 h-5 rounded-full object-cover ring-1 ring-slate-600"
                />
                <span className="hidden sm:inline max-w-[110px] truncate">@{githubUser.login}</span>
              </>
            ) : (
              <>
                <GithubIcon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="hidden sm:inline">Connect GitHub</span>
              </>
            )}
          </button>

          {/* SINGLE 1-CLICK POST BUTTON */}
          <button
            type="button"
            onClick={onOpenPublish}
            className="h-9 px-3.5 rounded-lg bg-gradient-to-r from-blue-600 via-indigo-600 to-amber-500 hover:from-blue-500 hover:to-amber-400 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-md shadow-indigo-600/30 transition-all hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5 shrink-0" />
            <span>1-Click Post</span>
          </button>

          {/* Mobile / Tablet Hamburger Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden h-9 w-9 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-white inline-flex items-center justify-center transition"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

      </div>

      {/* MOBILE / TABLET MENU DRAWER */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-800 bg-slate-950/95 px-4 py-3 space-y-2">
          
          {/* Examples Accordion in Mobile Menu */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 overflow-hidden">
            <button
              type="button"
              onClick={() => setMobileExamplesOpen((prev) => !prev)}
              className="w-full h-10 px-3.5 flex items-center justify-between text-xs font-medium text-slate-200 hover:bg-slate-800/70 transition"
            >
              <span className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-indigo-400" />
                <span>Examples</span>
              </span>
              <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${mobileExamplesOpen ? 'rotate-180' : ''}`} />
            </button>
            {mobileExamplesOpen && (
              <div className="border-t border-slate-800 p-1.5 space-y-1 bg-slate-950/60">
                {samplePresets.map((preset) => {
                  const isActive = currentPost.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectExample(preset)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs transition flex items-center justify-between gap-2 ${
                        isActive
                          ? 'bg-indigo-600/20 text-white border border-indigo-500/40'
                          : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span className="truncate font-medium">{preset.title}</span>
                      {isActive && <Check className="w-3.5 h-3.5 text-indigo-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onNewDraft();
                setMobileMenuOpen(false);
              }}
              className="h-10 px-3.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-medium text-slate-200 hover:bg-slate-800 flex items-center gap-2 transition"
            >
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>New Blank</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenSave();
                setMobileMenuOpen(false);
              }}
              className="h-10 px-3.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-medium text-slate-200 hover:bg-slate-800 flex items-center gap-2 transition"
            >
              <Save className="w-4 h-4 text-amber-400" />
              <span>Save Post</span>
            </button>

            {githubUser && (
              <button
                type="button"
                onClick={() => {
                  onOpenSavedPosts();
                  setMobileMenuOpen(false);
                }}
                className="h-10 px-3.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-medium text-slate-200 hover:bg-slate-800 flex items-center gap-2 transition"
              >
                <FolderGit2 className="w-4 h-4 text-amber-400" />
                <span>Saved Posts</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onOpenExport();
                setMobileMenuOpen(false);
              }}
              className="h-10 px-3.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-medium text-slate-200 hover:bg-slate-800 flex items-center gap-2 transition"
            >
              <Share2 className="w-4 h-4 text-indigo-400" />
              <span>Copy & Export</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
