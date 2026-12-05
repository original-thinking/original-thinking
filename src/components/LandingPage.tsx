import React, { useState, useEffect } from 'react';
import {
  Brain, Sparkles, ArrowRight, Plus, Save, Globe, Send,
  ShieldCheck, Lock, KeyRound, FolderGit2, CheckCircle2,
  ExternalLink, Link2, Layers, ChevronDown, Menu, X, FileText
} from 'lucide-react';
import { GithubIcon } from './icons/GithubIcon';
import { GitHubUser } from '../services/githubStorage';

interface LandingPageProps {
  githubUser: GitHubUser | null;
  onLoginWithGitHub: () => void;
  onEnterStudio: () => void;
}

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'try-without-login',
    question: 'Can I try Original Thinking without logging in with GitHub first?',
    answer:
      'Yes. Click "Switch to Studio" at any time to write in the dual-pane editor, preview posts in the LinkedIn/X simulator, and copy or export content immediately. You only need to connect GitHub when you want to save drafts to your private repository or generate public Original Thinking URLs.',
  },
  {
    id: 'character-limits',
    question: 'How does Original Thinking handle LinkedIn and X character limits?',
    answer:
      'Social platforms cap how much you can share in a single post. Original Thinking lets you publish your concise, polished version on LinkedIn or X while generating a zero-login Original Thinking URL pointing to your full raw thinking, notes, mind maps, and resources—or export an X thread or LinkedIn PDF carousel.',
  },
  {
    id: 'pat-safety',
    question: 'Is my GitHub Personal Access Token (PAT) safe?',
    answer:
      'Yes. Your PAT is stored only in your browser local cache (localStorage) and sent directly from your browser to GitHub’s official API over HTTPS. Original Thinking is a static GitHub Pages site with no backend server, so we never see, log, or transmit your token anywhere else.',
  },
  {
    id: 'private-vs-public',
    question: 'What is the difference between the Private Drafts repo and Public Posts repo?',
    answer:
      'Your Private Drafts repository holds work-in-progress thoughts that only you can see. Your Public Posts repository receives individual posts only when you explicitly click "Make Public", enabling anyone with your Original Thinking URL to read both the polished post and your raw thinking without logging in.',
  },
  {
    id: 'social-posting',
    question: 'How does 1-click posting to LinkedIn and X work?',
    answer:
      'Inside the Studio, you can copy formatted LinkedIn/X posts with your Original Thinking link attached, download a dual-layer PDF carousel, or connect your LinkedIn and X accounts in the publish modal to send your post directly.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Create a new post with +',
    description:
      'Click the + New button in the Studio toolbar to open a clean dual-pane workspace ready for your next idea.',
    highlight: 'new' as const,
  },
  {
    step: '02',
    title: 'Write your human thinking on the right-hand pane',
    description:
      'Capture your unfiltered draft, bullet notes, mind maps, voice transcripts, and reference links—the real thinking readers rarely get to see.',
    highlight: 'right' as const,
  },
  {
    step: '03',
    title: 'Paste your AI-polished post on the left-hand pane',
    description:
      'Drop in your grammar-checked, structured LinkedIn or X version—cleanly formatted and ready for your audience.',
    highlight: 'left' as const,
  },
  {
    step: '04',
    title: 'Save, generate, or 1-click post',
    description:
      'Save privately to your GitHub drafts repo, generate an Original Thinking URL or LinkedIn/X formats, or link LinkedIn/X for 1-click publishing.',
    highlight: 'publish' as const,
  },
];

