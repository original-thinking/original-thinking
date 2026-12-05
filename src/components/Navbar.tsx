import React, { useState, useRef, useEffect } from 'react';
import {
  Brain, BookOpen, ChevronDown, FolderGit2, Menu, X, Check, Sparkles, Info
} from 'lucide-react';
import { GithubIcon } from './icons/GithubIcon';
import { samplePresets } from '../data/samplePresets';
import { PostData } from '../types';
import { GitHubUser } from '../services/githubStorage';

interface NavbarProps {
  currentPost: PostData;
  onSelectPreset: (post: PostData) => void;
  onOpenGitHubSync: () => void;
  onOpenSavedPosts: () => void;
  onBackToLanding?: () => void;
  githubUser: GitHubUser | null;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentPost,
  onSelectPreset,
  onOpenGitHubSync,
  onOpenSavedPosts,
  onBackToLanding,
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
    'min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap border transition';

  return (
    <header className="sticky top-0 z-50 border-b border-stone-200/90 bg-[#FCFBF8]/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center gap-4">
        
        {/* LEFT: Brand */}
        {onBackToLanding ? (
          <button
            type="button"
            onClick={onBackToLanding}
            title="Back to Original Thinking overview"
            className="flex items-center gap-2.5 shrink-0 text-left rounded-xl hover:opacity-90 transition"
          >
            <div className="w-9 h-9 rounded-xl bg-stone-900 flex items-center justify-center shadow-md shadow-stone-900/15 ring-1 ring-stone-800">
              <Brain className="w-4 h-4 text-amber-400" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <h1 className="font-bold text-base sm:text-lg tracking-tight text-stone-900 flex items-center">
                Original<span className="font-serif italic font-semibold text-teal-700 ml-0.5">Thinking</span>
              </h1>
              <p className="text-[11px] text-stone-500 hidden xl:block">
                AI Polish + Raw Human Authenticity
              </p>
            </div>
          </button>
        ) : (
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-stone-900 flex items-center justify-center shadow-md shadow-stone-900/15 ring-1 ring-stone-800">
              <Brain className="w-4 h-4 text-amber-400" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <h1 className="font-bold text-base sm:text-lg tracking-tight text-stone-900 flex items-center">
                Original<span className="font-serif italic font-semibold text-teal-700 ml-0.5">Thinking</span>
              </h1>
              <p className="text-[11px] text-stone-500 hidden xl:block">
                AI Polish + Raw Human Authenticity
              </p>
            </div>
          </div>
        )}

        {/* Divider */}
        <div className="hidden lg:block h-6 w-px bg-stone-200 mx-1 shrink-0" />

        {/* TOP-LEVEL MENU OPTIONS (Desktop Ribbon - Uniformly Spaced & Sized) */}
        <nav aria-label="Studio navigation" className="hidden lg:flex items-center gap-2.5">
          
          {/* Examples Top-Level Menu Item */}
          <div className="relative" ref={examplesRef}>
            <button
              type="button"
              onClick={() => setExamplesOpen((prev) => !prev)}
              aria-expanded={examplesOpen}
              className={`${menuButtonClass} ${
                examplesOpen
                  ? 'bg-teal-50 border-teal-300 text-teal-900'
                  : 'bg-white border-stone-200 text-stone-700 hover:bg-[#F4F1EA] hover:text-stone-900'
              }`}
              title="Browse and load example dual-layer posts"
            >
              <BookOpen className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
              <span>Examples</span>
              <ChevronDown className={`w-3.5 h-3.5 text-stone-500 transition-transform ${examplesOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>

            {examplesOpen && (
              <div className="absolute left-0 mt-2 w-80 bg-white border border-stone-200 rounded-2xl shadow-xl shadow-stone-900/10 p-2 z-50 space-y-1">
                <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-amber-600" aria-hidden="true" />
                  <span>Load an Example Post</span>
                </div>
                {samplePresets.map((preset) => {
                  const isActive = currentPost.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectExample(preset)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl transition flex items-start justify-between gap-2 ${
                        isActive
                          ? 'bg-teal-50 border border-teal-200 text-teal-950'
                          : 'hover:bg-[#F4F1EA] border border-transparent text-stone-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{preset.title}</p>
                        <p className="text-[11px] text-stone-500 truncate mt-0.5">
                          {preset.rawNoteContext}
                        </p>
                      </div>
                      {isActive && <Check className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        {/* SPACER: Separates left menu options cleanly from right-side actions & GitHub Bubble */}
        <div className="flex-1" />

        {/* RIGHT: Saved Posts, About & Connected Account Display Bubble */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden lg:flex items-center gap-2.5">
            {/* Saved Posts from Connected GitHub Account */}
            {githubUser && (
              <button
                type="button"
                onClick={onOpenSavedPosts}
                className={`${menuButtonClass} bg-white border-stone-200 text-stone-700 hover:bg-[#F4F1EA] hover:text-stone-900`}
                title={`View saved posts from @${githubUser.login}'s GitHub repository`}
              >
                <FolderGit2 className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                <span>Saved Posts</span>
              </button>
            )}

            {onBackToLanding && (
              <button
                type="button"
                onClick={onBackToLanding}
                className={`${menuButtonClass} bg-white border-stone-200 text-stone-700 hover:bg-[#F4F1EA] hover:text-stone-900`}
                title="About Original Thinking"
              >
                <Info className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                <span>About</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenGitHubSync}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-2 border transition whitespace-nowrap ${
              githubUser
                ? 'bg-teal-50 border-teal-300 text-teal-900 hover:bg-teal-100/80'
                : 'bg-stone-900 border-stone-900 text-white hover:bg-stone-800 shadow-sm'
            }`}
            title={
              githubUser
                ? `Connected to GitHub as @${githubUser.login} — click to manage account & target repos`
                : 'Connect GitHub account and choose Private Drafts & Public Share repos'
            }
          >
            {githubUser ? (
              <>
                <span className="w-2 h-2 rounded-full bg-teal-600 shrink-0" />
                <img
                  src={githubUser.avatar_url}
                  alt={githubUser.login}
                  className="w-5 h-5 rounded-full object-cover ring-1 ring-teal-300"
                />
                <span className="hidden sm:inline max-w-[120px] truncate">@{githubUser.login}</span>
              </>
            ) : (
              <>
                <GithubIcon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="hidden sm:inline">Connect GitHub</span>
              </>
            )}
          </button>

          {/* Mobile / Tablet Hamburger Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden min-h-[38px] min-w-[38px] rounded-xl bg-white border border-stone-200 text-stone-700 hover:text-stone-900 inline-flex items-center justify-center transition"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-4 h-4" aria-hidden="true" /> : <Menu className="w-4 h-4" aria-hidden="true" />}
          </button>
        </div>

      </div>

      {/* MOBILE / TABLET MENU DRAWER */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-stone-200 bg-[#FCFBF8] px-4 py-3 space-y-2 shadow-lg">
          
          {/* Examples Accordion in Mobile Menu */}
          <div className="rounded-xl border border-stone-200 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setMobileExamplesOpen((prev) => !prev)}
              className="w-full min-h-[42px] px-3.5 flex items-center justify-between text-xs font-semibold text-stone-800 hover:bg-[#F4F1EA] transition"
            >
              <span className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-teal-700" aria-hidden="true" />
                <span>Examples</span>
              </span>
              <ChevronDown className={`w-4 h-4 text-stone-500 transition-transform ${mobileExamplesOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            {mobileExamplesOpen && (
              <div className="border-t border-stone-200 p-1.5 space-y-1 bg-[#F4F1EA]/60">
                {samplePresets.map((preset) => {
                  const isActive = currentPost.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectExample(preset)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs transition flex items-center justify-between gap-2 ${
                        isActive
                          ? 'bg-teal-50 text-teal-950 border border-teal-200'
                          : 'text-stone-700 hover:bg-white'
                      }`}
                    >
                      <span className="truncate font-medium">{preset.title}</span>
                      {isActive && <Check className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {githubUser && (
            <button
              type="button"
              onClick={() => {
                onOpenSavedPosts();
                setMobileMenuOpen(false);
              }}
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-stone-200 text-xs font-semibold text-stone-800 hover:bg-[#F4F1EA] flex items-center gap-2 transition"
            >
              <FolderGit2 className="w-4 h-4 text-amber-600" aria-hidden="true" />
              <span>Saved Posts</span>
            </button>
          )}

          {onBackToLanding && (
            <button
              type="button"
              onClick={() => {
                onBackToLanding();
                setMobileMenuOpen(false);
              }}
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-stone-200 text-xs font-semibold text-stone-800 hover:bg-[#F4F1EA] flex items-center gap-2 transition"
            >
              <Info className="w-4 h-4 text-teal-700" aria-hidden="true" />
              <span>About</span>
            </button>
          )}
        </div>
      )}
    </header>
  );
};
