# 🧠 Original Thinking — Dual-Layer Post Generator

> **Bridge AI-Polished Deliverables with Unfiltered Human Authenticity.**  
> Create LinkedIn & X (Twitter) posts where your audience can seamlessly toggle between your polished takeaway and the raw, unedited human thought that sparked it.

---

## 🌐 Dual Hosting Architecture

Original Thinking is engineered to support **two distinct hosting modes** out of the box:

```
┌────────────────────────────────────────────────────────────────────────┐
│                      ORIGINAL THINKING DUAL ARCHITECTURE               │
├───────────────────────────────────┬────────────────────────────────────┤
│   MODE 1: GITHUB PAGES (STATIC)   │   MODE 2: SELF-HOSTED (FULL-STACK) │
├───────────────────────────────────┼────────────────────────────────────┤
│ • 100% Client-Side SPA            │ • Bun Native API Server (Port 3001)│
│ • Zero server cost / maintenance  │ • Handles OAuth 2.0 Credentials    │
│ • Commits & syncs posts directly  │ • Direct 1-Click Publishing to     │
│   to user's personal GitHub repo  │   LinkedIn & X (Twitter) APIs      │
│ • Client-side PDF Carousel engine │ • Client-side PDF Carousel engine  │
│ • Automated GitHub Actions deploy │ • In-memory / DB session store     │
└───────────────────────────────────┴────────────────────────────────────┘
```

---

## 🚀 Pushing & Deploying to GitHub Pages (`original-thinking` Org)

This repository includes a ready-to-use GitHub Actions workflow (`.github/workflows/deploy.yml`) that automatically builds with Bun and publishes directly to GitHub Pages.

### Step 1: Initialize Git and Commit
```bash
git init
git add .
git commit -m "feat: initial commit for Original Thinking dual-layer post generator"
```

### Step 2: Create Repo in your `original-thinking` Org & Push
```bash
# If your repo is named 'original-thinking.github.io' (Org Site)
# or 'original-thinking' (Project Site):
git remote add origin https://github.com/original-thinking/<your-repo-name>.git
git branch -M main
git push -u origin main
```

### Step 3: Enable GitHub Pages in Repository Settings
1. Go to your repository on GitHub: `https://github.com/original-thinking/<your-repo-name>/settings/pages`
2. Under **Build and deployment** > **Source**, select **GitHub Actions**.
3. That's it! Every push to `main` will automatically build and deploy the app to your GitHub Pages URL (`https://original-thinking.github.io` or `https://original-thinking.github.io/<repo-name>`).

---

## 💾 Mode 1: GitHub Pages Storage & Sync (100% Client-Side)

When hosted on GitHub Pages:
1. Users click **"GitHub Storage"** in the top navigation.
2. They enter a GitHub Personal Access Token (Fine-Grained Token with **Contents: Read & Write** permission on their chosen repo).
3. The app connects directly to `https://api.github.com` (using CORS enabled by GitHub):
   - **Select / Create Repository:** Users can select any repo or click **"Create original-thinking-posts Repo"** to auto-generate one.
   - **Direct Git Commits:** Every post is committed directly to `posts/<id>.md` with full YAML frontmatter (preserving polished content, raw notes, authenticity score, and tags).
   - **Post Browser:** Users can browse, reload, edit, and delete their saved posts across devices.
   - **Security:** The token never leaves the user's browser (stored locally in `localStorage`).

---

## ⚡ Mode 2: Self-Hosted Full-Stack Mode (Bun API)

When hosting yourself with the Bun backend:

```bash
# Install dependencies with Bun
bun install

# Start both frontend and backend
bun run dev      # Vite dev server (http://localhost:3000)
bun run server   # Bun native API server (http://localhost:3001)

# Build for production
bun run build
```

Configure your `.env` with LinkedIn and X Developer API credentials (see `.env.example`):
* Allows true **Single Sign-On (SSO)** with LinkedIn and X.
* Enables the **1-Click Post** modal to directly dispatch posts to LinkedIn's Versioned Posts API (`POST /rest/posts`) and X API v2 (`POST /2/tweets`).

---

## 🛠️ App Features Overview

* **Live Feed Simulator:**
  * **LinkedIn Simulator:** Realistic feed card, custom reaction counts, and in-feed carousel slide flip simulation.
  * **X (Twitter) Simulator:** Dark mode interface with 280-char counter and thread connection view.
  * **Interactive Toggle Switch:** Press `T` on your keyboard to instantly flip layers.
  * **Mobile / Desktop Switcher:** Test how mobile readers experience the layout.
* **Dual-Pane Input Studio:**
  * Real-time character & word counters.
  * Origin Context & Timestamp stamp (`Nov 4 • 6:18 AM • Notes scrawled after staging incident`).
  * Trope Guardrail: Warns against generic AI clichés (*"in today's fast-paced world"*, *"delve"*, *"game-changer"*) with a 1-click **Quick De-Cliché** button.
* **LinkedIn PDF Carousel Generator:**
  * Generates an optimized 4:5 portrait PDF (`1080x1350`).
  * Uploading as a LinkedIn Document Post allows readers to **click and flip between polished and raw right inside their LinkedIn feed**.
* **Authenticity & Diff Inspector:**
  * Real-time **Authenticity Score** based on human emotional signals vs AI tropes.
  * Word transformation delta and side-by-side comparison.
* **1-Click Export Hub:**
  * Copy for LinkedIn (with optional fold divider).
  * Copy for X (Tweet 1 hook + reply thread).
  * Copy responsive embed iframe code.