const GITHUB_SETUP_STEPS = [
  {
    number: '1',
    title: 'Create a GitHub account',
    description:
      'If you do not have a GitHub account yet, sign up for a free one in under a minute.',
    ctaLabel: 'Create GitHub account',
    ctaHref: 'https://github.com/signup',
    icon: GithubIcon,
  },
  {
    number: '2',
    title: 'Set up a Drafts repo & a Public Posts repo',
    description:
      'Create one private repository for your private drafts and one public repository for posts you publish (or let Original Thinking create them for you once you log in).',
    icon: FolderGit2,
  },
  {
    number: '3',
    title: 'Generate a GitHub PAT',
    description:
      'Generate a Fine-Grained Personal Access Token with Read and write access to Contents for those two repositories.',
    ctaLabel: 'Generate GitHub PAT',
    ctaHref: 'https://github.com/settings/personal-access-tokens/new',
    icon: KeyRound,
  },
  {
    number: '4',
    title: 'Paste your PAT into Original Thinking login',
    description:
      'Copy the generated token and paste it into the Login with GitHub dialog. It stays strictly in your browser cache.',
    icon: Lock,
  },
  {
    number: '5',
    title: 'Choose your Drafts & Public Posts repos',
    description:
      'Select your private drafts repository and your public posts repository from the dropdown—and you are all set.',
    icon: CheckCircle2,
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  githubUser,
  onLoginWithGitHub,
  onEnterStudio,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<'split' | 'polished' | 'raw'>('split');
  const [activeWorkflowIdx, setActiveWorkflowIdx] = useState(0);
  const [openFaqId, setOpenFaqId] = useState<string | null>('try-without-login');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const activeWorkflow = WORKFLOW_STEPS[activeWorkflowIdx];

  return (
    <div className="min-h-screen bg-[#FCFBF8] text-stone-900 flex flex-col font-sans">
      {/* Accessible Skip Link */}
      <a
        href="#main-content"
        className="visually-hidden fixed top-4 left-4 z-[70] bg-teal-700 text-white px-4 py-2.5 rounded-xl text-sm font-semibold shadow-lg"
      >
        Skip to main content
      </a>

      {/* Sticky Top Header */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled
            ? 'bg-[#FCFBF8]/95 backdrop-blur-md border-b border-stone-200/80 py-3.5 shadow-sm shadow-stone-900/5'
            : 'bg-transparent py-5'
        }`}
      >
        <div className="container max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4">
          {/* Brand */}
          <a
            href="#top"
            className="flex items-center gap-2.5 shrink-0 rounded-xl"
          >
            <div className="w-9 h-9 bg-stone-900 rounded-xl flex items-center justify-center shadow-md shadow-stone-900/15 ring-1 ring-stone-800">
              <Brain className="w-5 h-5 text-amber-400" aria-hidden="true" />
            </div>
            <span className="text-lg sm:text-xl font-bold text-stone-900 tracking-tight">
              Original<span className="font-serif italic font-semibold text-teal-700 ml-0.5">Thinking</span>
            </span>
          </a>

          {/* Primary Nav Links */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
            <a
              href="#why-original-thinking"
              className="text-sm font-medium text-stone-600 hover:text-teal-700 transition-colors"
            >
              Why It Matters
            </a>
            <a
              href="#how-it-works"
              className="text-sm font-medium text-stone-600 hover:text-teal-700 transition-colors"
            >
              How It Works
            </a>
            <a
              href="#github-setup"
              className="text-sm font-medium text-stone-600 hover:text-teal-700 transition-colors"
            >
              GitHub Setup
            </a>
            <a
              href="#privacy"
              className="text-sm font-medium text-stone-600 hover:text-teal-700 transition-colors"
            >
              Privacy
            </a>
          </nav>

          {/* Header Actions */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onEnterStudio}
              className="min-h-[40px] px-4 py-2 rounded-xl text-sm font-semibold text-stone-800 hover:text-stone-950 hover:bg-stone-100 border border-stone-300/90 bg-white/90 transition inline-flex items-center gap-1.5"
            >
              <span>Switch to Studio</span>
              <ArrowRight className="w-4 h-4 text-teal-700" aria-hidden="true" />
            </button>

            {githubUser ? (
              <button
                type="button"
                onClick={onEnterStudio}
                className="min-h-[40px] px-4 py-2 rounded-xl text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 shadow-sm shadow-teal-900/15 transition inline-flex items-center gap-2"
              >
                <img
                  src={githubUser.avatar_url}
                  alt={githubUser.login}
                  className="w-5 h-5 rounded-full object-cover ring-1 ring-white/40"
                />
                <span>Open Studio (@{githubUser.login})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onLoginWithGitHub}
                className="min-h-[40px] px-4 py-2 rounded-xl text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 shadow-sm shadow-teal-900/15 transition inline-flex items-center gap-2"
              >
                <GithubIcon className="w-4 h-4" />
                <span>Login with GitHub</span>
              </button>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            className="md:hidden min-h-[40px] min-w-[40px] p-2 rounded-xl border border-stone-300 bg-white text-stone-800 hover:text-stone-950 inline-flex items-center justify-center"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileNavOpen}
            aria-controls="mobile-landing-nav"
          >
            {mobileNavOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div
            id="mobile-landing-nav"
            className="md:hidden bg-[#FCFBF8] border-b border-stone-200 px-4 pt-2 pb-5 space-y-3 shadow-lg"
          >
            <nav aria-label="Mobile" className="flex flex-col space-y-1">
              {[
                { href: '#why-original-thinking', label: 'Why It Matters' },
                { href: '#how-it-works', label: 'How It Works' },
                { href: '#github-setup', label: 'GitHub Setup' },
                { href: '#privacy', label: 'Privacy Notice' },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileNavOpen(false)}
                  className="px-3 py-2.5 rounded-lg text-sm font-medium text-stone-700 hover:bg-stone-100 hover:text-teal-700"
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="pt-2 border-t border-stone-200 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  if (githubUser) {
                    onEnterStudio();
                  } else {
                    onLoginWithGitHub();
                  }
                }}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <GithubIcon className="w-4 h-4" />
                <span>{githubUser ? `Open Studio (@${githubUser.login})` : 'Login with GitHub'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onEnterStudio();
                }}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-stone-100 border border-stone-300 text-stone-800 text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <span>Switch to Studio</span>
                <ArrowRight className="w-4 h-4 text-teal-700" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </header>

      <main id="top" className="flex-1">
        {/* HERO SECTION */}
        <section className="relative overflow-hidden pt-28 pb-16 sm:pt-36 sm:pb-24 hero-gradient">
          <div className="container max-w-6xl mx-auto px-4 sm:px-6 relative z-10">
            <div className="flex flex-col items-center text-center">
              {/* Editorial Eyebrow Pill */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-200/90 text-amber-900 text-xs font-semibold mb-7 shadow-sm">
                <span className="w-2 h-2 rounded-full bg-teal-600 motion-safe:animate-pulse" aria-hidden="true" />
                <span>Dual-Layer Writer&apos;s Studio • Hosted on GitHub Pages</span>
              </div>

              {/* Editorial Serif + Sans H1 */}
              <h1
                id="main-content"
                tabIndex={-1}
                className="heading-balance text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-stone-900 max-w-4xl leading-[1.14] mb-6 focus:outline-none"
              >
                <span className="block">Keep the AI polish.</span>
                <span className="inline-block mt-2 sm:mt-3 font-serif italic font-bold text-teal-900 bg-amber-100/90 border border-amber-200/90 px-4 sm:px-6 py-1.5 sm:py-2 rounded-2xl shadow-sm">
                  Show your human thinking.
                </span>
              </h1>

              {/* Subheading */}
              <p className="prose-pretty text-base sm:text-lg text-stone-600 max-w-[60ch] leading-relaxed mb-8">
                Using AI to fix grammar or polish handwritten drafts shouldn&apos;t make readers question your authenticity. Publish your clean post right alongside your raw drafts, messy notes, mind maps, and resources—100% owned by you on GitHub.
              </p>

              {/* Hero Dual CTAs */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto mb-4">
                {githubUser ? (
                  <>
                    <button
                      type="button"
                      onClick={onEnterStudio}
                      className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm sm:text-base font-semibold shadow-lg shadow-teal-900/15 transition inline-flex items-center justify-center gap-2"
                    >
                      <img
                        src={githubUser.avatar_url}
                        alt={githubUser.login}
                        className="w-5 h-5 rounded-full object-cover ring-1 ring-white/40"
                      />
                      <span>Open Studio as @{githubUser.login}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={onLoginWithGitHub}
                      className="w-full sm:w-auto min-h-[48px] px-5 py-3 rounded-xl bg-white hover:bg-stone-100 text-stone-800 text-sm sm:text-base font-semibold border border-stone-300 shadow-sm transition inline-flex items-center justify-center gap-2"
                    >
                      <FolderGit2 className="w-4 h-4 text-teal-700" aria-hidden="true" />
                      <span>Manage GitHub Repos</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onLoginWithGitHub}
                      className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm sm:text-base font-semibold shadow-lg shadow-teal-900/15 transition inline-flex items-center justify-center gap-2"
                    >
                      <GithubIcon className="w-4 h-4" />
                      <span>Login with GitHub</span>
                    </button>
                    <button
                      type="button"
                      onClick={onEnterStudio}
                      className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-white hover:bg-stone-100 text-stone-800 text-sm sm:text-base font-semibold border border-stone-300 shadow-sm transition inline-flex items-center justify-center gap-2"
                    >
                      <span>Switch to Studio</span>
                      <ArrowRight className="w-4 h-4 text-teal-700" aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>

              <p className="text-xs sm:text-sm text-stone-500 mb-12">
                Zero backend servers • Runs statically on GitHub Pages • Try the Studio before logging in
              </p>

              {/* Editorial Dual-Layer Writer's Desk Preview */}
              <div className="w-full max-w-5xl rounded-3xl bg-[#F3EFE6] border border-stone-200 shadow-xl overflow-hidden text-left">
                {/* Desk Header Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-[#EAE4D7] border-b border-stone-200/90">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-xs font-mono text-stone-700">
                      <Layers className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                      <span>Dual-Layer Desk Preview</span>
                    </span>
                  </div>

                  {/* Interactive Layer Toggle */}
                  <div
                    role="group"
                    aria-label="Preview layer selector"
                    className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/80 border border-stone-200"
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewMode('split')}
                      aria-pressed={previewMode === 'split'}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                        previewMode === 'split'
                          ? 'bg-stone-900 text-white shadow-sm'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      Side-by-Side
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('polished')}
                      aria-pressed={previewMode === 'polished'}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                        previewMode === 'polished'
                          ? 'bg-teal-700 text-white shadow-sm'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      Left: AI Polished
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('raw')}
                      aria-pressed={previewMode === 'raw'}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                        previewMode === 'raw'
                          ? 'bg-amber-500 text-stone-950 shadow-sm'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      Right: Human Thinking
                    </button>
                  </div>
                </div>

                {/* Two Contrasting Surfaces: Crisp Editorial Card + Warm Ruled Notebook */}
                <div
                  className={`p-4 sm:p-6 grid gap-4 ${
                    previewMode === 'split' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {(previewMode === 'split' || previewMode === 'polished') && (
                    <div className="rounded-2xl bg-white border border-stone-200 p-5 sm:p-6 shadow-sm flex flex-col justify-between gap-4">
                      <div>
                        <span className="block text-[9px] font-mono font-medium uppercase tracking-[0.2em] text-stone-400/75 mb-1.5 select-none pointer-events-none">
                          Left Pane
                        </span>
                        <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-stone-100">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-800 uppercase tracking-wider">
                            <Sparkles className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                            AI Polished Post
                          </span>
                          <span className="text-[11px] font-mono text-stone-500">LinkedIn / X ready</span>
                        </div>
                        <p className="text-sm sm:text-[15px] text-stone-800 leading-relaxed prose-pretty">
                          &ldquo;Most teams automate too early. After 500k+ agent runs, one lesson stood out:
                          determinism beats cleverness. Gate every side effect with explicit validation—and keep
                          human judgment in the loop.&rdquo;
                        </p>
                      </div>
                      <div className="pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                        <span className="inline-flex items-center gap-1.5 text-teal-700 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Grammar &amp; flow polished
                        </span>
                        <span className="font-mono text-[11px] text-stone-600 bg-stone-100 px-2 py-0.5 rounded">
                          + Original Thinking Link
                        </span>
                      </div>
                    </div>
                  )}

                  {(previewMode === 'split' || previewMode === 'raw') && (
                    <div className="rounded-2xl bg-[#FBF7EC] border border-amber-200/80 p-5 sm:p-6 shadow-sm flex flex-col justify-between gap-4">
                      <div>
                        <span className="block text-[9px] font-mono font-medium uppercase tracking-[0.2em] text-amber-800/45 mb-1.5 select-none pointer-events-none">
                          Right Pane
                        </span>
                        <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-amber-200/70">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 uppercase tracking-wider">
                            <Brain className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                            Original Human Thinking
                          </span>
                          <span className="text-[11px] font-mono text-amber-800">Raw notes + mind map</span>
                        </div>
                        <div className="text-xs sm:text-sm font-mono text-stone-800 leading-relaxed space-y-2">
                          <p className="font-semibold text-amber-950">
                            6:18 AM scratch notes after debugging staging for 4 hrs...
                          </p>
                          <p className="text-stone-700">
                            - Agent ran an unindexed DROP on staging analytics.<br />
                            - Customers freaked out at 100% autonomy.<br />
                            - Mind map + incident postmortem links attached below.
                          </p>
                        </div>
                      </div>
                      <div className="pt-3 border-t border-amber-200/70 flex items-center justify-between text-xs text-amber-900/90">
                        <span>Raw drafts, mind maps &amp; resources</span>
                        <span className="font-mono text-[11px] font-semibold">Unfiltered</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Bottom Shareable URL Strip */}
                <div className="px-4 sm:px-6 py-3.5 bg-white border-t border-stone-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-stone-700 min-w-0">
                    <Link2 className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                    <span className="text-stone-500">Shareable URL for character-limited feeds:</span>
                    <code className="font-mono text-teal-800 bg-teal-50 border border-teal-200/70 px-2 py-0.5 rounded truncate">
                      ?u=you&amp;repo=public-posts&amp;post=ai-agents-reality
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={onEnterStudio}
                    className="text-xs font-bold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 shrink-0"
                  >
                    <span>Try this in Studio</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 1: WHAT IS THE PRODUCT ABOUT? */}
        <section
          id="why-original-thinking"
          className="py-16 sm:py-24 bg-[#F4F1EA] border-y border-stone-200/80"
        >
          <div className="container max-w-6xl mx-auto px-4 sm:px-6">
            <div className="max-w-3xl mx-auto text-center mb-12">
              <p className="text-xs sm:text-sm font-bold text-teal-800 uppercase tracking-widest mb-3">
                What is Original Thinking about?
              </p>
              <h2 className="heading-balance text-3xl sm:text-4xl font-extrabold text-stone-900 tracking-tight mb-4">
                The problem isn&apos;t AI grammar fixes.{' '}
                <span className="font-serif italic font-semibold text-teal-800">
                  It&apos;s invisible human thinking.
                </span>
              </h2>
              <p className="prose-pretty text-base text-stone-600 max-w-[60ch] mx-auto">
                Social feeds have grown skeptical of AI-generated content—and genuine writers are paying the price simply for polishing their own handwritten ideas.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
              <article className="bg-[#FCFBF8] rounded-2xl border border-stone-200 shadow-sm overflow-hidden flex flex-col">
                <div className="h-1.5 bg-stone-900" aria-hidden="true" />
                <div className="p-6 flex flex-col gap-3">
                  <span className="text-xs font-bold text-stone-500 tracking-widest">01 • THE BACKLASH</span>
                  <h3 className="heading-balance text-lg font-bold text-stone-900">
                    Genuine writers shouldn&apos;t be penalized for clean prose
                  </h3>
                  <p className="prose-pretty text-sm text-stone-600 leading-relaxed">
                    Fixing grammar, spelling, or sentence formation with AI doesn&apos;t make an idea less human. What readers miss is being able to see the real thinking, rough drafts, and lived context behind the final post.
                  </p>
                </div>
              </article>

              <article className="bg-[#FCFBF8] rounded-2xl border border-stone-200 shadow-sm overflow-hidden flex flex-col">
                <div className="h-1.5 bg-amber-500" aria-hidden="true" />
                <div className="p-6 flex flex-col gap-3">
                  <span className="text-xs font-bold text-amber-700 tracking-widest">02 • DUAL-LAYER POSTS</span>
                  <h3 className="heading-balance text-lg font-bold text-stone-900">
                    Show your raw thinking right next to your polished post
                  </h3>
                  <p className="prose-pretty text-sm text-stone-600 leading-relaxed">
                    Original Thinking is a dual-layer post generator where you publish your raw original thinking—draft post content, messy notes, mind maps, links, and resources—right alongside your AI-polished takeaway.
                  </p>
                </div>
              </article>

              <article className="bg-[#FCFBF8] rounded-2xl border border-stone-200 shadow-sm overflow-hidden flex flex-col">
                <div className="h-1.5 bg-teal-700" aria-hidden="true" />
                <div className="p-6 flex flex-col gap-3">
                  <span className="text-xs font-bold text-teal-800 tracking-widest">03 • NO CHARACTER CAPS</span>
                  <h3 className="heading-balance text-lg font-bold text-stone-900">
                    Work around social platform character limits effortlessly
                  </h3>
                  <p className="prose-pretty text-sm text-stone-600 leading-relaxed">
                    LinkedIn and X cap how much you can write in one shot. Whenever everything won&apos;t fit, generate a permanent Original Thinking URL to attach to your post—or export threads and PDF carousels.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* SECTION 2: HOW TO USE IT? */}
        <section id="how-it-works" className="py-20 sm:py-24 bg-[#FCFBF8]">
          <div className="container max-w-6xl mx-auto px-4 sm:px-6">
            <div className="max-w-3xl mx-auto text-center mb-14">
              <div className="inline-flex items-center gap-2 bg-teal-50 border border-teal-200/80 rounded-full px-4 py-1.5 mb-5 text-teal-800 font-semibold text-xs">
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>How to use Original Thinking</span>
              </div>
              <h2 className="heading-balance text-3xl sm:text-5xl font-extrabold text-stone-900 tracking-tight mb-4">
                Four steps from raw thought to published post.
              </h2>
              <p className="prose-pretty text-base sm:text-lg text-stone-600 max-w-[58ch] mx-auto">
                Keep your messy brilliance on the right, your crisp final post on the left, and ship with confidence.
              </p>
            </div>

            <div className="grid lg:grid-cols-12 gap-8 items-start">
              {/* Interactive 4-Step Guide */}
              <ol className="lg:col-span-5 space-y-3">
                {WORKFLOW_STEPS.map((item, idx) => {
                  const isActive = idx === activeWorkflowIdx;
                  return (
                    <li key={item.step}>
                      <button
                        type="button"
                        onClick={() => setActiveWorkflowIdx(idx)}
                        aria-expanded={isActive}
                        className={`w-full text-left p-5 rounded-2xl border transition flex items-start gap-4 ${
                          isActive
                            ? 'bg-white border-teal-600/50 shadow-md shadow-stone-900/5 ring-1 ring-teal-600/20'
                            : 'bg-[#F4F1EA]/70 border-stone-200/80 hover:bg-white hover:border-stone-300'
                        }`}
                      >
                        <span
                          className={`w-8 h-8 rounded-lg text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5 ${
                            isActive
                              ? 'bg-teal-700 text-white'
                              : 'bg-white border border-stone-200 text-stone-700'
                          }`}
                        >
                          {item.step}
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-base font-bold text-stone-900 mb-1">
                            {item.title}
                          </h3>
                          <p className="prose-pretty text-sm text-stone-600 leading-relaxed">
                            {item.description}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ol>

              {/* Visual Studio Blueprint */}
              <div className="lg:col-span-7 rounded-2xl bg-[#F4F1EA] border border-stone-200 shadow-xl overflow-hidden text-stone-900">
                {/* Studio Toolbar Mock */}
                <div className="px-4 py-3 bg-[#FCFBF8] border-b border-stone-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-stone-900">Dual-Pane Input Studio</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span
                      className={`px-2.5 py-1.5 rounded-lg border inline-flex items-center gap-1 font-semibold transition ${
                        activeWorkflow.highlight === 'new'
                          ? 'bg-teal-50 border-teal-500 text-teal-900 ring-2 ring-teal-500/30'
                          : 'bg-white border-stone-200 text-stone-700'
                      }`}
                    >
                      <Plus className="w-3 h-3 text-teal-700" aria-hidden="true" />
                      <span>New</span>
                    </span>
                    <span
                      className={`px-2.5 py-1.5 rounded-lg border inline-flex items-center gap-1 font-semibold transition ${
                        activeWorkflow.highlight === 'publish'
                          ? 'bg-amber-100 border-amber-400 text-amber-950 ring-2 ring-amber-400/30'
                          : 'bg-white border-stone-200 text-stone-700'
                      }`}
                    >
                      <Save className="w-3 h-3 text-amber-700" aria-hidden="true" />
                      <span>Save Draft</span>
                    </span>
                    <span
                      className={`px-2.5 py-1.5 rounded-lg border inline-flex items-center gap-1 font-semibold transition ${
                        activeWorkflow.highlight === 'publish'
                          ? 'bg-teal-50 border-teal-400 text-teal-900 ring-2 ring-teal-400/30'
                          : 'bg-white border-stone-200 text-stone-700'
                      }`}
                    >
                      <Globe className="w-3 h-3 text-teal-700" aria-hidden="true" />
                      <span>Make Public</span>
                    </span>
                    <span
                      className={`px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1 font-bold transition ${
                        activeWorkflow.highlight === 'publish'
                          ? 'bg-teal-700 text-white ring-2 ring-teal-500/40'
                          : 'bg-teal-700 text-white'
                      }`}
                    >
                      <Send className="w-3 h-3" aria-hidden="true" />
                      <span>1-Click Post</span>
                    </span>
                  </div>
                </div>

                {/* Two Panes */}
                <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Left Pane: AI Polished */}
                  <div
                    className={`rounded-xl p-4 border transition ${
                      activeWorkflow.highlight === 'left'
                        ? 'bg-white border-teal-600 ring-2 ring-teal-600/20 shadow-sm'
                        : 'bg-white border-stone-200'
                    }`}
                  >
                    <span className="block text-[9px] font-mono font-medium uppercase tracking-[0.2em] text-stone-400/75 mb-1.5 select-none pointer-events-none">
                      Left Pane
                    </span>
                    <div className="flex items-center gap-2 pb-2.5 mb-3 border-b border-stone-100">
                      <Sparkles className="w-4 h-4 text-teal-700" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-bold text-teal-900 uppercase tracking-wider">
                          AI Polished Post
                        </p>
                        <p className="text-[11px] text-stone-500">What audience sees first</p>
                      </div>
                    </div>
                    <p className="text-xs text-stone-700 leading-relaxed">
                      Paste your grammar-checked, structured post formatted for LinkedIn or X. Clean hooks, crisp takeaways, zero fluff.
                    </p>
                    <div className="mt-4 pt-3 border-t border-stone-100 text-[11px] text-teal-700 font-medium flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ready for LinkedIn &amp; X</span>
                    </div>
                  </div>

                  {/* Right Pane: Human Thinking */}
                  <div
                    className={`rounded-xl p-4 border transition ${
                      activeWorkflow.highlight === 'right'
                        ? 'bg-[#fffdf7] border-amber-500 ring-2 ring-amber-400/30 shadow-sm'
                        : 'bg-[#fffdf7] border-amber-200/90'
                    }`}
                  >
                    <span className="block text-[9px] font-mono font-medium uppercase tracking-[0.2em] text-amber-800/45 mb-1.5 select-none pointer-events-none">
                      Right Pane
                    </span>
                    <div className="flex items-center gap-2 pb-2.5 mb-3 border-b border-amber-200/70">
                      <Brain className="w-4 h-4 text-amber-700" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-bold text-amber-950 uppercase tracking-wider">
                          Original Human Thinking
                        </p>
                        <p className="text-[11px] text-amber-900/75">Raw notes, drafts &amp; context</p>
                      </div>
                    </div>
                    <p className="text-xs font-mono text-stone-800 leading-relaxed">
                      Write your raw draft, bullet notes, mind map outlines, voice memo snippets, and reference links—unedited and authentic.
                    </p>
                    <div className="mt-4 pt-3 border-t border-amber-200/70 text-[11px] text-amber-900 font-medium flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                      <span>Saved as Markdown in your GitHub repo</span>
                    </div>
                  </div>
                </div>

                <div className="px-4 sm:px-5 py-3 bg-[#FCFBF8] border-t border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
                  <span>Export LinkedIn/X copy, PDF carousels, Original Thinking URLs, or 1-click post.</span>
                  <button
                    type="button"
                    onClick={onEnterStudio}
                    className="text-teal-700 hover:text-teal-800 font-bold inline-flex items-center gap-1"
                  >
                    <span>Open Studio</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: WHO HOLDS DATA & HOW TO SET IT UP */}
        <section
          id="github-setup"
          className="py-20 sm:py-24 bg-[#F4F1EA] border-y border-stone-200/80"
        >
          <div className="container max-w-6xl mx-auto px-4 sm:px-6">
            {/* High-Contrast Dark Ink Data Ownership Callout */}
            <div className="max-w-4xl mx-auto bg-[#17191C] text-stone-100 rounded-3xl border border-stone-800 p-7 sm:p-10 shadow-xl mb-14 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Who holds your data?</span>
                </div>
                <h2 className="heading-balance text-2xl sm:text-3xl font-extrabold text-white">
                  You own your content at all times.
                </h2>
                <p className="prose-pretty text-sm sm:text-base text-stone-300 max-w-[58ch]">
                  Original Thinking takes privacy seriously. Instead of storing your writing in a third-party database, it uses your own GitHub repositories to hold private drafts and serve public posts.
                </p>
              </div>
              <div className="shrink-0">
                <button
                  type="button"
                  onClick={githubUser ? onEnterStudio : onLoginWithGitHub}
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 text-sm font-bold shadow-md transition inline-flex items-center justify-center gap-2"
                >
                  <GithubIcon className="w-4 h-4" />
                  <span>{githubUser ? `Connected (@${githubUser.login})` : 'Login with GitHub'}</span>
                </button>
              </div>
            </div>

            {/* 5-Step Setup Guide */}
            <div className="max-w-3xl mx-auto text-center mb-10">
              <p className="text-xs sm:text-sm font-bold text-teal-800 uppercase tracking-widest mb-2">
                How to set it up
              </p>
              <h3 className="heading-balance text-2xl sm:text-4xl font-extrabold text-stone-900 tracking-tight">
                Ready in five quick steps.
              </h3>
            </div>

            <ol className="max-w-4xl mx-auto space-y-3.5">
              {GITHUB_SETUP_STEPS.map((step) => {
                const IconComponent = step.icon;
                return (
                  <li
                    key={step.number}
                    className="bg-[#FCFBF8] rounded-2xl border border-stone-200 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 rounded-xl bg-teal-700 text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-sm">
                        {step.number}
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-base font-bold text-stone-900 flex items-center gap-2">
                          <IconComponent className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                          <span>{step.title}</span>
                        </h4>
                        <p className="prose-pretty text-sm text-stone-600 leading-relaxed max-w-[60ch]">
                          {step.description}
                        </p>
                      </div>
                    </div>

                    {step.ctaHref && step.ctaLabel && (
                      <a
                        href={step.ctaHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-white hover:bg-teal-50 border border-stone-300 hover:border-teal-300 text-xs sm:text-sm font-semibold text-stone-800 hover:text-teal-800 transition inline-flex items-center justify-center gap-1.5 shrink-0"
                      >
                        <span>{step.ctaLabel}</span>
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </li>
                );
              })}
            </ol>

            <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={githubUser ? onEnterStudio : onLoginWithGitHub}
                className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold shadow-sm transition inline-flex items-center justify-center gap-2"
              >
                <GithubIcon className="w-4 h-4" />
                <span>{githubUser ? 'Open Studio with GitHub' : 'Paste PAT & Login with GitHub'}</span>
              </button>
              <button
                type="button"
                onClick={onEnterStudio}
                className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl bg-white hover:bg-stone-100 border border-stone-300 text-stone-800 text-sm font-semibold transition inline-flex items-center justify-center gap-2"
              >
                <span>Switch to Studio first</span>
                <ArrowRight className="w-4 h-4 text-teal-700" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {/* SECTION 4: PRIVACY NOTICE & FAQ */}
        <section id="privacy" className="py-20 sm:py-24 bg-[#FCFBF8]">
          <div className="container max-w-4xl mx-auto px-4 sm:px-6 space-y-20">
            {/* Privacy Notice Card */}
            <div className="rounded-3xl bg-teal-50/70 border border-teal-200/90 p-6 sm:p-10">
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0 shadow-md shadow-teal-900/15">
                  <ShieldCheck className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-3">
                  <p className="text-xs font-bold uppercase tracking-widest text-teal-800">
                    Privacy Notice
                  </p>
                  <h2 className="heading-balance text-2xl sm:text-3xl font-extrabold text-stone-900">
                    Your tokens and content live only in your browser or your GitHub repos.
                  </h2>
                  <p className="prose-pretty text-sm sm:text-base text-stone-700 leading-relaxed max-w-[62ch]">
                    Your GitHub Personal Access Token (PAT), drafts, and post content live exclusively in your browser&apos;s local cache or inside the GitHub repositories you created. You have 100% ownership of your tokens and content.
                  </p>
                  <p className="prose-pretty text-sm sm:text-base text-stone-700 leading-relaxed max-w-[62ch]">
                    Original Thinking is a static GitHub Pages site that only facilitates writing, previewing, and syncing directly between your browser and GitHub—nothing is stored on external servers.
                  </p>
                </div>
              </div>
            </div>

            {/* FAQ Accordion */}
            <div>
              <h2 className="heading-balance text-2xl sm:text-3xl font-bold text-center mb-10 text-stone-900">
                Frequently Asked Questions
              </h2>
              <div className="space-y-3">
                {FAQ_ITEMS.map((faq) => {
                  const isOpen = openFaqId === faq.id;
                  const panelId = `faq-panel-${faq.id}`;
                  return (
                    <div
                      key={faq.id}
                      className={`rounded-2xl border transition-all duration-200 ${
                        isOpen
                          ? 'bg-white border-teal-600/40 shadow-md shadow-stone-900/5'
                          : 'bg-[#F4F1EA]/70 border-stone-200/80 hover:bg-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 font-semibold text-stone-900 text-sm sm:text-base"
                      >
                        <span>{faq.question}</span>
                        <ChevronDown
                          className={`w-5 h-5 text-stone-500 shrink-0 transition-transform ${
                            isOpen ? 'rotate-180 text-teal-700' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                      {isOpen && (
                        <div id={panelId} className="px-6 pb-5 pt-0">
                          <p className="prose-pretty text-sm text-stone-600 leading-relaxed max-w-[65ch]">
                            {faq.answer}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 5: EDITORIAL DARK CONVERSION CTA */}
        <section className="bg-[#17191C] overflow-hidden relative py-20 sm:py-28">
          <div className="absolute inset-0 opacity-20 pointer-events-none" aria-hidden="true">
            <div className="absolute top-0 left-0 w-96 h-96 bg-teal-600 rounded-full blur-[110px] -translate-x-1/2 -translate-y-1/2" />
            <div className="absolute bottom-0 right-0 w-96 h-96 bg-amber-500 rounded-full blur-[110px] translate-x-1/2 translate-y-1/2" />
          </div>

          <div className="container max-w-4xl mx-auto px-4 sm:px-6 relative z-10 text-center">
            <h2 className="heading-balance text-3xl sm:text-5xl font-extrabold text-white mb-5 tracking-tight">
              Write with clarity.{' '}
              <span className="font-serif italic font-semibold text-amber-300">
                Publish with proof.
              </span>
            </h2>
            <p className="prose-pretty text-base sm:text-lg text-stone-300 max-w-[56ch] mx-auto mb-9">
              Connect your GitHub repositories in a couple of minutes, or jump straight into the Dual-Pane Studio to try it out right now.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={githubUser ? onEnterStudio : onLoginWithGitHub}
                className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 text-sm sm:text-base font-bold shadow-lg transition inline-flex items-center justify-center gap-2"
              >
                <GithubIcon className="w-4 h-4" />
                <span>{githubUser ? `Open Studio (@${githubUser.login})` : 'Login with GitHub'}</span>
              </button>
              <button
                type="button"
                onClick={onEnterStudio}
                className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-sm sm:text-base font-semibold transition inline-flex items-center justify-center gap-2"
              >
                <span>Switch to Studio</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="bg-[#FCFBF8] border-t border-stone-200 py-10">
        <div className="container max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="flex items-center gap-2.5 justify-center md:justify-start">
              <div className="w-8 h-8 bg-stone-900 rounded-lg flex items-center justify-center shadow-sm">
                <Brain className="w-4 h-4 text-amber-400" aria-hidden="true" />
              </div>
              <span className="text-base font-bold text-stone-900 tracking-tight">
                Original<span className="font-serif italic font-semibold text-teal-700 ml-0.5">Thinking</span>
              </span>
            </div>

            <nav aria-label="Footer" className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
              <a
                href="#why-original-thinking"
                className="text-sm font-medium text-stone-600 hover:text-teal-700 transition-colors"
              >
                Why It Matters
              </a>
              <a
                href="#how-it-works"
                className="text-sm font-medium text-stone-600 hover:text-teal-700 transition-colors"
              >
                How It Works
              </a>
              <a
                href="#github-setup"
                className="text-sm font-medium text-stone-600 hover:text-teal-700 transition-colors"
              >
                GitHub Setup
              </a>
              <a
                href="#privacy"
                className="text-sm font-medium text-stone-600 hover:text-teal-700 transition-colors"
              >
                Privacy Notice
              </a>
              <button
                type="button"
                onClick={onEnterStudio}
                className="text-sm font-semibold text-teal-700 hover:text-teal-800 transition-colors"
              >
                Open Studio
              </button>
            </nav>

            <p className="text-xs text-stone-500 text-center md:text-right">
              Static GitHub Pages App • 100% Client-Side
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};
