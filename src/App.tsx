import React, { useState, useEffect, useCallback, useRef } from 'react';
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
import { LandingPage } from './components/LandingPage';
import {
  PostData, DeviceMode, AuthStatus, ArtifactRecord, SocialPublishRecord
} from './types';
import { loadAuthorProfile, saveAuthorProfile } from './utils/profileStorage';
import { loadWorkingDraft, saveWorkingDraft } from './utils/draftStorage';
import { formatOriginTimestamp } from './utils/formatters';
import { GitHubUser, validateGitHubToken, loadLatestSavedPost } from './services/githubStorage';
import { Eye, Edit3, Plus, Save, Globe, Share, Send, AlertTriangle, Loader2 } from 'lucide-react';

function getPostEditorSnapshot(post: PostData): string {
  return JSON.stringify({
    title: post.title,
    polishedContent: post.polishedContent,
    rawContent: post.rawContent,
    rawNoteDate: post.rawNoteDate,
    rawNoteContext: post.rawNoteContext,
    tags: post.tags,
  });
}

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

function createBlankPost(): PostData {
  return applySavedProfileToPost({
    id: `draft-${Date.now()}`,
    title: '',
    polishedContent: '',
    rawContent: '',
    authorName: 'Your Name',
    authorHandle: '@yourhandle',
    authorTitle: 'Writer & Creator',
    authorAvatar: '',
    rawNoteDate: '',
    rawNoteContext: '',
    createdAt: new Date().toISOString(),
    publishedRepo: undefined,
    publicShareUrl: undefined,
    artifactsGenerated: [],
    socialPosts: [],
    tags: ['#OriginalThinking', '#Authenticity'],
  });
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

function getInitialPageFromUrl(): 'landing' | 'studio' {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'studio' || window.location.hash === '#studio') {
      return 'studio';
    }
  } catch {
    // Fall back to landing page
  }
  return 'landing';
}

