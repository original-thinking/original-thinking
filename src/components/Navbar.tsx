import React from 'react';
import { Brain, Share2, Smartphone, Monitor, BookOpen, Send } from 'lucide-react';
import { GithubIcon } from './icons/GithubIcon';
import { samplePresets } from '../data/samplePresets';
import { PostData, DeviceMode, AuthStatus } from '../types';
import { GitHubUser } from '../services/githubStorage';

interface NavbarProps {
  currentPost: PostData;
  onSelectPreset: (post: PostData) => void;
  onOpenExport: () => void;
  onOpenPublish: () => void;
  onOpenGitHubSync: () => void;
  deviceMode: DeviceMode;
  onToggleDeviceMode: () => void;
  onNewDraft: () => void;
  authStatus: AuthStatus;
  githubUser: GitHubUser | null;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentPost,
  onSelectPreset,
  onOpenExport,
  onOpenPublish,
  onOpenGitHubSync,
  deviceMode,
  onToggleDeviceMode,
  onNewDraft,
  authStatus,
  githubUser,
}) => {
  const isAnyConnected = authStatus.linkedin.connected || authStatus.x.connected;
  const isPreset = samplePresets.some((p) => p.id === currentPost.id);

  return (
    <header className="sticky top-0 z-50 border-b border-slate-800 bg-slate-900/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 via-purple-500 to-amber-500 p-0.5 shadow-lg shadow-indigo-500/20">
            <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
              <Brain className="w-5 h-5 text-amber-400" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-lg tracking-tight text-white flex items-center gap-1.5">
                Original<span className="text-amber-400">Thinking</span>
              </h1>
              <span className="text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-amber-400/10 text-amber-400 border border-amber-400/20 hidden sm:inline-block">
                Dual-Layer Post
              </span>
            </div>
            <p className="text-xs text-slate-400 hidden lg:block">
              AI Polish + Raw Human Authenticity for LinkedIn & X
            </p>
          </div>
        </div>

        {/* Center / Presets */}
        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-400 hidden md:flex items-center gap-1">
            <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
            Examples:
          </label>
          <select
            value={currentPost.id}
            onChange={(e) => {
              const selected = samplePresets.find((p) => p.id === e.target.value);
              if (selected) onSelectPreset(selected);
            }}
            className="text-xs bg-slate-800 border border-slate-700 text-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 hover:bg-slate-750 transition max-w-[200px]"
          >
            {!isPreset && (
              <option value={currentPost.id}>
                📝 {currentPost.title?.trim() ? currentPost.title : 'Untitled Draft'}
              </option>
            )}
            {samplePresets.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.title}
              </option>
            ))}
          </select>

          <button
            onClick={onNewDraft}
            className="text-xs text-slate-300 hover:text-white px-2.5 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 transition hidden sm:inline-flex"
            title="Start blank draft"
          >
            + Blank
          </button>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Device Preview Toggle */}
          <button
            onClick={onToggleDeviceMode}
            className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 hover:text-white transition hidden sm:inline-flex"
            title={`Switch to ${deviceMode === 'desktop' ? 'Mobile' : 'Desktop'} Preview`}
          >
            {deviceMode === 'desktop' ? <Smartphone className="w-4 h-4" /> : <Monitor className="w-4 h-4" />}
          </button>

          {/* GitHub Repo Storage Button */}
          <button
            onClick={onOpenGitHubSync}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
              githubUser
                ? 'bg-slate-800 border-amber-500/40 text-amber-300 hover:border-amber-400/70'
                : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
            title="Save and load posts directly to/from your GitHub repository"
          >
            {githubUser ? (
              <img
                src={githubUser.avatar_url}
                alt={githubUser.login}
                className="w-4 h-4 rounded-full object-cover"
              />
            ) : (
              <GithubIcon className="w-3.5 h-3.5 text-amber-400" />
            )}
            <span className="hidden sm:inline">
              {githubUser ? `@${githubUser.login}` : 'GitHub Sync'}
            </span>
          </button>

          {/* Connected Accounts Status Pill (Self-Hosted mode) */}
          <button
            onClick={onOpenPublish}
            className={`hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border transition ${
              isAnyConnected
                ? 'bg-slate-800/80 border-slate-700 text-slate-300 hover:border-slate-600'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20'
            }`}
            title="Manage connected LinkedIn & X accounts"
          >
            <span className={`w-2 h-2 rounded-full ${isAnyConnected ? 'bg-emerald-400' : 'bg-amber-400'}`}></span>
            <span>{isAnyConnected ? 'Social Connected' : 'Connect Social'}</span>
          </button>

          {/* Copy & Export Suite */}
          <button
            onClick={onOpenExport}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 border border-slate-700 text-slate-200 text-xs font-semibold transition"
            title="Copy formatted text, download PDF, or copy embed code"
          >
            <Share2 className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">Copy/Export</span>
          </button>

          {/* 1-CLICK PUBLISH (PRIMARY ACTION) */}
          <button
            onClick={onOpenPublish}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-blue-600 via-indigo-600 to-amber-500 hover:from-blue-500 hover:to-amber-400 text-white font-bold text-xs sm:text-sm shadow-md shadow-indigo-600/30 transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <Send className="w-3.5 h-3.5" />
            <span>1-Click Post</span>
          </button>
        </div>

      </div>
    </header>
  );
};
