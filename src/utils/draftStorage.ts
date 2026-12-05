import { PostData } from '../types';
import {
  getStoredDraftsRepo,
  getStoredPublicRepo,
  normalizeShareablePostUrl,
} from '../services/githubStorage';

export interface StoredWorkingDraft {
  post: PostData;
  savedSnapshot: string;
  activeTab: 'editor' | 'simulator';
  updatedAt: string;
}

const WORKING_DRAFT_STORAGE_KEY = 'ot_studio_working_draft_v1';

export function loadWorkingDraft(): StoredWorkingDraft | null {
  try {
    const raw = localStorage.getItem(WORKING_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredWorkingDraft>;
    if (!parsed || !parsed.post || typeof parsed.post !== 'object') {
      return null;
    }

    const p = parsed.post as Partial<PostData>;
    const draftsRepo = getStoredDraftsRepo();
    const publicRepo = getStoredPublicRepo();
    const rawPublishedRepo = typeof p.publishedRepo === 'string' ? p.publishedRepo : undefined;
    const isStaleDraftsPublicMeta = Boolean(
      draftsRepo && publicRepo && draftsRepo !== publicRepo && rawPublishedRepo === draftsRepo
    );
    const rawPublicShareUrl =
      !isStaleDraftsPublicMeta && typeof p.publicShareUrl === 'string' ? p.publicShareUrl : undefined;

    const normalizedPost: PostData = {
      id: typeof p.id === 'string' && p.id ? p.id : `draft-${Date.now()}`,
      title: typeof p.title === 'string' ? p.title : '',
      polishedContent: typeof p.polishedContent === 'string' ? p.polishedContent : '',
      rawContent: typeof p.rawContent === 'string' ? p.rawContent : '',
      authorName: typeof p.authorName === 'string' ? p.authorName : 'Your Name',
      authorHandle: typeof p.authorHandle === 'string' ? p.authorHandle : '@yourhandle',
      authorTitle: typeof p.authorTitle === 'string' ? p.authorTitle : 'Writer & Creator',
      authorAvatar: typeof p.authorAvatar === 'string' ? p.authorAvatar : '',
      rawNoteDate: typeof p.rawNoteDate === 'string' && p.rawNoteDate !== 'Just now' ? p.rawNoteDate : '',
      rawNoteContext: typeof p.rawNoteContext === 'string' ? p.rawNoteContext : '',
      tags: Array.isArray(p.tags) ? p.tags.filter((t): t is string => typeof t === 'string') : ['#OriginalThinking', '#Authenticity'],
      createdAt: typeof p.createdAt === 'string' ? p.createdAt : new Date().toISOString(),
      savedAt: typeof p.savedAt === 'string' ? p.savedAt : undefined,
      publishedRepo: isStaleDraftsPublicMeta ? undefined : rawPublishedRepo,
      publicShareUrl: rawPublicShareUrl ? normalizeShareablePostUrl(rawPublicShareUrl) : undefined,
      artifactsGenerated: Array.isArray(p.artifactsGenerated) ? p.artifactsGenerated : [],
      socialPosts: Array.isArray(p.socialPosts) ? p.socialPosts : [],
    };

    return {
      post: normalizedPost,
      savedSnapshot: typeof parsed.savedSnapshot === 'string' ? parsed.savedSnapshot : '',
      activeTab: parsed.activeTab === 'simulator' ? 'simulator' : 'editor',
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveWorkingDraft(draft: StoredWorkingDraft): void {
  try {
    localStorage.setItem(WORKING_DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch (err) {
    console.warn('Could not persist working draft to localStorage:', err);
  }
}

export function clearWorkingDraft(): void {
  try {
    localStorage.removeItem(WORKING_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage clear errors
  }
}