export const App: React.FC = () => {
  const [publicViewParams, setPublicViewParams] = useState<PublicViewParams | null>(() =>
    getPublicViewParamsFromUrl()
  );
  const [activePage, setActivePage] = useState<'landing' | 'studio'>(() =>
    getInitialPageFromUrl()
  );
  const initialWorkingDraft = useRef(loadWorkingDraft());
  const initialPostRef = useRef<PostData>(
    initialWorkingDraft.current?.post
      ? applySavedProfileToPost(initialWorkingDraft.current.post)
      : createBlankPost()
  );
  const hasRestoredLocalPost = Boolean(
    initialWorkingDraft.current &&
      (initialWorkingDraft.current.post.title.trim() ||
        initialWorkingDraft.current.post.polishedContent.trim() ||
        initialWorkingDraft.current.post.rawContent.trim() ||
        initialWorkingDraft.current.post.savedAt ||
        initialWorkingDraft.current.post.publishedRepo)
  );

  const [currentPost, setCurrentPost] = useState<PostData>(() => initialPostRef.current);
  const [savedSnapshot, setSavedSnapshot] = useState<string>(() =>
    initialWorkingDraft.current?.savedSnapshot || getPostEditorSnapshot(initialPostRef.current)
  );
  const canAutoLoadSavedPostRef = useRef<boolean>(!hasRestoredLocalPost);
  const [isLoadingDefaultPost, setIsLoadingDefaultPost] = useState<boolean>(false);
  // Default landing page: Dual-Pane Input Studio
  const [activeTab, setActiveTab] = useState<'editor' | 'simulator'>(
    () => initialWorkingDraft.current?.activeTab || 'editor'
  );
  const [deviceMode, setDeviceMode] = useState<DeviceMode>('desktop');
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isPublishOpen, setIsPublishOpen] = useState(false);
  const [isGitHubSyncOpen, setIsGitHubSyncOpen] = useState(false);
  const [isSaveOpen, setIsSaveOpen] = useState(false);
  const [isPublicPublishOpen, setIsPublicPublishOpen] = useState(false);
  const [isSavedPostsOpen, setIsSavedPostsOpen] = useState(false);
  const [showUnsavedNewConfirm, setShowUnsavedNewConfirm] = useState(false);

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

  const enterStudio = useCallback(() => {
    const nextUrl = `${window.location.pathname}?view=studio`;
    if (window.location.search !== '?view=studio') {
      window.history.pushState({ page: 'studio' }, '', nextUrl);
    }
    setActivePage('studio');
    window.scrollTo({ top: 0 });
  }, []);

  const enterLanding = useCallback(() => {
    if (window.location.search || window.location.hash) {
      window.history.pushState({ page: 'landing' }, '', window.location.pathname);
    }
    setActivePage('landing');
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setPublicViewParams(getPublicViewParamsFromUrl());
      setActivePage(getInitialPageFromUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (publicViewParams) {
      document.title = 'Original Thinking | Public Post';
    } else if (activePage === 'studio') {
      document.title = 'Studio | Original Thinking';
    } else {
      document.title = 'Original Thinking | Keep the AI Polish. Show Your Human Thinking.';
    }
  }, [activePage, publicViewParams]);

  const tryLoadDefaultSavedPost = useCallback(async (token: string, userLogin: string) => {
    if (!canAutoLoadSavedPostRef.current) return;
    setIsLoadingDefaultPost(true);
    try {
      const latest = await loadLatestSavedPost(token, userLogin);
      if (latest && canAutoLoadSavedPostRef.current) {
        canAutoLoadSavedPostRef.current = false;
        setCurrentPost(latest);
        setSavedSnapshot(getPostEditorSnapshot(latest));
      }
    } finally {
      setIsLoadingDefaultPost(false);
    }
  }, []);

  // Continuously persist active post, saved snapshot, and active tab to localStorage
  useEffect(() => {
    saveWorkingDraft({
      post: currentPost,
      savedSnapshot,
      activeTab,
      updatedAt: new Date().toISOString(),
    });
  }, [currentPost, savedSnapshot, activeTab]);

  // Extra safeguard on tab hide / page unload
  useEffect(() => {
    const persistNow = () => {
      saveWorkingDraft({
        post: currentPost,
        savedSnapshot,
        activeTab,
        updatedAt: new Date().toISOString(),
      });
    };
    window.addEventListener('beforeunload', persistNow);
    return () => window.removeEventListener('beforeunload', persistNow);
  }, [currentPost, savedSnapshot, activeTab]);

  // Auto-restore GitHub session on mount if PAT is stored in localStorage
  useEffect(() => {
    const storedToken = localStorage.getItem('ot_gh_token');
    if (storedToken) {
      validateGitHubToken(storedToken)
        .then((user) => {
          handleGitHubConnected(user);
          tryLoadDefaultSavedPost(storedToken, user.login);
        })
        .catch(() => {
          // Token expired or invalid; user can re-enter in GitHub Sync modal
        });
    }
  }, [handleGitHubConnected, tryLoadDefaultSavedPost]);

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
    if (
      updated.title !== undefined ||
      updated.polishedContent !== undefined ||
      updated.rawContent !== undefined ||
      updated.rawNoteContext !== undefined
    ) {
      canAutoLoadSavedPostRef.current = false;
    }

    setCurrentPost((prev) => {
      const next: PostData = { ...prev, ...updated };

      // Auto-capture timestamp when user first starts writing Original Human Thinking
      if (
        updated.rawContent !== undefined &&
        updated.rawNoteDate === undefined &&
        prev.rawContent.trim() === '' &&
        updated.rawContent.trim() !== '' &&
        (!prev.rawNoteDate.trim() || prev.rawNoteDate === 'Just now')
      ) {
        next.rawNoteDate = formatOriginTimestamp(new Date());
      }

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

      if (updated.savedAt !== undefined) {
        setSavedSnapshot(getPostEditorSnapshot(next));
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
    canAutoLoadSavedPostRef.current = false;
    const nextPost = applySavedProfileToPost({
      ...preset,
      publishedRepo: undefined,
      publicShareUrl: undefined,
      createdAt: new Date().toISOString(),
    });
    setCurrentPost(nextPost);
    setSavedSnapshot(getPostEditorSnapshot(nextPost));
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

  const hasEditorContent = Boolean(
    currentPost.title.trim() ||
    currentPost.polishedContent.trim() ||
    currentPost.rawContent.trim()
  );
  const hasUnsavedChanges = getPostEditorSnapshot(currentPost) !== savedSnapshot;
  const isAlreadyPublic = Boolean(currentPost.publicShareUrl || currentPost.publishedRepo);

  const executeNewDraft = () => {
    canAutoLoadSavedPostRef.current = false;
    const blankPost = applySavedProfileToPost({
      ...createBlankPost(),
      authorName: currentPost.authorName,
      authorHandle: currentPost.authorHandle,
      authorTitle: currentPost.authorTitle,
      authorAvatar: currentPost.authorAvatar,
    });
    setCurrentPost(blankPost);
    setSavedSnapshot(getPostEditorSnapshot(blankPost));
    setShowUnsavedNewConfirm(false);
    setActiveTab('editor');
  };

  const handleClickNewDraft = () => {
    if (hasEditorContent && hasUnsavedChanges) {
      setShowUnsavedNewConfirm(true);
    } else {
      executeNewDraft();
    }
  };

  const handleExitPublicReader = (loadedPost?: PostData) => {
    window.history.replaceState({}, '', `${window.location.pathname}?view=studio`);
    setPublicViewParams(null);
    setActivePage('studio');
    if (loadedPost) {
      canAutoLoadSavedPostRef.current = false;
      setCurrentPost(loadedPost);
      setSavedSnapshot(getPostEditorSnapshot(loadedPost));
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
    <>
      {activePage === 'landing' ? (
        <LandingPage
          githubUser={githubUser}
          onLoginWithGitHub={() => setIsGitHubSyncOpen(true)}
          onEnterStudio={enterStudio}
        />
      ) : (
        <div className="min-h-screen bg-[#FCFBF8] text-stone-900 flex flex-col font-sans">
          
          {/* Top Navigation */}
          <Navbar
            currentPost={currentPost}
            onSelectPreset={handleSelectPreset}
            onOpenGitHubSync={() => setIsGitHubSyncOpen(true)}
            onOpenSavedPosts={() => setIsSavedPostsOpen(true)}
            onBackToLanding={enterLanding}
            githubUser={githubUser}
          />

      {/* Main Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-5 sm:space-y-6">
        
        {/* Workspace Mode Navigation Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-3.5 border-b border-stone-200">
          
          <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 p-1 bg-[#F4F1EA] border border-stone-200 rounded-xl w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setActiveTab('editor')}
              className={`flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition whitespace-nowrap ${
                activeTab === 'editor'
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">Studio</span>
              <span className="hidden sm:inline">Dual-Pane Input Studio</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('simulator')}
              className={`flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition whitespace-nowrap ${
                activeTab === 'simulator'
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Eye className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">Simulator</span>
              <span className="hidden sm:inline">Live Post Simulator & Toggle</span>
            </button>
          </div>

          {/* 5 Ordered Actions: 1. New, 2. Save, 3. Make Public, 4. Manual Post, 5. 1-Click Post */}
          <div className="flex items-center justify-between sm:justify-end gap-1 min-[390px]:gap-1.5 sm:gap-2 w-full sm:w-auto flex-nowrap text-xs">
            {/* 1. New */}
            <div className="relative group shrink-0">
              <button
                type="button"
                onClick={handleClickNewDraft}
                className="min-h-[34px] sm:min-h-[38px] px-2 min-[390px]:px-2.5 sm:px-3.5 rounded-lg sm:rounded-xl bg-white border border-stone-200 text-[9.5px] min-[390px]:text-[10.5px] sm:text-xs font-semibold text-stone-800 hover:bg-[#F4F1EA] hover:border-stone-300 inline-flex items-center justify-center gap-1 sm:gap-1.5 transition whitespace-nowrap shadow-sm"
                title="Create a new blank post"
              >
                <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                <span>New</span>
              </button>
              <div className="hidden sm:block pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute right-0 top-full mt-1.5 px-2.5 py-1.5 rounded-lg bg-stone-900 text-[11px] text-stone-100 whitespace-nowrap shadow-xl z-40">
                Create a new blank post
              </div>
            </div>

            {/* 2. Save (Save icon, greyed out when no changes) */}
            <div className="relative group shrink-0">
              <button
                type="button"
                disabled={!hasUnsavedChanges}
                onClick={() => setIsSaveOpen(true)}
                aria-label="Save draft to Private GitHub Repo"
                title={
                  hasUnsavedChanges
                    ? 'Save or update draft in your Private GitHub Repo'
                    : 'No unsaved changes in editor'
                }
                className={`min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] px-2 sm:px-2.5 rounded-lg sm:rounded-xl border inline-flex items-center justify-center transition ${
                  hasUnsavedChanges
                    ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100 shadow-sm'
                    : 'bg-[#F4F1EA] border-stone-200 text-stone-400 cursor-not-allowed'
                }`}
              >
                <Save className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
              </button>
              <div className="hidden sm:block pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute right-0 top-full mt-1.5 px-2.5 py-1.5 rounded-lg bg-stone-900 text-[11px] text-stone-100 whitespace-nowrap shadow-xl z-40">
                {hasUnsavedChanges
                  ? 'Save: Commit draft to your Private GitHub Repo'
                  : 'Save: No unsaved changes in editor'}
              </div>
            </div>

            {/* 3. Make Public (unclickable if already made public) */}
            <div className="relative group flex-1 sm:flex-initial min-w-0">
              <button
                type="button"
                disabled={isAlreadyPublic}
                onClick={() => setIsPublicPublishOpen(true)}
                title={
                  isAlreadyPublic
                    ? `Already made public (${currentPost.publishedRepo || 'Public Repo'})`
                    : 'Publish to Public GitHub Repo & create a zero-login shareable link'
                }
                className={`w-full sm:w-auto min-h-[34px] sm:min-h-[38px] px-1.5 min-[390px]:px-2.5 sm:px-3.5 rounded-lg sm:rounded-xl border text-[9.5px] min-[390px]:text-[10.5px] sm:text-xs tracking-tight sm:tracking-normal font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 transition whitespace-nowrap ${
                  isAlreadyPublic
                    ? 'bg-[#F4F1EA] border-stone-200 text-stone-400 cursor-not-allowed'
                    : 'bg-teal-50 border-teal-300 text-teal-900 hover:bg-teal-100/80 shadow-sm'
                }`}
              >
                <Globe className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 ${isAlreadyPublic ? 'text-stone-400' : 'text-teal-700'}`} aria-hidden="true" />
                <span className="truncate">{isAlreadyPublic ? 'Made Public' : 'Make Public'}</span>
              </button>
              <div className="hidden sm:block pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute right-0 top-full mt-1.5 px-2.5 py-1.5 rounded-lg bg-stone-900 text-[11px] text-stone-100 whitespace-nowrap shadow-xl z-40">
                {isAlreadyPublic
                  ? 'Already published to your Public GitHub Repo'
                  : 'Make Public: Move to Public Repo & create shareable link'}
              </div>
            </div>

            {/* 4. Manual Post (Export & copy hub, equally prominent with 1-Click Post) */}
            <div className="relative group flex-1 sm:flex-initial min-w-0">
              <button
                type="button"
                onClick={() => setIsExportOpen(true)}
                aria-label="Manual Post: Export carousels, copy text, or get embed link"
                title="Manual Post: Export PDF/PNG carousels, copy formatted LinkedIn/X text, or copy embed code"
                className="w-full sm:w-auto min-h-[34px] sm:min-h-[38px] px-1.5 min-[390px]:px-2.5 sm:px-4 rounded-lg sm:rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-[9.5px] min-[390px]:text-[10.5px] sm:text-xs tracking-tight sm:tracking-normal inline-flex items-center justify-center gap-1 sm:gap-1.5 shadow-sm transition whitespace-nowrap"
              >
                <Share className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Manual Post</span>
              </button>
              <div className="hidden sm:block pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute right-0 top-full mt-1.5 px-2.5 py-1.5 rounded-lg bg-stone-900 text-[11px] text-stone-100 whitespace-nowrap shadow-xl z-40">
                Manual Post: Download carousels, copy social copy, or grab embed snippets
              </div>
            </div>

            {/* 5. 1-Click Post */}
            <div className="relative group flex-1 sm:flex-initial min-w-0">
              <button
                type="button"
                onClick={() => setIsPublishOpen(true)}
                title="1-Click Post: Publish directly to connected LinkedIn & X accounts"
                className="w-full sm:w-auto min-h-[34px] sm:min-h-[38px] px-1.5 min-[390px]:px-2.5 sm:px-4 rounded-lg sm:rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-[9.5px] min-[390px]:text-[10.5px] sm:text-xs tracking-tight sm:tracking-normal inline-flex items-center justify-center gap-1 sm:gap-1.5 shadow-sm shadow-teal-900/15 transition whitespace-nowrap"
              >
                <Send className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">1-Click Post</span>
              </button>
              <div className="hidden sm:block pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute right-0 top-full mt-1.5 px-2.5 py-1.5 rounded-lg bg-stone-900 text-[11px] text-stone-100 whitespace-nowrap shadow-xl z-40">
                1-Click Post: Publish directly to LinkedIn &amp; X
              </div>
            </div>
          </div>

        </div>

        {/* Dynamic View Tab Rendering */}
        {isLoadingDefaultPost && (
          <div className="px-4 py-2.5 rounded-xl bg-teal-50 border border-teal-200 text-xs font-medium text-teal-900 inline-flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-700" aria-hidden="true" />
            <span>Loading your latest saved post from GitHub...</span>
          </div>
        )}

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
      <footer className="border-t border-stone-200 bg-[#FCFBF8] py-4 px-4 text-center text-xs text-stone-500">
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
            canAutoLoadSavedPostRef.current = false;
            setCurrentPost(post);
            setSavedSnapshot(getPostEditorSnapshot(post));
            setActiveTab('editor');
          }}
        />
      )}

      {/* Unsaved Changes Warning Modal when clicking New */}
      {showUnsavedNewConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-sm animate-fadeIn"
          role="dialog"
          aria-modal="true"
          aria-labelledby="unsaved-changes-title"
        >
          <div className="w-full max-w-md bg-white border border-stone-200 rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-5 space-y-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 shrink-0">
                  <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 id="unsaved-changes-title" className="text-sm sm:text-base font-bold text-stone-900">Unsaved Changes</h3>
                  <p className="text-xs text-stone-500">Your current editor content has not been saved.</p>
                </div>
              </div>
              <p className="text-xs text-stone-600 leading-relaxed">
                Are you sure you want to start a new blank post? Any unsaved edits in the current editor will be lost.
              </p>
            </div>
            <div className="px-5 py-3.5 bg-[#F4F1EA] border-t border-stone-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowUnsavedNewConfirm(false)}
                className="min-h-[36px] px-3.5 rounded-xl bg-white hover:bg-stone-100 border border-stone-300 text-xs font-semibold text-stone-700 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeNewDraft}
                className="min-h-[36px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold transition"
              >
                Discard &amp; Start New
              </button>
            </div>
          </div>
        </div>
      )}

        </div>
      )}

      {/* GitHub Account & Target Repo Modal (available from both Landing & Studio) */}
      <GitHubSyncModal
        isOpen={isGitHubSyncOpen}
        onClose={() => setIsGitHubSyncOpen(false)}
        githubUser={githubUser}
        onUserConnected={handleGitHubConnected}
        onUserDisconnected={handleGitHubDisconnected}
        onReposConfigured={(user) => {
          const tok = localStorage.getItem('ot_gh_token');
          if (tok) {
            tryLoadDefaultSavedPost(tok, user.login);
          }
        }}
        onContinueToStudio={
          activePage === 'landing'
            ? () => {
                setIsGitHubSyncOpen(false);
                enterStudio();
              }
            : undefined
        }
      />
    </>
  );
};
