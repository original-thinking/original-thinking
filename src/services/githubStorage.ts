import { PostData, ArtifactRecord, SocialPublishRecord, GitCommitRecord } from '../types';

export interface GitHubUser {
  login: string;
  name: string;
  avatar_url: string;
  html_url: string;
  bio?: string;
}

export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  html_url: string;
  default_branch: string;
  owner: {
    login: string;
  };
  permissions?: {
    admin: boolean;
    push: boolean;
    pull: boolean;
  };
}

export interface GitHubSavedFile {
  id: string;
  name: string;
  path: string;
  sha: string;
  size: number;
  html_url: string;
}

const GITHUB_API = 'https://api.github.com';

function getHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };
}

function toBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64Utf8(b64: string): string {
  const binary = atob(b64.replace(/\n/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Converts a post title into a safe GitHub filename slug
 */
export function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Returns the default filename slug for a post (preferring custom title if provided)
 */
export function getDefaultPostSlug(post: PostData): string {
  const trimmedTitle = post.title?.trim();
  if (trimmedTitle && trimmedTitle !== 'Untitled Draft') {
    const slug = slugifyTitle(trimmedTitle);
    if (slug) return slug;
  }
  return slugifyTitle(post.id) || `post-${Date.now()}`;
}

/**
 * Validate token and fetch user profile
 */
export async function validateGitHubToken(token: string): Promise<GitHubUser> {
  const res = await fetch(`${GITHUB_API}/user`, {
    headers: getHeaders(token),
  });

  if (!res.ok) {
    if (res.status === 401) {
      throw new Error('Invalid or expired GitHub Personal Access Token.');
    }
    throw new Error(`GitHub API error (${res.status}): ${res.statusText}`);
  }

  const data = await res.json();
  return {
    login: data.login,
    name: data.name || data.login,
    avatar_url: data.avatar_url,
    html_url: data.html_url,
    bio: data.bio || '',
  };
}

/**
 * List repositories the user has push access to (including private and org repos accessible by the token)
 */
export async function listUserRepos(token: string): Promise<GitHubRepo[]> {
  const res = await fetch(`${GITHUB_API}/user/repos?per_page=100&sort=updated&type=all`, {
    headers: getHeaders(token),
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch repositories (${res.status}): ${res.statusText}`);
  }

  const repos = (await res.json()) as GitHubRepo[];
  return repos.filter((r) => r.permissions?.push !== false);
}

/**
 * Fetch a specific repository by owner/repo (useful if a fine-grained PAT is scoped to an org or repo not in first page)
 */
export async function getRepoInfo(token: string, owner: string, repo: string): Promise<GitHubRepo> {
  const res = await fetch(`${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, {
    headers: getHeaders(token),
  });

  if (!res.ok) {
    if (res.status === 404) {
      throw new Error(
        `Repository "${owner}/${repo}" was not found or your PAT does not have access to it.`
      );
    }
    throw new Error(`Failed to inspect repository (${res.status}): ${res.statusText}`);
  }

  return res.json();
}

/**
 * Resolves the repository's default branch and checks whether the repository is currently empty (0 commits).
 * Passing `branch` to PUT /contents on an empty GitHub repo returns 404 because the branch ref does not exist yet.
 */
export async function getRepoBranchStatus(
  token: string,
  owner: string,
  repo: string,
  preferredBranch?: string
): Promise<{ branch: string; isEmpty: boolean }> {
  let branch = preferredBranch || 'main';

  const repoRes = await fetch(`${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, {
    headers: getHeaders(token),
  });

  if (!repoRes.ok) {
    if (repoRes.status === 404) {
      throw new Error(
        `Repository "${owner}/${repo}" returned 404. Verify the repository exists and your PAT has access to it.`
      );
    }
    throw new Error(`Unable to read repository "${owner}/${repo}" (${repoRes.status}).`);
  }

  const repoData = (await repoRes.json()) as GitHubRepo;
  if (repoData.default_branch) {
    branch = repoData.default_branch;
  }

  // Check if the default branch ref exists yet (404 / 409 means the repo is empty with 0 commits)
  const refRes = await fetch(
    `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/ref/heads/${encodeURIComponent(branch)}`,
    { headers: getHeaders(token) }
  );

  const isEmpty = refRes.status === 404 || refRes.status === 409;
  return { branch, isEmpty };
}

/**
 * Create a new repository for the user to store posts
 */
export async function createPostsRepository(
  token: string,
  repoName = 'original-thinking-posts',
  isPrivate = true
): Promise<GitHubRepo> {
  const res = await fetch(`${GITHUB_API}/user/repos`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify({
      name: repoName,
      description: 'Dual-layer social media posts (AI-Polished & Raw Human Thinking) created with Original Thinking',
      private: isPrivate,
      auto_init: true, // creates README.md and initial commit on default branch
    }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to create repository');
  }

  return res.json();
}

export const DRAFTS_REPO_STORAGE_KEY = 'ot_gh_drafts_repo';
export const PUBLIC_REPO_STORAGE_KEY = 'ot_gh_public_repo';
export const LEGACY_REPO_STORAGE_KEY = 'ot_gh_repo';

export function getStoredDraftsRepo(): string {
  return (
    localStorage.getItem(DRAFTS_REPO_STORAGE_KEY) ||
    localStorage.getItem(LEGACY_REPO_STORAGE_KEY) ||
    ''
  );
}

export function setStoredDraftsRepo(fullName: string): void {
  if (fullName) {
    localStorage.setItem(DRAFTS_REPO_STORAGE_KEY, fullName);
    localStorage.setItem(LEGACY_REPO_STORAGE_KEY, fullName);
  } else {
    localStorage.removeItem(DRAFTS_REPO_STORAGE_KEY);
    localStorage.removeItem(LEGACY_REPO_STORAGE_KEY);
  }
}

export function getStoredPublicRepo(): string {
  return localStorage.getItem(PUBLIC_REPO_STORAGE_KEY) || '';
}

export function setStoredPublicRepo(fullName: string): void {
  if (fullName) {
    localStorage.setItem(PUBLIC_REPO_STORAGE_KEY, fullName);
  } else {
    localStorage.removeItem(PUBLIC_REPO_STORAGE_KEY);
  }
}

export function parseOwnerAndRepo(
  fullName: string,
  fallbackOwner?: string
): { owner: string; repo: string } | null {
  if (!fullName) return null;
  if (fullName.includes('/')) {
    const [owner, repo] = fullName.split('/');
    if (owner && repo) return { owner, repo };
  }
  if (fallbackOwner) {
    return { owner: fallbackOwner, repo: fullName };
  }
  return null;
}

/**
 * Strips legacy `/original-thinking` GitHub Pages project subpath and trailing `/index.html`
 * from shareable post URLs now that the site is hosted at the organization root.
 */
export function normalizeShareablePostUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.hostname === 'original-thinking.github.io' &&
      (parsed.pathname === '/original-thinking' ||
        parsed.pathname.startsWith('/original-thinking/'))
    ) {
      parsed.pathname =
        parsed.pathname.replace(/^\/original-thinking(?=\/|$)/, '') || '/';
    }
    if (parsed.pathname.endsWith('/index.html')) {
      parsed.pathname = parsed.pathname.slice(0, -'index.html'.length) || '/';
    }
    return parsed.toString();
  } catch {
    return trimmed;
  }
}

export function buildShareablePostUrl(
  owner: string,
  repo: string,
  slug: string,
  branch?: string
): string {
  let pathname = window.location.pathname || '/';
  if (pathname.endsWith('/index.html')) {
    pathname = pathname.slice(0, -'index.html'.length) || '/';
  }
  if (
    window.location.hostname === 'original-thinking.github.io' &&
    (pathname === '/original-thinking' || pathname.startsWith('/original-thinking/'))
  ) {
    pathname = pathname.replace(/^\/original-thinking(?=\/|$)/, '') || '/';
  }
  const base = `${window.location.origin}${pathname}`;
  const params = new URLSearchParams({
    u: owner,
    repo,
    post: slug,
  });
  if (branch) {
    params.set('b', branch);
  }
  return `${base}?${params.toString()}`;
}

/**
 * Serializes a PostData object into clean Markdown with frontmatter
 */
export function serializePostToMarkdown(post: PostData): string {
  const safeTags = (post.tags || []).map((t) => `  - "${t.replace(/"/g, '\\"')}"`).join('\n');
  const displayTitle = post.title?.trim() || post.id;
  const now = new Date().toISOString();
  const createdAt = post.createdAt || now;
  const artifactsJson = JSON.stringify(post.artifactsGenerated || []);
  const socialPostsJson = JSON.stringify(post.socialPosts || []);

  return `---
id: "${post.id}"
title: "${displayTitle.replace(/"/g, '\\"')}"
authorName: "${post.authorName.replace(/"/g, '\\"')}"
authorHandle: "${post.authorHandle.replace(/"/g, '\\"')}"
authorTitle: "${post.authorTitle.replace(/"/g, '\\"')}"
authorAvatar: "${post.authorAvatar.replace(/"/g, '\\"')}"
rawNoteDate: "${post.rawNoteDate.replace(/"/g, '\\"')}"
rawNoteContext: "${post.rawNoteContext.replace(/"/g, '\\"')}"
createdAt: "${createdAt}"
savedAt: "${now}"
${post.publishedRepo ? `publishedRepo: "${post.publishedRepo.replace(/"/g, '\\"')}"` : ''}
${post.publicShareUrl ? `publicShareUrl: "${post.publicShareUrl.replace(/"/g, '\\"')}"` : ''}
artifactsGenerated: ${artifactsJson}
socialPosts: ${socialPostsJson}
tags:
${safeTags}
---

# ✨ Version 1: AI Polished Post

${post.polishedContent.trim()}

---

# 🧠 Version 2: Original Human Thinking
**Origin Date:** ${post.rawNoteDate}  
**Origin Context:** ${post.rawNoteContext}  

${post.rawContent.trim()}
`;
}

/**
 * Parses Markdown back into a PostData object
 */
export function parseMarkdownToPost(markdown: string, fallbackId = 'loaded-post'): PostData {
  try {
    const frontmatterMatch = markdown.match(/^---\n([\s\S]*?)\n---/);
    if (!frontmatterMatch) {
      throw new Error('No frontmatter found');
    }

    const frontmatter = frontmatterMatch[1];
    const getValue = (key: string) => {
      const match = frontmatter.match(new RegExp(`^${key}:\\s*"(.*?)"`, 'm'));
      return match ? match[1] : '';
    };
    const getJsonArray = <T,>(key: string): T[] => {
      const match = frontmatter.match(new RegExp(`^${key}:\\s*(\\[.*\\])`, 'm'));
      if (!match) return [];
      try {
        const parsed = JSON.parse(match[1]);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    };

    const id = getValue('id') || fallbackId;
    const title = getValue('title') || 'Untitled Post';
    const authorName = getValue('authorName') || 'Anonymous';
    const authorHandle = getValue('authorHandle') || '@anonymous';
    const authorTitle = getValue('authorTitle') || '';
    const authorAvatar = getValue('authorAvatar') || '';
    const rawNoteDate = getValue('rawNoteDate') || '';
    const rawNoteContext = getValue('rawNoteContext') || '';
    const createdAt = getValue('createdAt') || getValue('savedAt') || undefined;
    const savedAt = getValue('savedAt') || undefined;
    const publishedRepo = getValue('publishedRepo') || undefined;
    const rawPublicShareUrl = getValue('publicShareUrl') || undefined;
    const publicShareUrl = rawPublicShareUrl
      ? normalizeShareablePostUrl(rawPublicShareUrl)
      : undefined;

    const artifactsGenerated = getJsonArray<ArtifactRecord>('artifactsGenerated');
    const socialPosts = getJsonArray<SocialPublishRecord>('socialPosts');

    // Extract tags
    const tagsMatch = frontmatter.match(/tags:\n([\s\S]*?)(?=\w+:|$)/);
    const tags: string[] = [];
    if (tagsMatch) {
      const tagLines = tagsMatch[1].match(/-\s*"(.*?)"/g);
      if (tagLines) {
        tagLines.forEach((t) => {
          const clean = t.replace(/-\s*"/, '').replace(/"$/, '');
          tags.push(clean);
        });
      }
    }

    // Body content
    const bodyContent = markdown.slice(frontmatterMatch[0].length);
    const splitIndex = bodyContent.indexOf('# 🧠 Version 2: Original Human Thinking');

    let polishedContent = '';
    let rawContent = '';

    if (splitIndex !== -1) {
      polishedContent = bodyContent
        .slice(0, splitIndex)
        .replace('# ✨ Version 1: AI Polished Post', '')
        .replace(/---/g, '')
        .trim();

      const rawSection = bodyContent.slice(splitIndex);
      rawContent = rawSection
        .replace('# 🧠 Version 2: Original Human Thinking', '')
        .replace(/\*\*Origin Date:\*\*.*?\n/, '')
        .replace(/\*\*Origin Context:\*\*.*?\n/, '')
        .trim();
    } else {
      polishedContent = bodyContent.trim();
    }

    return {
      id,
      title,
      authorName,
      authorHandle,
      authorTitle,
      authorAvatar,
      rawNoteDate,
      rawNoteContext,
      createdAt,
      savedAt,
      publishedRepo,
      publicShareUrl,
      artifactsGenerated,
      socialPosts,
      tags: tags.length ? tags : ['#OriginalThinking'],
      polishedContent,
      rawContent,
    };
  } catch (e) {
    console.error('Error parsing markdown post:', e);
    return {
      id: fallbackId,
      title: 'Parsed Draft',
      polishedContent: markdown,
      rawContent: '',
      authorName: 'User',
      authorHandle: '@user',
      authorTitle: '',
      authorAvatar: '',
      rawNoteDate: 'Imported',
      rawNoteContext: 'Imported from GitHub',
      tags: [],
    };
  }
}

/**
 * Save / commit a post directly to the user's GitHub repository.
 * Handles empty repositories, custom default branches, org-owned repos, and custom slugs.
 */
export async function savePostToGitHubRepo(
  token: string,
  owner: string,
  repo: string,
  post: PostData,
  preferredBranch?: string,
  customSlug?: string,
  options?: { commitMessage?: string; mode?: 'create' | 'update' }
): Promise<{ sha: string; html_url: string; path: string; slug: string }> {
  const slug = slugifyTitle(customSlug || '') || getDefaultPostSlug(post);
  const filePath = `posts/${slug}.md`;
  const encodedFilePath = `posts/${encodeURIComponent(slug)}.md`;

  const postToSave: PostData = {
    ...post,
    id: slug,
    title: post.title?.trim() || slug,
  };

  const markdown = serializePostToMarkdown(postToSave);
  const encodedContent = toBase64Utf8(markdown);

  // Resolve real default branch & whether the repo is currently empty
  const { branch, isEmpty } = await getRepoBranchStatus(token, owner, repo, preferredBranch);

  // 1. Check if file already exists (only when repo has commits)
  let existingSha: string | undefined;
  if (!isEmpty) {
    try {
      const checkRes = await fetch(
        `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedFilePath}?ref=${encodeURIComponent(branch)}`,
        { headers: getHeaders(token) }
      );
      if (checkRes.ok) {
        const checkData = await checkRes.json();
        existingSha = checkData.sha;
      }
    } catch {
      // File doesn't exist yet, proceed with create
    }
  }

  if (options?.mode === 'create' && existingSha) {
    throw new Error(
      `A post already exists at "${filePath}". Please choose a different filename or switch to "Update Existing Post".`
    );
  }

  // 2. Build commit payload (omit `branch` if repo is empty so GitHub initializes default branch)
  const defaultMsg = existingSha
    ? `Update post: ${postToSave.title} (Dual-Layer)`
    : `Create post: ${postToSave.title} (Dual-Layer)`;

  const commitPayload: Record<string, string> = {
    message: options?.commitMessage?.trim() || defaultMsg,
    content: encodedContent,
  };

  if (!isEmpty) {
    commitPayload.branch = branch;
  }
  if (existingSha) {
    commitPayload.sha = existingSha;
  }

  const commitRes = await fetch(
    `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedFilePath}`,
    {
      method: 'PUT',
      headers: getHeaders(token),
      body: JSON.stringify(commitPayload),
    }
  );

  if (!commitRes.ok) {
    const errorData = await commitRes.json().catch(() => ({}));
    if (commitRes.status === 404) {
      throw new Error(
        `404 Not Found when saving to "${owner}/${repo}". Please verify your Fine-Grained PAT has "Contents: Read and write" permission enabled for this repository (a Read-only token returns 404 on write).`
      );
    }
    throw new Error(errorData.message || `Failed to commit file to GitHub (${commitRes.status})`);
  }

  const commitData = await commitRes.json();
  return {
    sha: commitData.content.sha,
    html_url: commitData.content.html_url,
    path: filePath,
    slug,
  };
}

/**
 * List all saved posts in the repo's posts/ folder
 */
export async function listPostsFromGitHubRepo(
  token: string,
  owner: string,
  repo: string,
  preferredBranch?: string
): Promise<GitHubSavedFile[]> {
  const { branch, isEmpty } = await getRepoBranchStatus(token, owner, repo, preferredBranch);
  if (isEmpty) {
    return [];
  }

  const res = await fetch(
    `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/posts?ref=${encodeURIComponent(branch)}`,
    { headers: getHeaders(token) }
  );

  if (res.status === 404) {
    // posts directory doesn't exist yet
    return [];
  }

  if (!res.ok) {
    throw new Error(`Failed to list posts: ${res.statusText}`);
  }

  const files = await res.json();
  if (!Array.isArray(files)) return [];

  return files
    .filter((f) => f.name.endsWith('.md'))
    .map((f) => ({
      id: f.name.replace(/\.md$/, ''),
      name: f.name,
      path: f.path,
      sha: f.sha,
      size: f.size,
      html_url: f.html_url,
    }));
}

/**
 * Load a specific post file using a known branch (fast path for batch loading)
 */
export async function loadPostFromGitHubRepoWithBranch(
  token: string,
  owner: string,
  repo: string,
  filePath: string,
  branch: string
): Promise<PostData> {
  const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');

  const res = await fetch(
    `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`,
    { headers: getHeaders(token) }
  );

  if (!res.ok) {
    throw new Error(`Failed to load post file: ${res.statusText}`);
  }

  const fileData = await res.json();
  const decodedContent = fromBase64Utf8(fileData.content);
  const fallbackId = fileData.name.replace(/\.md$/, '');

  return parseMarkdownToPost(decodedContent, fallbackId);
}

/**
 * Load a specific post file and parse it into PostData
 */
export async function loadPostFromGitHubRepo(
  token: string,
  owner: string,
  repo: string,
  filePath: string,
  preferredBranch?: string
): Promise<PostData> {
  const { branch } = await getRepoBranchStatus(token, owner, repo, preferredBranch);
  return loadPostFromGitHubRepoWithBranch(token, owner, repo, filePath, branch);
}

/**
 * Fetch commit change history for a specific post file in the repository
 */
export async function listFileCommits(
  token: string,
  owner: string,
  repo: string,
  filePath: string,
  preferredBranch?: string
): Promise<GitCommitRecord[]> {
  try {
    const { branch, isEmpty } = await getRepoBranchStatus(token, owner, repo, preferredBranch);
    if (isEmpty) return [];

    const res = await fetch(
      `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?path=${encodeURIComponent(filePath)}&sha=${encodeURIComponent(branch)}&per_page=20`,
      { headers: getHeaders(token) }
    );

    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];

    return data.map((c: any) => ({
      sha: c.sha,
      message: c.commit?.message || 'Commit',
      authorName: c.commit?.author?.name || c.author?.login || 'Author',
      authorAvatar: c.author?.avatar_url,
      date: c.commit?.author?.date || '',
      html_url: c.html_url,
    }));
  } catch {
    return [];
  }
}

/**
 * Delete a post file from GitHub repo
 */
export async function deletePostFromGitHubRepo(
  token: string,
  owner: string,
  repo: string,
  filePath: string,
  sha: string,
  preferredBranch?: string
): Promise<void> {
  const { branch } = await getRepoBranchStatus(token, owner, repo, preferredBranch);
  const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');

  const res = await fetch(
    `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`,
    {
      method: 'DELETE',
      headers: getHeaders(token),
      body: JSON.stringify({
        message: `Delete post: ${filePath}`,
        sha,
        branch,
      }),
    }
  );

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to delete post file');
  }
}

/**
 * Unauthenticated public post fetcher for shareable links.
 * Uses raw.githubusercontent.com first (CDN-backed, no 60 req/hr API cap) and falls back to api.github.com.
 */
export async function fetchPublicPostFromGitHub(
  owner: string,
  repo: string,
  postSlug: string,
  preferredBranch?: string
): Promise<{
  post: PostData;
  branch: string;
  githubUrl: string;
}> {
  const cleanSlug = postSlug.replace(/\.md$/, '');
  const encodedOwner = encodeURIComponent(owner);
  const encodedRepo = encodeURIComponent(repo);
  const encodedSlug = encodeURIComponent(cleanSlug);

  const candidateBranches = preferredBranch
    ? [preferredBranch, 'main', 'master'].filter((b, i, arr) => arr.indexOf(b) === i)
    : ['main', 'master'];

  // 1. Try raw.githubusercontent.com first (CORS enabled, no rate limit)
  for (const branch of candidateBranches) {
    try {
      const rawUrl = `https://raw.githubusercontent.com/${encodedOwner}/${encodedRepo}/${encodeURIComponent(branch)}/posts/${encodedSlug}.md`;
      const res = await fetch(rawUrl);
      if (res.ok) {
        const markdown = await res.text();
        const post = parseMarkdownToPost(markdown, cleanSlug);
        return {
          post,
          branch,
          githubUrl: `https://github.com/${encodedOwner}/${encodedRepo}/blob/${encodeURIComponent(branch)}/posts/${encodedSlug}.md`,
        };
      }
    } catch {
      // Continue to next branch or API fallback
    }
  }

  // 2. Fallback to unauthenticated GitHub REST API (automatically resolves custom default branches)
  const apiRes = await fetch(
    `${GITHUB_API}/repos/${encodedOwner}/${encodedRepo}/contents/posts/${encodedSlug}.md`,
    {
      headers: {
        Accept: 'application/vnd.github+json',
      },
    }
  );

  if (apiRes.status === 404) {
    throw new Error(
      `Post "${cleanSlug}" could not be found in "${owner}/${repo}". Ensure the repository is public and the post has not been renamed or deleted.`
    );
  }

  if (apiRes.status === 403) {
    throw new Error(
      'GitHub public API rate limit reached for this network. Please retry in a few minutes.'
    );
  }

  if (!apiRes.ok) {
    throw new Error(`Failed to load public post (${apiRes.status}): ${apiRes.statusText}`);
  }

  const fileData = await apiRes.json();
  const decodedContent = fromBase64Utf8(fileData.content);
  const post = parseMarkdownToPost(decodedContent, cleanSlug);
  const fallbackBranch = preferredBranch || 'main';

  return {
    post,
    branch: fallbackBranch,
    githubUrl: fileData.html_url || `https://github.com/${encodedOwner}/${encodedRepo}/blob/${encodeURIComponent(fallbackBranch)}/posts/${encodedSlug}.md`,
  };
}

