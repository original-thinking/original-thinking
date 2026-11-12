import { PostData } from '../types';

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
    Accept: 'application/vnd.github.v3+json',
    'Content-Type': 'application/json',
  };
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
    throw new Error(`GitHub API error: ${res.statusText}`);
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
 * List repositories the user has push access to
 */
export async function listUserRepos(token: string): Promise<GitHubRepo[]> {
  const res = await fetch(`${GITHUB_API}/user/repos?per_page=100&sort=updated&type=all`, {
    headers: getHeaders(token),
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch repositories: ${res.statusText}`);
  }

  const repos = (await res.json()) as GitHubRepo[];
  // Filter for repos user can push to (or owns)
  return repos.filter((r) => r.permissions?.push !== false);
}

/**
 * Create a new repository for the user to store posts
 */
export async function createPostsRepository(
  token: string,
  repoName = 'original-thinking-posts',
  isPrivate = false
): Promise<GitHubRepo> {
  const res = await fetch(`${GITHUB_API}/user/repos`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify({
      name: repoName,
      description: 'Dual-layer social media posts (AI-Polished & Raw Human Thinking) created with Original Thinking',
      private: isPrivate,
      auto_init: true, // creates README.md and initial commit on main
    }),
  });

  if (!res.ok) {
    const errorData = await res.json();
    throw new Error(errorData.message || 'Failed to create repository');
  }

  return res.json();
}

/**
 * Serializes a PostData object into clean Markdown with frontmatter
 */
export function serializePostToMarkdown(post: PostData): string {
  const safeTags = (post.tags || []).map((t) => `  - "${t.replace(/"/g, '\\"')}"`).join('\n');

  return `---
id: "${post.id}"
title: "${post.title.replace(/"/g, '\\"')}"
authorName: "${post.authorName.replace(/"/g, '\\"')}"
authorHandle: "${post.authorHandle.replace(/"/g, '\\"')}"
authorTitle: "${post.authorTitle.replace(/"/g, '\\"')}"
authorAvatar: "${post.authorAvatar.replace(/"/g, '\\"')}"
rawNoteDate: "${post.rawNoteDate.replace(/"/g, '\\"')}"
rawNoteContext: "${post.rawNoteContext.replace(/"/g, '\\"')}"
tags:
${safeTags}
savedAt: "${new Date().toISOString()}"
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

    const id = getValue('id') || fallbackId;
    const title = getValue('title') || 'Untitled Post';
    const authorName = getValue('authorName') || 'Anonymous';
    const authorHandle = getValue('authorHandle') || '@anonymous';
    const authorTitle = getValue('authorTitle') || '';
    const authorAvatar = getValue('authorAvatar') || '';
    const rawNoteDate = getValue('rawNoteDate') || '';
    const rawNoteContext = getValue('rawNoteContext') || '';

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
      // Remove header and meta lines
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
 * Save / commit a post directly to the user's GitHub repository
 */
export async function savePostToGitHubRepo(
  token: string,
  owner: string,
  repo: string,
  post: PostData,
  branch = 'main'
): Promise<{ sha: string; html_url: string; path: string }> {
  const filePath = `posts/${post.id}.md`;
  const markdown = serializePostToMarkdown(post);
  // Base64 encode UTF-8 string safely for GitHub API
  const encodedContent = btoa(unescape(encodeURIComponent(markdown)));

  // 1. Check if file already exists to get its SHA (required for GitHub file updates)
  let existingSha: string | undefined;
  try {
    const checkRes = await fetch(`${GITHUB_API}/repos/${owner}/${repo}/contents/${filePath}?ref=${branch}`, {
      headers: getHeaders(token),
    });
    if (checkRes.ok) {
      const checkData = await checkRes.json();
      existingSha = checkData.sha;
    }
  } catch (err) {
    // File doesn't exist yet, proceed with create
  }

  // 2. Commit the file to GitHub
  const commitRes = await fetch(`${GITHUB_API}/repos/${owner}/${repo}/contents/${filePath}`, {
    method: 'PUT',
    headers: getHeaders(token),
    body: JSON.stringify({
      message: existingSha
        ? `Update post: ${post.title} (Dual-Layer)`
        : `Create post: ${post.title} (Dual-Layer)`,
      content: encodedContent,
      branch,
      sha: existingSha, // must supply sha if updating existing file
    }),
  });

  if (!commitRes.ok) {
    const errorData = await commitRes.json();
    throw new Error(errorData.message || 'Failed to commit file to GitHub');
  }

  const commitData = await commitRes.json();
  return {
    sha: commitData.content.sha,
    html_url: commitData.content.html_url,
    path: filePath,
  };
}

/**
 * List all saved posts in the repo's posts/ folder
 */
export async function listPostsFromGitHubRepo(
  token: string,
  owner: string,
  repo: string,
  branch = 'main'
): Promise<GitHubSavedFile[]> {
  const res = await fetch(`${GITHUB_API}/repos/${owner}/${repo}/contents/posts?ref=${branch}`, {
    headers: getHeaders(token),
  });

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
 * Load a specific post file and parse it into PostData
 */
export async function loadPostFromGitHubRepo(
  token: string,
  owner: string,
  repo: string,
  filePath: string,
  branch = 'main'
): Promise<PostData> {
  const res = await fetch(`${GITHUB_API}/repos/${owner}/${repo}/contents/${filePath}?ref=${branch}`, {
    headers: getHeaders(token),
  });

  if (!res.ok) {
    throw new Error(`Failed to load post file: ${res.statusText}`);
  }

  const fileData = await res.json();
  // Decode base64 UTF-8 safely
  const decodedContent = decodeURIComponent(escape(atob(fileData.content.replace(/\n/g, ''))));
  const fallbackId = fileData.name.replace(/\.md$/, '');

  return parseMarkdownToPost(decodedContent, fallbackId);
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
  branch = 'main'
): Promise<void> {
  const res = await fetch(`${GITHUB_API}/repos/${owner}/${repo}/contents/${filePath}`, {
    method: 'DELETE',
    headers: getHeaders(token),
    body: JSON.stringify({
      message: `Delete post: ${filePath}`,
      sha,
      branch,
    }),
  });

  if (!res.ok) {
    const errorData = await res.json();
    throw new Error(errorData.message || 'Failed to delete post file');
  }
}
