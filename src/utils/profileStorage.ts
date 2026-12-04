export interface SavedAuthorProfile {
  authorName: string;
  authorHandle: string;
  authorTitle: string;
  authorAvatar: string;
  hasCustomIdentity?: boolean;
}

const PROFILE_STORAGE_KEY = 'ot_author_profile';

export function loadAuthorProfile(): SavedAuthorProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedAuthorProfile>;
    if (
      typeof parsed.authorName === 'string' ||
      typeof parsed.authorHandle === 'string' ||
      typeof parsed.authorTitle === 'string' ||
      typeof parsed.authorAvatar === 'string'
    ) {
      return {
        authorName: parsed.authorName ?? '',
        authorHandle: parsed.authorHandle ?? '',
        authorTitle: parsed.authorTitle ?? '',
        authorAvatar: parsed.authorAvatar ?? '',
        hasCustomIdentity: Boolean(parsed.hasCustomIdentity),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveAuthorProfile(update: Partial<SavedAuthorProfile>): SavedAuthorProfile {
  const existing = loadAuthorProfile();
  const merged: SavedAuthorProfile = {
    authorName: update.authorName ?? existing?.authorName ?? '',
    authorHandle: update.authorHandle ?? existing?.authorHandle ?? '',
    authorTitle: update.authorTitle ?? existing?.authorTitle ?? '',
    authorAvatar: update.authorAvatar ?? existing?.authorAvatar ?? '',
    hasCustomIdentity: update.hasCustomIdentity ?? existing?.hasCustomIdentity ?? false,
  };
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(merged));
  } catch (err) {
    console.warn('Could not persist author profile to localStorage:', err);
  }
  return merged;
}
