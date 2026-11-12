export interface PostData {
  id: string;
  title: string;
  polishedContent: string;
  rawContent: string;
  authorName: string;
  authorHandle: string;
  authorTitle: string;
  authorAvatar: string;
  rawNoteDate: string;
  rawNoteContext: string;
  tags: string[];
}

export type Platform = 'linkedin' | 'x' | 'embed';

export type ToggleState = 'polished' | 'raw';

export type ViewMode = 'simulator' | 'split' | 'diff' | 'export';

export type DeviceMode = 'desktop' | 'mobile';

export interface DiffMetric {
  humanWordCount: number;
  polishedWordCount: number;
  authenticityScore: number; // 0 - 100
  aiFluffFiltered: string[];
  preservedCoreTruths: string[];
}

export interface ConnectedAccount {
  connected: boolean;
  name?: string;
  handle?: string;
  avatar?: string;
  headline?: string;
  connectedAt?: string;
}

export interface AuthStatus {
  linkedin: ConnectedAccount;
  x: ConnectedAccount;
  config: {
    hasRealLinkedInCreds: boolean;
    hasRealXCreds: boolean;
    mode: string;
  };
}

export interface PublishResult {
  platform: 'linkedin' | 'x';
  success: boolean;
  postUrl?: string;
  message?: string;
  publishedAt?: string;
}