/**
 * Publishes a post to the user's Public Repository, generates a shareable URL,
 * and optionally deletes the source draft from the Private Repository (Move).
 */
export async function publishDraftToPublicRepo(params: {
  token: string;
  publicOwner: string;
  publicRepo: string;
  post: PostData;
  slug?: string;
  commitMessage?: string;
  privateOwner?: string;
  privateRepo?: string;
  sourcePrivateSlug?: string;
  removeFromPrivate?: boolean;
}): Promise<{
  slug: string;
  path: string;
  html_url: string;
  shareUrl: string;
  branch: string;
  removedFromPrivate: boolean;
}> {
  const {
    token,
    publicOwner,
    publicRepo,
    post,
    slug: requestedSlug,
    commitMessage,
    privateOwner,
    privateRepo,
    sourcePrivateSlug,
    removeFromPrivate,
  } = params;

  const targetSlug = slugifyTitle(requestedSlug || '') || getDefaultPostSlug(post);
  const { branch } = await getRepoBranchStatus(token, publicOwner, publicRepo);
  const shareUrl = buildShareablePostUrl(publicOwner, publicRepo, targetSlug, branch);
  const publicFullName = `${publicOwner}/${publicRepo}`;

  const postWithPublishMeta: PostData = {
    ...post,
    id: targetSlug,
    title: post.title?.trim() || targetSlug,
    publishedRepo: publicFullName,
    publicShareUrl: shareUrl,
  };

  // 1. Commit to Public Repository
  const result = await savePostToGitHubRepo(
    token,
    publicOwner,
    publicRepo,
    postWithPublishMeta,
    branch,
    targetSlug,
    {
      commitMessage:
        commitMessage?.trim() || `Publish post: ${postWithPublishMeta.title} (Public Share Link)`,
    }
  );

  // 2. If requested ("move") and source private repo is different from public repo, delete private draft
  let removedFromPrivate = false;
  const privateFullName = privateOwner && privateRepo ? `${privateOwner}/${privateRepo}` : '';
  const draftSlugToDelete = sourcePrivateSlug || post.id;

  if (
    removeFromPrivate &&
    privateOwner &&
    privateRepo &&
    privateFullName !== publicFullName &&
    draftSlugToDelete
  ) {
    try {
      const { branch: privBranch, isEmpty: privEmpty } = await getRepoBranchStatus(
        token,
        privateOwner,
        privateRepo
      );
      if (!privEmpty) {
        const draftPath = `posts/${draftSlugToDelete}.md`;
        const encodedDraftPath = `posts/${encodeURIComponent(draftSlugToDelete)}.md`;
        const checkRes = await fetch(
          `${GITHUB_API}/repos/${encodeURIComponent(privateOwner)}/${encodeURIComponent(privateRepo)}/contents/${encodedDraftPath}?ref=${encodeURIComponent(privBranch)}`,
          { headers: getHeaders(token) }
        );
        if (checkRes.ok) {
          const checkData = await checkRes.json();
          await deletePostFromGitHubRepo(
            token,
            privateOwner,
            privateRepo,
            draftPath,
            checkData.sha,
            privBranch
          );
          removedFromPrivate = true;
        }
      }
    } catch (err) {
      console.warn('Public publish succeeded, but failed to remove draft from private repo:', err);
    }
  }

  return {
    slug: result.slug,
    path: result.path,
    html_url: result.html_url,
    shareUrl,
    branch,
    removedFromPrivate,
  };
}

