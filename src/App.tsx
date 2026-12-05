import React, { useState, useEffect, useCallback } from 'react';
import { Navbar } from './components/Navbar';
import { InputStudio } from './components/InputStudio';
import { InteractiveSimulator } from './components/InteractiveSimulator';
import { ExportModal } from './components/ExportModal';
import { PublishModal } from './components/PublishModal';
import { GitHubSyncModal } from './components/GitHubSyncModal';
import { SavePostModal } from './components/SavePostModal';
import { PublishPublicModal } from './components/PublishPublicModal';
import { SavedPostsView } from './components/SavedPostsView';
import { PublicPostReader } from './components/PublicPostReader';
import { samplePresets } from './data/samplePresets';
import {
  PostData, DeviceMode, AuthStatus, ArtifactRecord, SocialPublishRecord
} from './types';
import { loadAuthorProfile, saveAuthorProfile } from './utils/profileStorage';
import { GitHubUser, validateGitHubToken } from './services/githubStorage';
import { Eye, Edit3, Plus, Save, Globe } from 'lucide-react';

function applySavedProfileToPost(post: PostData): PostData {
  const saved = loadAuthorProfile();
  if (!saved) return post;

  return {
    ...post,
    authorName: saved.authorName || post.authorName,
    authorHandle: saved.authorHandle || post.authorHandle,
    authorTitle: saved.authorTitle || post.authorTitle,
    authorAvatar: saved.authorAvatar || post.authorAvatar,
  };
}

interface PublicViewParams {
  owner: string;
  repo: string;
  postSlug: string;
  branch?: string;
}

function getPublicViewParamsFromUrl(): PublicViewParams | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const owner = params.get('u')?.trim();
    const repo = params.get('repo')?.trim();
    const postSlug = params.get('post')?.trim();
    const branch = params.get('b')?.trim() || undefined;
    if (owner && repo && postSlug) {
      return { owner, repo, postSlug, branch };
    }
    return null;
  } catch {
    return null;
  }
}

