import React, { useState, useEffect, useMemo } from 'react';
import { Navbar } from './components/Navbar';
import { InputStudio } from './components/InputStudio';
import { InteractiveSimulator } from './components/InteractiveSimulator';
import { DiffInspector } from './components/DiffInspector';
import { ExportModal } from './components/ExportModal';
import { PublishModal } from './components/PublishModal';
import { GitHubSyncModal } from './components/GitHubSyncModal';
import { samplePresets } from './data/samplePresets';
import { PostData, DeviceMode, AuthStatus } from './types';
import { calculateDiffMetrics } from './utils/formatters';
import { Eye, Edit3, GitCompare, Sparkles, Brain, Share2, Send, ShieldCheck } from 'lucide-react';
import { GithubIcon } from './components/icons/GithubIcon';

export const App: React.FC = () => {
  const [currentPost, setCurrentPost] = useState<PostData>(samplePresets[0]);
  const [activeTab, setActiveTab] = useState<'simulator' | 'editor' | 'diff'>('simulator');
  const [deviceMode, setDeviceMode] = useState<DeviceMode>('desktop');
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isPublishOpen, setIsPublishOpen] = useState(false);
  const [isGitHubSyncOpen, setIsGitHubSyncOpen] = useState(false);

  const [authStatus, setAuthStatus] = useState<AuthStatus>({
    linkedin: {
      connected: false,
      name: 'Alex Rivera',
      handle: 'alex-rivera-dev',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      headline: 'Head of Engineering at ScaleForge • Ex-Stripe',
    },
    x: {
      connected: false,
      name: 'Alex Rivera',
      handle: '@arivera_builds',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    },
    config: {
      hasRealLinkedInCreds: false,
      hasRealXCreds: false,
      mode: 'ready-with-simulator',
    },
  });

  // Fetch live auth status on mount (for self-hosted mode; silently falls back on static GH Pages)
  useEffect(() => {
    fetch('/api/auth/status')
      .then((res) => res.json())
      .then((data) => {
        if (data && data.linkedin) {
          setAuthStatus(data);
        }
      })
      .catch(() => {
        // Static GitHub Pages mode: API is not present, which is expected
      });
  }, []);

  // Compute diff metrics in real-time
  const metrics = useMemo(() => {
    return calculateDiffMetrics(currentPost.rawContent, currentPost.polishedContent);
  }, [currentPost.rawContent, currentPost.polishedContent]);

  const handlePostChange = (updated: Partial<PostData>) => {
    setCurrentPost((prev) => ({ ...prev, ...updated }));
  };

  const handleConnect = async (platform: 'linkedin' | 'x') => {
    try {
      const res = await fetch('/api/auth/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform }),
      });
      const data = await res.json();
      if (data.success) {
        setAuthStatus((prev) => ({
          ...prev,
          [platform]: { ...prev[platform], connected: true },
        }));
      }
    } catch (err) {
      // In static mode, simulate connection locally
      setAuthStatus((prev) => ({
        ...prev,
        [platform]: { ...prev[platform], connected: true },
      }));
    }
  };

  const handleDisconnect = async (platform: 'linkedin' | 'x') => {
    try {
      const res = await fetch('/api/auth/disconnect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform }),
      });
      const data = await res.json();
      if (data.success) {
        setAuthStatus((prev) => ({
          ...prev,
          [platform]: { ...prev[platform], connected: false },
        }));
      }
    } catch (err) {
      setAuthStatus((prev) => ({
        ...prev,
        [platform]: { ...prev[platform], connected: false },
      }));
    }
  };

  const handleNewDraft = () => {
    setCurrentPost({
      id: `custom-${Date.now()}`,
      title: 'Untitled Draft',
      polishedContent: 'Write your polished insight here...',
      rawContent: 'Write your raw unfiltered thought here...',
      authorName: currentPost.authorName,
      authorHandle: currentPost.authorHandle,
      authorTitle: currentPost.authorTitle,
      authorAvatar: currentPost.authorAvatar,
      rawNoteDate: 'Just now',
      rawNoteContext: 'Raw thought captured moments ago',
      tags: ['#OriginalThinking', '#Authenticity'],
    });
    setActiveTab('editor');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      
      {/* Top Navigation */}
      <Navbar
        currentPost={currentPost}
        onSelectPreset={setCurrentPost}
        onOpenExport={() => setIsExportOpen(true)}
        onOpenPublish={() => setIsPublishOpen(true)}
        onOpenGitHubSync={() => setIsGitHubSyncOpen(true)}
        deviceMode={deviceMode}
        onToggleDeviceMode={() => setDeviceMode(deviceMode === 'desktop' ? 'mobile' : 'desktop')}
        onNewDraft={handleNewDraft}
        authStatus={authStatus}
      />

      {/* Main Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        
        {/* Workspace Mode Navigation Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-800">
          
          <div className="flex items-center gap-2 p-1 bg-slate-900 border border-slate-800 rounded-xl overflow-x-auto">
            <button
              onClick={() => setActiveTab('simulator')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                activeTab === 'simulator'
                  ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Eye className="w-4 h-4" />
              <span>Live Post Simulator & Toggle</span>
            </button>

            <button
              onClick={() => setActiveTab('editor')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                activeTab === 'editor'
                  ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Edit3 className="w-4 h-4" />
              <span>Dual-Pane Input Studio</span>
            </button>

            <button
              onClick={() => setActiveTab('diff')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                activeTab === 'diff'
                  ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <GitCompare className="w-4 h-4" />
              <span>Diff & Authenticity</span>
            </button>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2.5 text-xs text-slate-400">
            <button
              onClick={() => setIsGitHubSyncOpen(true)}
              className="text-xs font-medium text-slate-300 hover:text-white flex items-center gap-1.5 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800 hover:border-slate-700 transition"
              title="Save or load posts from your GitHub repo"
            >
              <GithubIcon className="w-3.5 h-3.5 text-amber-400" />
              <span>GitHub Storage</span>
            </button>

            <button
              onClick={() => setIsPublishOpen(true)}
              className="text-xs font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 bg-amber-400/10 px-3 py-1.5 rounded-lg border border-amber-400/20 transition hover:bg-amber-400/20"
            >
              <Send className="w-3.5 h-3.5" />
              <span>1-Click Post</span>
            </button>
          </div>

        </div>

        {/* Dynamic View Tab Rendering */}
        {activeTab === 'simulator' && (
          <InteractiveSimulator post={currentPost} deviceMode={deviceMode} />
        )}

        {activeTab === 'editor' && (
          <InputStudio post={currentPost} onChange={handlePostChange} metrics={metrics} />
        )}

        {activeTab === 'diff' && (
          <DiffInspector post={currentPost} metrics={metrics} />
        )}

      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-4 text-center text-xs text-slate-500">
        <p>Original Thinking • Bridging AI-Polished Deliverables with Unfiltered Human Authenticity</p>
      </footer>

      {/* Copy / Export Modal */}
      <ExportModal
        post={currentPost}
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
      />

      {/* 1-Click Direct Social Publish Modal */}
      <PublishModal
        post={currentPost}
        isOpen={isPublishOpen}
        onClose={() => setIsPublishOpen(false)}
        authStatus={authStatus}
        onConnect={handleConnect}
        onDisconnect={handleDisconnect}
      />

      {/* GitHub Repo Storage & Sync Modal (GitHub Pages Mode) */}
      <GitHubSyncModal
        isOpen={isGitHubSyncOpen}
        onClose={() => setIsGitHubSyncOpen(false)}
        currentPost={currentPost}
        onLoadPost={(post) => setCurrentPost(post)}
      />

    </div>
  );
};