/**
 * Loads the most recently saved post from the user's configured Drafts repo
 * (falling back to Public repo if Drafts has no posts). Returns null if no saved posts exist.
 */
export async function loadLatestSavedPost(
  token: string,
  userLogin: string
): Promise<PostData | null> {
  const candidates: Array<{ fullName: string; isPublicRepo: boolean }> = [];
  const draftsRepo = getStoredDraftsRepo();
  const publicRepo = getStoredPublicRepo();

  if (draftsRepo) {
    candidates.push({ fullName: draftsRepo, isPublicRepo: false });
  }
  if (publicRepo && publicRepo !== draftsRepo) {
    candidates.push({ fullName: publicRepo, isPublicRepo: true });
  }

  for (const candidate of candidates) {
    const target = parseOwnerAndRepo(candidate.fullName, userLogin);
    if (!target) continue;

    try {
      const repoInfo = await getRepoInfo(token, target.owner, target.repo);
      const { branch, isEmpty } = await getRepoBranchStatus(
        token,
        target.owner,
        target.repo,
        repoInfo.default_branch
      );
      if (isEmpty) continue;

      const files = await listPostsFromGitHubRepo(token, target.owner, target.repo, branch);
      if (files.length === 0) continue;

      const batch = [...files].reverse().slice(0, 10);
      const settled = await Promise.allSettled(
        batch.map(async (file) => ({
          file,
          post: await loadPostFromGitHubRepoWithBranch(
            token,
            target.owner,
            target.repo,
            file.path,
            branch
          ),
        }))
      );

      const loaded = settled
        .filter(
          (res): res is PromiseFulfilledResult<{ file: GitHubSavedFile; post: PostData }> =>
            res.status === 'fulfilled'
        )
        .map((res) => res.value);

      if (loaded.length === 0) continue;

      loaded.sort((a, b) => {
        const ta = new Date(a.post.savedAt || a.post.createdAt || 0).getTime();
        const tb = new Date(b.post.savedAt || b.post.createdAt || 0).getTime();
        return tb - ta;
      });

      const newest = loaded[0];
      const hasSeparatePublicRepo = Boolean(publicRepo && draftsRepo && publicRepo !== draftsRepo);
      const staleDraftsRepoMeta =
        !candidate.isPublicRepo &&
        hasSeparatePublicRepo &&
        newest.post.publishedRepo === draftsRepo;

      const resolvedPublishedRepo = staleDraftsRepoMeta
        ? undefined
        : newest.post.publishedRepo ||
          (candidate.isPublicRepo ? `${target.owner}/${target.repo}` : undefined);

      const rawDerivedShareUrl = staleDraftsRepoMeta
        ? undefined
        : newest.post.publicShareUrl ||
          (candidate.isPublicRepo
            ? buildShareablePostUrl(target.owner, target.repo, newest.file.id, branch)
            : undefined);

      const derivedShareUrl = rawDerivedShareUrl
        ? normalizeShareablePostUrl(rawDerivedShareUrl)
        : undefined;

      return {
        ...newest.post,
        publishedRepo: resolvedPublishedRepo,
        publicShareUrl: derivedShareUrl,
      };
    } catch {
      // Try next configured repository if this one fails or is inaccessible
      continue;
    }
  }

  return null;
}