export const App: React.FC = () => {
  const [publicViewParams, setPublicViewParams] = useState<PublicViewParams | null>(() =>
    getPublicViewParamsFromUrl()
  );
  const [currentPost, setCurrentPost] = useState<PostData>(() =>
    applySavedProfileToPost({
      ...samplePresets[0],
      createdAt: new Date().toISOString(),
    })
  );
  // Default landing page: Dual-Pane Input Studio
  const [activeTab, setActiveTab] = useState<'editor' | 'simulator'>('editor');
  const [deviceMode, setDeviceMode] = useState<DeviceMode>('desktop');
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isPublishOpen, setIsPublishOpen] = useState(false);
  const [isGitHubSyncOpen, setIsGitHubSyncOpen] = useState(false);
  const [isSaveOpen, setIsSaveOpen] = useState(false);
  const [isPublicPublishOpen, setIsPublicPublishOpen] = useState(false);
  const [isSavedPostsOpen, setIsSavedPostsOpen] = useState(false);

  const [githubUser, setGithubUser] = useState<GitHubUser | null>(null);
  const [isProfileSaved, setIsProfileSaved] = useState<boolean>(() => Boolean(loadAuthorProfile()));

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

  // Update author bio & localStorage when GitHub user connects
  const handleGitHubConnected = useCallback((user: GitHubUser) => {
    setGithubUser(user);
    const saved = loadAuthorProfile();

    setCurrentPost((prev) => {
      const nextAuthorName = saved?.hasCustomIdentity ? prev.authorName : (user.name || prev.authorName);
      const nextAuthorHandle = saved?.hasCustomIdentity ? prev.authorHandle : `@${user.login}`;
      const nextAuthorTitle = saved?.hasCustomIdentity ? prev.authorTitle : (user.bio || prev.authorTitle);
      const nextAuthorAvatar = user.avatar_url || prev.authorAvatar;

      saveAuthorProfile({
        authorName: nextAuthorName,
        authorHandle: nextAuthorHandle,
        authorTitle: nextAuthorTitle,
        authorAvatar: nextAuthorAvatar,
        hasCustomIdentity: saved?.hasCustomIdentity ?? false,
      });
      setIsProfileSaved(true);

      return {
        ...prev,
        authorName: nextAuthorName,
        authorHandle: nextAuthorHandle,
        authorTitle: nextAuthorTitle,
        authorAvatar: nextAuthorAvatar,
      };
    });
  }, []);

  const handleGitHubDisconnected = useCallback(() => {
    setGithubUser(null);
    setIsSavedPostsOpen(false);
  }, []);

  // Auto-restore GitHub session on mount if PAT is stored in localStorage
  useEffect(() => {
    const storedToken = localStorage.getItem('ot_gh_token');
    if (storedToken) {
      validateGitHubToken(storedToken)
        .then((user) => {
          handleGitHubConnected(user);
        })
        .catch(() => {
          // Token expired or invalid; user can re-enter in GitHub Sync modal
        });
    }
  }, [handleGitHubConnected]);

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

  const handlePostChange = (updated: Partial<PostData>) => {
    setCurrentPost((prev) => {
      const next = { ...prev, ...updated };

      // Persist author fullname/handle/headline/avatar to localStorage when edited
      const authorFieldChanged =
        updated.authorName !== undefined ||
        updated.authorHandle !== undefined ||
        updated.authorTitle !== undefined ||
        updated.authorAvatar !== undefined;

      if (authorFieldChanged) {
        const textIdentityEdited =
          updated.authorName !== undefined ||
          updated.authorHandle !== undefined ||
          updated.authorTitle !== undefined;

        saveAuthorProfile({
          authorName: next.authorName,
          authorHandle: next.authorHandle,
          authorTitle: next.authorTitle,
          authorAvatar: next.authorAvatar,
          hasCustomIdentity: textIdentityEdited ? true : undefined,
        });
        setIsProfileSaved(true);
      }

      return next;
    });
  };

  const handleRecordArtifact = (artifact: ArtifactRecord) => {
    setCurrentPost((prev) => ({
      ...prev,
      artifactsGenerated: [...(prev.artifactsGenerated || []), artifact],
    }));
  };

  const handleRecordSocialPublish = (record: SocialPublishRecord) => {
    setCurrentPost((prev) => ({
      ...prev,
      socialPosts: [...(prev.socialPosts || []), record],
    }));
  };

  const handleSelectPreset = (preset: PostData) => {
    setCurrentPost(
      applySavedProfileToPost({
        ...preset,
        createdAt: new Date().toISOString(),
      })
    );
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
    } catch {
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
    } catch {
      setAuthStatus((prev) => ({
        ...prev,
        [platform]: { ...prev[platform], connected: false },
      }));
    }
  };

  const handleNewDraft = () => {
    setCurrentPost((prev) =>
      applySavedProfileToPost({
        id: `draft-${Date.now()}`,
        title: '',
        polishedContent: '',
        rawContent: '',
        authorName: prev.authorName,
        authorHandle: prev.authorHandle,
        authorTitle: prev.authorTitle,
        authorAvatar: prev.authorAvatar,
        rawNoteDate: 'Just now',
        rawNoteContext: '',
        createdAt: new Date().toISOString(),
        artifactsGenerated: [],
        socialPosts: [],
        tags: ['#OriginalThinking', '#Authenticity'],
      })
    );
    setActiveTab('editor');
  };

  const handleExitPublicReader = (loadedPost?: PostData) => {
    window.history.replaceState({}, '', window.location.pathname);
    setPublicViewParams(null);
    if (loadedPost) {
      setCurrentPost(loadedPost);
      setActiveTab('editor');
    }
  };

  if (publicViewParams) {
    return (
      <PublicPostReader
        owner={publicViewParams.owner}
        repo={publicViewParams.repo}
        postSlug={publicViewParams.postSlug}
        branch={publicViewParams.branch}
        onExitToStudio={handleExitPublicReader}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      
      {/* Top Navigation */}
      <Navbar
        currentPost={currentPost}
        onSelectPreset={handleSelectPreset}
        onOpenExport={() => setIsExportOpen(true)}
        onOpenPublish={() => setIsPublishOpen(true)}
        onOpenGitHubSync={() => setIsGitHubSyncOpen(true)}
        onOpenSavedPosts={() => setIsSavedPostsOpen(true)}
        githubUser={githubUser}
      />

      {/* Main Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-5 sm:space-y-6">
        
        {/* Workspace Mode Navigation Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-800">
          
          <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 p-1 bg-slate-900 border border-slate-800 rounded-xl w-full sm:w-auto">
            <button
              onClick={() => setActiveTab('editor')}
              className={`flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition whitespace-nowrap ${
                activeTab === 'editor'
                  ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="sm:hidden">Studio</span>
              <span className="hidden sm:inline">Dual-Pane Input Studio</span>
            </button>

            <button
              onClick={() => setActiveTab('simulator')}
              className={`flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition whitespace-nowrap ${
                activeTab === 'simulator'
                  ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="sm:hidden">Simulator</span>
              <span className="hidden sm:inline">Live Post Simulator & Toggle</span>
            </button>
          </div>

          {/* New, Save (Private Draft) & Make Public Actions */}
          <div className="flex items-center justify-end gap-2 text-xs flex-wrap">
            <button
              type="button"
              onClick={handleNewDraft}
              className="h-9 px-3 rounded-lg bg-slate-900 border border-slate-700/80 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-white inline-flex items-center gap-1.5 transition whitespace-nowrap"
              title="Start a new blank post"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-400" />
              <span>New</span>
            </button>

            <button
              type="button"
              onClick={() => setIsSaveOpen(true)}
              className="h-9 px-3.5 rounded-lg bg-slate-900 border border-amber-500/40 text-xs font-semibold text-amber-300 hover:bg-amber-500/15 hover:text-amber-200 inline-flex items-center gap-1.5 transition whitespace-nowrap"
              title="Save or update draft in your Private GitHub Repo"
            >
              <Save className="w-3.5 h-3.5 text-amber-400" />
              <span>Save</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPublicPublishOpen(true)}
              className="h-9 px-3.5 rounded-lg bg-slate-900 border border-emerald-500/40 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/15 hover:text-emerald-200 inline-flex items-center gap-1.5 transition whitespace-nowrap"
              title="Save or update directly to your Public GitHub Repo & create shareable link"
            >
              <Globe className="w-3.5 h-3.5 text-emerald-400" />
              <span>Make Public</span>
            </button>
          </div>

        </div>

        {/* Dynamic View Tab Rendering */}
        {activeTab === 'editor' && (
          <InputStudio
            post={currentPost}
            onChange={handlePostChange}
            isGitHubConnected={Boolean(githubUser)}
            isProfileSaved={isProfileSaved}
          />
        )}

        {activeTab === 'simulator' && (
          <InteractiveSimulator
            post={currentPost}
            deviceMode={deviceMode}
            onToggleDeviceMode={() => setDeviceMode(deviceMode === 'desktop' ? 'mobile' : 'desktop')}
          />
        )}

      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-4 px-4 text-center text-xs text-slate-500">
        <p>Original Thinking • Bridging AI-Polished Deliverables with Unfiltered Human Authenticity</p>
      </footer>

      {/* Copy / Export Modal */}
      <ExportModal
        post={currentPost}
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        onRecordArtifact={handleRecordArtifact}
        onOpenPublishLink={() => setIsPublicPublishOpen(true)}
      />

      {/* 1-Click Direct Social Publish Modal */}
      <PublishModal
        post={currentPost}
        isOpen={isPublishOpen}
        onClose={() => setIsPublishOpen(false)}
        authStatus={authStatus}
        onConnect={handleConnect}
        onDisconnect={handleDisconnect}
        onRecordSocialPublish={handleRecordSocialPublish}
        onRecordArtifact={handleRecordArtifact}
        githubUser={githubUser}
        onUpdatePost={handlePostChange}
      />

      {/* GitHub Account & Target Repo Modal */}
      <GitHubSyncModal
        isOpen={isGitHubSyncOpen}
        onClose={() => setIsGitHubSyncOpen(false)}
        githubUser={githubUser}
        onUserConnected={handleGitHubConnected}
        onUserDisconnected={handleGitHubDisconnected}
      />

      {/* Save Private Draft Modal */}
      <SavePostModal
        isOpen={isSaveOpen}
        onClose={() => setIsSaveOpen(false)}
        currentPost={currentPost}
        onUpdatePost={handlePostChange}
        githubUser={githubUser}
        onOpenAccountModal={() => setIsGitHubSyncOpen(true)}
      />

      {/* Make Public & Create Share Link Modal */}
      <PublishPublicModal
        isOpen={isPublicPublishOpen}
        onClose={() => setIsPublicPublishOpen(false)}
        currentPost={currentPost}
        onUpdatePost={handlePostChange}
        githubUser={githubUser}
        onOpenAccountModal={() => setIsGitHubSyncOpen(true)}
      />

      {/* Dedicated Full-Screen Saved Posts View */}
      {githubUser && (
        <SavedPostsView
          isOpen={isSavedPostsOpen}
          onClose={() => setIsSavedPostsOpen(false)}
          githubUser={githubUser}
          onOpenInStudio={(post) => {
            setCurrentPost(post);
            setActiveTab('editor');
          }}
        />
      )}

    </div>
  );
};
