import { PostData, ArtifactRecord, SocialPublishRecord, GitCommitRecord } from '../types';
import { calculateDiffMetrics } from '../utils/formatters';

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

/**
 * Serializes a PostData object into clean Markdown with frontmatter
 */
export function serializePostToMarkdown(post: PostData): string {
  const safeTags = (post.tags || []).map((t) => `  - "${t.replace(/"/g, '\\"')}"`).join('\n');
  const displayTitle = post.title?.trim() || post.id;
  const now = new Date().toISOString();
  const createdAt = post.createdAt || now;
  const authenticityScore =
    post.authenticityScore ?? calculateDiffMetrics(post.rawContent, post.polishedContent).authenticityScore;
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
authenticityScore: ${authenticityScore}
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

    const scoreMatch = frontmatter.match(/^authenticityScore:\s*(\d+)/m);
    const authenticityScore = scoreMatch ? Number(scoreMatch[1]) : undefined;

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
      authenticityScore,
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
