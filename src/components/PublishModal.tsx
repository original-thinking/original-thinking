import React, { useState, useRef } from 'react';
import {
  X, Send, CheckCircle2, AlertCircle, ExternalLink, RefreshCw,
  ShieldCheck, FileText, MessageSquare, Layers, Globe, Link2, Copy, Check, AlertTriangle, Images
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { PostData, AuthStatus, SocialPublishRecord, ArtifactRecord } from '../types';
import { generateLinkedInText, generateXThread, detectMarkdownSyntax } from '../utils/formatters';
import {
  renderXCarouselSlides,
  generateLinkedInCarouselPdf,
  downloadXCarouselZip,
  CarouselAspect,
} from '../utils/pdfGenerator';
import {
  GitHubUser, getStoredDraftsRepo, getStoredPublicRepo,
  parseOwnerAndRepo, publishDraftToPublicRepo
} from '../services/githubStorage';

interface PublishModalProps {
  post: PostData;
  isOpen: boolean;
  onClose: () => void;
  authStatus: AuthStatus;
  onConnect: (platform: 'linkedin' | 'x') => Promise<void>;
  onDisconnect: (platform: 'linkedin' | 'x') => Promise<void>;
  onRecordSocialPublish?: (record: SocialPublishRecord) => void;
  onRecordArtifact?: (artifact: ArtifactRecord) => void;
  githubUser?: GitHubUser | null;
  onUpdatePost?: (updated: Partial<PostData>) => void;
}

interface LaunchpadResults {
  mode: 'oauth-api' | 'web-intent';
  shareUrl?: string;
  movedFromPrivate?: boolean;
  linkedin?: {
    postUrl: string;
    offsiteUrl?: string;
    message: string;
    copyText?: string;
    assetDownloaded?: string;
    copiedToClipboard?: boolean;
  };
  x?: {
    postUrl: string;
    message: string;
    primaryText?: string;
    replyText?: string;
    assetDownloaded?: string;
    copiedToClipboard?: boolean;
  };
}

function buildXIntentTweet(post: PostData, shareUrl?: string): string {
  const hook = (post.polishedContent.split('\n\n')[0] || post.polishedContent).trim();
  const suffix = shareUrl
    ? `\n\n🔍 Toggle Polished vs. Raw Human Thinking:\n${shareUrl}`
    : '';
  const rawTags = post.tags?.length ? `\n\n${post.tags.slice(0, 3).join(' ')}` : '';
  const maxHookLen = shareUrl ? 190 : 240;
  const clippedHook = hook.length > maxHookLen ? `${hook.slice(0, maxHookLen - 3)}...` : hook;
  const combined = `${clippedHook}${suffix}`;
  if (combined.length + rawTags.length <= 275) {
    return `${combined}${rawTags}`;
  }
  return combined;
}

async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below if clipboard permission requires direct user gesture
  }
  return false;
}

export const PublishModal: React.FC<PublishModalProps> = ({
  post,
  isOpen,
  onClose,
  authStatus,
  onConnect,
  onDisconnect,
  onRecordSocialPublish,
  onRecordArtifact,
  githubUser,
  onUpdatePost,
}) => {
  const [targetLinkedIn, setTargetLinkedIn] = useState(true);
  const [targetX, setTargetX] = useState(true);
  const [linkedinFormat, setLinkedinFormat] = useState<'carousel' | 'text'>('carousel');
  const [xFormat, setXFormat] = useState<'thread' | 'carousel' | 'single'>('thread');
  const [xCarouselAspect, setXCarouselAspect] = useState<CarouselAspect>('4:5');
  const [alsoPublishPublicLink, setAlsoPublishPublicLink] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [isPublishing, setIsPublishing] = useState(false);
  const [publishProgress, setPublishProgress] = useState<string>('');
  const [publishError, setPublishError] = useState<string>('');
  const [results, setResults] = useState<LaunchpadResults | null>(null);
  const recordedIntentRef = useRef<{ linkedin?: boolean; x?: boolean }>({});

  if (!isOpen) return null;

  const hasLiveBackendCreds = Boolean(
    authStatus.config?.hasRealLinkedInCreds || authStatus.config?.hasRealXCreds
  );
  const isWebIntentMode = !hasLiveBackendCreds;

  const canUseLinkedIn = isWebIntentMode ? true : authStatus.linkedin.connected;
  const canUseX = isWebIntentMode ? true : authStatus.x.connected;
  const isLinkedInSelected = targetLinkedIn && canUseLinkedIn;
  const isXSelected = targetX && canUseX;

  const publicRepoFullName = getStoredPublicRepo();
  const draftsRepoFullName = getStoredDraftsRepo();
  const canPublishPublicLink = Boolean(githubUser && publicRepoFullName);

  // Warn only when publishing plain-text social posts (LinkedIn PDF Carousel does not need a warning)
  const linkedInTextToSend = generateLinkedInText(post, linkedinFormat === 'text');
  const xThreadPreview = generateXThread(post);
  const isSendingPlainLinkedInText = isLinkedInSelected && linkedinFormat === 'text';
  const isSendingXText = isXSelected;
  const xPreviewText =
    xFormat === 'thread'
      ? `${xThreadPreview.tweet1}\n${xThreadPreview.reply}`
      : xThreadPreview.tweet1;

  const plainSocialMarkdownWarnings = Array.from(
    new Set([
      ...(isSendingPlainLinkedInText ? detectMarkdownSyntax(linkedInTextToSend) : []),
      ...(isSendingXText ? detectMarkdownSyntax(xPreviewText) : []),
    ])
  );

  const triggerConfetti = () => {
    confetti({
      particleCount: 60,
      spread: 70,
      origin: { y: 0.7 },
    });
  };

  const handleCopyValue = async (key: string, text: string) => {
    await copyTextSafely(text);
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2000);
  };

  const recordIntentLaunchIfNeeded = (platform: 'linkedin' | 'x', url: string) => {
    if (recordedIntentRef.current[platform]) return;
    recordedIntentRef.current[platform] = true;
    onRecordSocialPublish?.({
      platform,
      format:
        platform === 'linkedin'
          ? linkedinFormat === 'carousel'
            ? 'PDF Carousel (Web Composer)'
            : 'Text Post (Web Composer)'
          : xFormat === 'carousel'
          ? '2-Image Carousel (Web Intent)'
          : xFormat === 'thread'
          ? '2-Tweet Thread (Web Intent)'
          : 'Single Tweet (Web Intent)',
      publishedAt: new Date().toISOString(),
      postUrl: url,
    });
  };

  const handlePublish = async () => {
    setIsPublishing(true);
    setResults(null);
    setPublishError('');
    recordedIntentRef.current = {};

    let generatedShareUrl = post.publicShareUrl;

    try {
      const publishResults: LaunchpadResults = {
        mode: isWebIntentMode ? 'web-intent' : 'oauth-api',
      };

      // 0. Publish to Public GitHub Repo first if enabled so link can be embedded in social posts
      if (canPublishPublicLink && alsoPublishPublicLink && githubUser) {
        const token = localStorage.getItem('ot_gh_token') || '';
        const publicTarget = parseOwnerAndRepo(publicRepoFullName, githubUser.login);
        const privateTarget = parseOwnerAndRepo(draftsRepoFullName, githubUser.login);

        if (token && publicTarget) {
          setPublishProgress(`Publishing post to ${publicRepoFullName} & creating share link...`);
          const pubRes = await publishDraftToPublicRepo({
            token,
            publicOwner: publicTarget.owner,
            publicRepo: publicTarget.repo,
            post,
            privateOwner: privateTarget?.owner,
            privateRepo: privateTarget?.repo,
            sourcePrivateSlug: post.id,
            removeFromPrivate: Boolean(
              privateTarget &&
                `${privateTarget.owner}/${privateTarget.repo}` !==
                  `${publicTarget.owner}/${publicTarget.repo}`
            ),
          });
          generatedShareUrl = pubRes.shareUrl;
          publishResults.shareUrl = pubRes.shareUrl;
          publishResults.movedFromPrivate = pubRes.removedFromPrivate;
          onUpdatePost?.({
            id: pubRes.slug,
            savedAt: new Date().toISOString(),
            publishedRepo: publicRepoFullName,
            publicShareUrl: pubRes.shareUrl,
          });
        }
      }

      const linkedInBase = generateLinkedInText(post, linkedinFormat === 'text');
      const linkedInText = generatedShareUrl
        ? `${linkedInBase}\n\n🔍 Toggle between Polished & Raw Human Thinking:\n${generatedShareUrl}`
        : linkedInBase;
      const xThread = generateXThread(post);

      // ------------------------------------------------------------------
      // BRANCH A: ZERO-BACKEND WEB INTENT & ASSET LAUNCHPAD (GitHub Pages)
      // ------------------------------------------------------------------
      if (isWebIntentMode) {
        const nowIso = new Date().toISOString();

        if (isLinkedInSelected) {
          let assetDownloaded: string | undefined;
          if (linkedinFormat === 'carousel') {
            setPublishProgress('Rendering & downloading LinkedIn PDF Carousel...');
            await generateLinkedInCarouselPdf(post);
            const safeId = (post.id || 'original-thinking').replace(/[^a-zA-Z0-9_-]/g, '-');
            assetDownloaded = `${safeId}-linkedin-toggle-carousel.pdf`;
            onRecordArtifact?.({
              type: 'linkedin-pdf',
              label: 'LinkedIn PDF Carousel (1080x1350)',
              generatedAt: nowIso,
            });
          } else {
            onRecordArtifact?.({
              type: 'linkedin-text',
              label: 'LinkedIn Text Post',
              generatedAt: nowIso,
            });
          }

          const copiedLinkedIn = await copyTextSafely(linkedInText);
          const linkedInIntentUrl = `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(
            linkedInText.slice(0, 2900)
          )}`;
          const linkedInOffsiteUrl = generatedShareUrl
            ? `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(generatedShareUrl)}`
            : undefined;

          publishResults.linkedin = {
            postUrl: linkedInIntentUrl,
            offsiteUrl: linkedInOffsiteUrl,
            copyText: linkedInText,
            assetDownloaded,
            copiedToClipboard: copiedLinkedIn,
            message:
              linkedinFormat === 'carousel'
                ? 'PDF Carousel downloaded & post caption ready — click Open LinkedIn Composer and attach your PDF.'
                : 'LinkedIn post copied & composer URL ready.',
          };
        }

        if (isXSelected) {
          let assetDownloaded: string | undefined;
          let xSlidesCount: number | undefined;
          if (xFormat === 'carousel') {
            setPublishProgress('Rendering & downloading 2-PNG X Carousel ZIP...');
            const slides = await downloadXCarouselZip(post, undefined, xCarouselAspect);
            xSlidesCount = slides.length;
            const safeId = (post.id || 'original-thinking').replace(/[^a-zA-Z0-9_-]/g, '-');
            assetDownloaded = `${safeId}-x-image-carousel.zip`;
            const dims = xCarouselAspect === '1:1' ? '1080x1080' : '1080x1350';
            onRecordArtifact?.({
              type: 'x-image-carousel',
              label: `X 2-Image Carousel (${xSlidesCount || 2} PNGs, ${dims})`,
              generatedAt: nowIso,
            });
          } else {
            onRecordArtifact?.({
              type: 'x-thread',
              label: xFormat === 'thread' ? 'X (Twitter) 2-Tweet Thread' : 'X (Twitter) Single Tweet',
              generatedAt: nowIso,
            });
          }

          const primaryTweet = buildXIntentTweet(post, generatedShareUrl);
          const xIntentUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(primaryTweet)}`;
          const replyText = xFormat === 'thread' ? xThread.reply : undefined;

          // If only X is selected and thread mode is active, copy Reply 2 immediately
          const copiedXReply =
            !isLinkedInSelected && replyText ? await copyTextSafely(replyText) : false;

          publishResults.x = {
            postUrl: xIntentUrl,
            primaryText: primaryTweet,
            replyText,
            assetDownloaded,
            copiedToClipboard: copiedXReply,
            message:
              xFormat === 'carousel'
                ? '2-Image PNG ZIP downloaded — open X composer and attach both slides.'
                : xFormat === 'thread'
                ? 'Tweet 1 intent ready — open X composer, post Tweet 1, then paste Reply 2.'
                : 'Single Tweet intent ready — click Open X Composer to publish.',
          };
        }

        setResults(publishResults);
        triggerConfetti();

        // Automatically open composer tab if only one social target was selected
        // (Avoids browser popup blockers blocking a second tab or post-async popups cleanly via explicit buttons below)
        if (publishResults.x && !publishResults.linkedin) {
          const opened = window.open(publishResults.x.postUrl, '_blank', 'noopener,noreferrer');
          if (opened) recordIntentLaunchIfNeeded('x', publishResults.x.postUrl);
        } else if (publishResults.linkedin && !publishResults.x) {
          const opened = window.open(publishResults.linkedin.postUrl, '_blank', 'noopener,noreferrer');
          if (opened) recordIntentLaunchIfNeeded('linkedin', publishResults.linkedin.postUrl);
        }

        return;
      }

      // ------------------------------------------------------------------
      // BRANCH B: BACKEND OAUTH API MODE (When real server credentials exist)
      // ------------------------------------------------------------------
      if (isLinkedInSelected) {
        setPublishProgress(
          linkedinFormat === 'carousel'
            ? 'Generating & uploading interactive PDF carousel to LinkedIn...'
            : 'Posting formatted text to LinkedIn feed...'
        );

        const res = await fetch('/api/publish/linkedin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: linkedInText,
            hasCarousel: linkedinFormat === 'carousel',
            title: post.title,
          }),
        });
        const data = await res.json();
        if (data.success) {
          publishResults.linkedin = {
            postUrl: data.postUrl,
            message: data.message,
          };
          onRecordSocialPublish?.({
            platform: 'linkedin',
            format: linkedinFormat === 'carousel' ? 'PDF Carousel' : 'Text Post',
            publishedAt: data.publishedAt || new Date().toISOString(),
            postUrl: data.postUrl,
          });
          if (linkedinFormat === 'carousel') {
            onRecordArtifact?.({
              type: 'linkedin-pdf',
              label: 'LinkedIn PDF Carousel (1080x1350)',
              generatedAt: data.publishedAt || new Date().toISOString(),
            });
          } else {
            onRecordArtifact?.({
              type: 'linkedin-text',
              label: 'LinkedIn Text Post',
              generatedAt: data.publishedAt || new Date().toISOString(),
            });
          }
        }
      }

      if (isXSelected) {
        let xSlidesCount: number | undefined;
        if (xFormat === 'carousel') {
          setPublishProgress('Rendering 2 PNG slides (Polished + Raw) for X...');
          const renderedXSlides = await renderXCarouselSlides(post, xCarouselAspect);
          xSlidesCount = renderedXSlides.length;
          setPublishProgress('Publishing 2-image carousel to X...');
        } else {
          setPublishProgress(
            xFormat === 'thread'
              ? 'Publishing Tweet 1 + Raw Brainstorm thread reply to X...'
              : 'Publishing hook tweet to X...'
          );
        }

        const res = await fetch('/api/publish/x', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tweet1: xThread.tweet1,
            reply: xFormat === 'thread' ? xThread.reply : undefined,
            hasImageCarousel: xFormat === 'carousel',
            slideCount: xSlidesCount,
            aspect: xFormat === 'carousel' ? xCarouselAspect : undefined,
          }),
        });
        const data = await res.json();
        if (data.success) {
          publishResults.x = {
            postUrl: data.postUrl,
            message: data.message,
          };
          onRecordSocialPublish?.({
            platform: 'x',
            format:
              xFormat === 'carousel'
                ? '2-Image Carousel'
                : xFormat === 'thread'
                ? '2-Tweet Thread'
                : 'Single Tweet',
            publishedAt: data.publishedAt || new Date().toISOString(),
            postUrl: data.postUrl,
          });
          if (xFormat === 'carousel') {
            const dims = xCarouselAspect === '1:1' ? '1080x1080' : '1080x1350';
            onRecordArtifact?.({
              type: 'x-image-carousel',
              label: `X 2-Image Carousel (${xSlidesCount || 2} PNGs, ${dims})`,
              generatedAt: data.publishedAt || new Date().toISOString(),
            });
          } else {
            onRecordArtifact?.({
              type: 'x-thread',
              label: xFormat === 'thread' ? 'X (Twitter) 2-Tweet Thread' : 'X (Twitter) Single Tweet',
              generatedAt: data.publishedAt || new Date().toISOString(),
            });
          }
        }
      }

      setResults(publishResults);
      triggerConfetti();
    } catch (err: any) {
      console.error('Publishing error:', err);
      setPublishError(err?.message || 'Publishing failed. Please check your configuration.');
    } finally {
      setIsPublishing(false);
      setPublishProgress('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-6 bg-stone-950/60 backdrop-blur-sm animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="publish-modal-title"
    >
      <div className="w-full max-w-2xl bg-white border border-stone-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-stone-200 flex items-center justify-between gap-2 bg-[#F4F1EA]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-teal-700 text-white shadow-sm shrink-0">
              <Send className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 id="publish-modal-title" className="font-bold text-sm sm:text-base text-stone-900 truncate">
                {isWebIntentMode ? '1-Click Post & Web Intent Launchpad' : '1-Click Direct Publishing'}
              </h3>
              <p className="text-[11px] sm:text-xs text-stone-600 truncate">
                {isWebIntentMode
                  ? 'Zero-backend publishing via X & LinkedIn pre-filled composers + instant asset download'
                  : 'Post directly to LinkedIn & X using connected OAuth accounts'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close 1-Click Direct Publishing modal"
            className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-200/70 transition shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          {/* Mode Explainer Banner */}
          {isWebIntentMode ? (
            <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-200 text-xs text-stone-700 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <span className="font-bold text-stone-900">Zero-Backend Web Intent &amp; Composer Mode (GitHub Pages Ready)</span>
                <p className="text-stone-600 leading-relaxed">
                  No server or OAuth tokens required: X opens <code className="text-teal-800 bg-white px-1 py-0.5 rounded border border-teal-200 text-[11px]">x.com/intent/tweet</code> pre-filled with your post &amp; public link. LinkedIn copies your post to clipboard, auto-downloads any PDF carousel, and launches LinkedIn&apos;s composer (paste with <code className="text-stone-800 bg-white px-1 py-0.5 rounded border border-stone-200 text-[11px]">⌘V / Ctrl+V</code> if mobile strips URL pre-fill).
                </p>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-200 text-xs text-stone-700 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <span className="font-bold text-stone-900">Single Sign-On &amp; Direct Publishing:</span>
                <p className="text-stone-600 mt-0.5 leading-relaxed">
                  Signing in with your LinkedIn or X account grants posting permissions (<code className="text-amber-800 bg-white px-1 py-0.5 rounded border border-teal-200 text-[11px]">w_member_social</code> and <code className="text-teal-800 bg-white px-1 py-0.5 rounded border border-teal-200 text-[11px]">tweet.write</code>) for direct server-side posting.
                </p>
              </div>
            </div>
          )}

          {/* CONNECTED ACCOUNTS GRID (only shown when live OAuth backend credentials are active) */}
          {!isWebIntentMode && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* LinkedIn Account Card */}
              <div className="p-4 rounded-xl bg-[#FCFBF8] border border-stone-200 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-linkedin-blue flex items-center justify-center font-bold text-white text-xs">
                      in
                    </span>
                    <div>
                      <h4 className="text-xs font-bold text-stone-900">LinkedIn</h4>
                      <p className="text-[10px] text-stone-500">
                        {authStatus.linkedin.connected ? 'Account Connected' : 'Not Connected'}
                      </p>
                    </div>
                  </div>
                  {authStatus.linkedin.connected ? (
                    <span className="flex items-center gap-1 text-[11px] text-teal-700 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> Connected
                    </span>
                  ) : (
                    <span className="text-[11px] text-stone-500">Ready</span>
                  )}
                </div>

                {authStatus.linkedin.connected ? (
                  <div className="pt-2 border-t border-stone-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <img
                        src={authStatus.linkedin.avatar}
                        alt={authStatus.linkedin.name}
                        className="w-6 h-6 rounded-full object-cover"
                      />
                      <span className="text-xs text-stone-800 font-medium truncate max-w-[120px]">
                        {authStatus.linkedin.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDisconnect('linkedin')}
                      className="text-[11px] font-semibold text-red-700 hover:underline"
                    >
                      Disconnect
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onConnect('linkedin')}
                    className="w-full py-2 rounded-lg bg-linkedin-blue hover:bg-linkedin-hover text-white text-xs font-semibold transition flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <span>Connect LinkedIn</span>
                  </button>
                )}
              </div>

              {/* X (Twitter) Account Card */}
              <div className="p-4 rounded-xl bg-[#FCFBF8] border border-stone-200 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-stone-900 flex items-center justify-center font-bold text-white text-xs">
                      𝕏
                    </span>
                    <div>
                      <h4 className="text-xs font-bold text-stone-900">X (Twitter)</h4>
                      <p className="text-[10px] text-stone-500">
                        {authStatus.x.connected ? 'Account Connected' : 'Not Connected'}
                      </p>
                    </div>
                  </div>
                  {authStatus.x.connected ? (
                    <span className="flex items-center gap-1 text-[11px] text-teal-700 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> Connected
                    </span>
                  ) : (
                    <span className="text-[11px] text-stone-500">Ready</span>
                  )}
                </div>

                {authStatus.x.connected ? (
                  <div className="pt-2 border-t border-stone-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <img
                        src={authStatus.x.avatar}
                        alt={authStatus.x.name}
                        className="w-6 h-6 rounded-full object-cover"
                      />
                      <span className="text-xs text-stone-800 font-medium truncate max-w-[120px]">
                        {authStatus.x.handle}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDisconnect('x')}
                      className="text-[11px] font-semibold text-red-700 hover:underline"
                    >
                      Disconnect
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onConnect('x')}
                    className="w-full py-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold transition flex items-center justify-center gap-1.5"
                  >
                    <span>Connect X</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* PUBLISHING OPTIONS */}
          <div className="space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Publishing Configuration
            </h4>

            {/* LinkedIn Options */}
            <div
              className={`p-4 rounded-xl border transition ${
                isLinkedInSelected
                  ? 'bg-[#FCFBF8] border-blue-300'
                  : 'bg-[#F4F1EA]/60 border-stone-200 opacity-65'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <label className="flex items-center gap-2 text-xs font-bold text-stone-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isLinkedInSelected}
                    disabled={!canUseLinkedIn}
                    onChange={(e) => setTargetLinkedIn(e.target.checked)}
                    className="w-4 h-4 rounded text-linkedin-blue focus:ring-blue-500 bg-white border-stone-300"
                  />
                  <span>Publish to LinkedIn</span>
                </label>
                <span className="text-[11px] text-linkedin-blue font-mono font-semibold">
                  {linkedinFormat === 'carousel' ? 'PDF Carousel + Caption' : 'Text Fold'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  disabled={!isLinkedInSelected}
                  onClick={() => setLinkedinFormat('carousel')}
                  className={`p-2.5 rounded-lg border text-left transition ${
                    linkedinFormat === 'carousel'
                      ? 'bg-blue-50 border-blue-400 text-blue-950'
                      : 'bg-white border-stone-200 text-stone-600'
                  }`}
                >
                  <p className="font-semibold flex items-center gap-1 text-[11px]">
                    <FileText className="w-3.5 h-3.5 text-linkedin-blue" aria-hidden="true" /> PDF Carousel (Recommended)
                  </p>
                  <p className="text-[10px] text-stone-500 mt-1">
                    {isWebIntentMode
                      ? 'Downloads PDF & opens LinkedIn composer with caption'
                      : 'Readers click arrows in feed to flip between polished & raw'}
                  </p>
                </button>

                <button
                  type="button"
                  disabled={!isLinkedInSelected}
                  onClick={() => setLinkedinFormat('text')}
                  className={`p-2.5 rounded-lg border text-left transition ${
                    linkedinFormat === 'text'
                      ? 'bg-blue-50 border-blue-400 text-blue-950'
                      : 'bg-white border-stone-200 text-stone-600'
                  }`}
                >
                  <p className="font-semibold flex items-center gap-1 text-[11px]">
                    <Layers className="w-3.5 h-3.5 text-linkedin-blue" aria-hidden="true" /> Structured Text Post
                  </p>
                  <p className="text-[10px] text-stone-500 mt-1">
                    Raw thinking placed under &ldquo;...see more&rdquo; fold
                  </p>
                </button>
              </div>
            </div>

            {/* X (Twitter) Options */}
            <div
              className={`p-4 rounded-xl border transition ${
                isXSelected
                  ? 'bg-[#FCFBF8] border-stone-400'
                  : 'bg-[#F4F1EA]/60 border-stone-200 opacity-65'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <label className="flex items-center gap-2 text-xs font-bold text-stone-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isXSelected}
                    disabled={!canUseX}
                    onChange={(e) => setTargetX(e.target.checked)}
                    className="w-4 h-4 rounded text-stone-900 focus:ring-stone-700 bg-white border-stone-300"
                  />
                  <span>Publish to X (Twitter)</span>
                </label>
                <span className="text-[11px] text-stone-700 font-mono font-semibold">
                  {xFormat === 'thread'
                    ? '2-Tweet Thread'
                    : xFormat === 'carousel'
                    ? `Image Carousel (${xCarouselAspect})`
                    : 'Single Tweet'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <button
                  type="button"
                  disabled={!isXSelected}
                  onClick={() => setXFormat('thread')}
                  className={`p-2.5 rounded-lg border text-left transition ${
                    xFormat === 'thread'
                      ? 'bg-stone-100 border-stone-900 text-stone-950'
                      : 'bg-white border-stone-200 text-stone-600'
                  }`}
                >
                  <p className="font-semibold flex items-center gap-1 text-[11px]">
                    <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" /> 2-Tweet Thread
                  </p>
                  <p className="text-[10px] text-stone-500 mt-1">
                    {isWebIntentMode
                      ? 'Pre-fills Tweet 1 intent + 1-click Copy Reply 2'
                      : 'Tweet 1: Polished Hook • Tweet 2: Raw Brainstorm'}
                  </p>
                </button>

                <button
                  type="button"
                  disabled={!isXSelected}
                  onClick={() => setXFormat('carousel')}
                  className={`p-2.5 rounded-lg border text-left transition ${
                    xFormat === 'carousel'
                      ? 'bg-stone-100 border-stone-900 text-stone-950'
                      : 'bg-white border-stone-200 text-stone-600'
                  }`}
                >
                  <p className="font-semibold flex items-center gap-1 text-[11px]">
                    <Images className="w-3.5 h-3.5" aria-hidden="true" /> 2-Image Carousel
                  </p>
                  <p className="text-[10px] text-stone-500 mt-1">
                    {isWebIntentMode
                      ? 'Downloads 2 PNGs (.zip) + pre-fills tweet intent'
                      : 'Slide 1: Polished • Slide 2: Raw Thinking'}
                  </p>
                </button>

                <button
                  type="button"
                  disabled={!isXSelected}
                  onClick={() => setXFormat('single')}
                  className={`p-2.5 rounded-lg border text-left transition ${
                    xFormat === 'single'
                      ? 'bg-stone-100 border-stone-900 text-stone-950'
                      : 'bg-white border-stone-200 text-stone-600'
                  }`}
                >
                  <p className="font-semibold flex items-center gap-1 text-[11px]">
                    <span>𝕏</span> Single Tweet
                  </p>
                  <p className="text-[10px] text-stone-500 mt-1">
                    Opens X intent with concise takeaway + share URL
                  </p>
                </button>
              </div>

              {xFormat === 'carousel' && (
                <div className="mt-2.5 pt-2.5 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="text-stone-600">
                    2 images render side-by-side (~7:8) in the X feed &amp; swipe full-screen when tapped.
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={!isXSelected}
                      onClick={() => setXCarouselAspect('4:5')}
                      className={`px-2 py-0.5 rounded border font-semibold transition ${
                        xCarouselAspect === '4:5'
                          ? 'bg-stone-900 text-white border-stone-900'
                          : 'bg-white text-stone-700 border-stone-200'
                      }`}
                    >
                      4:5 Portrait
                    </button>
                    <button
                      type="button"
                      disabled={!isXSelected}
                      onClick={() => setXCarouselAspect('1:1')}
                      className={`px-2 py-0.5 rounded border font-semibold transition ${
                        xCarouselAspect === '1:1'
                          ? 'bg-stone-900 text-white border-stone-900'
                          : 'bg-white text-stone-700 border-stone-200'
                      }`}
                    >
                      1:1 Square
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Public GitHub Repo Share Link Option */}
            <div
              className={`p-4 rounded-xl border transition ${
                canPublishPublicLink && alsoPublishPublicLink
                  ? 'bg-teal-50 border-teal-300'
                  : 'bg-[#FCFBF8] border-stone-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <label className="flex items-start gap-2 text-xs font-bold text-stone-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={canPublishPublicLink && alsoPublishPublicLink}
                    disabled={!canPublishPublicLink}
                    onChange={(e) => setAlsoPublishPublicLink(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded text-teal-700 focus:ring-teal-600 bg-white border-stone-300"
                  />
                  <div>
                    <span className="flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                      Move to Public Repo &amp; Embed Shareable Link
                    </span>
                    <p className="text-[11px] font-normal text-stone-600 mt-0.5">
                      {canPublishPublicLink
                        ? `Publishes to ${publicRepoFullName} first and embeds the public toggle link automatically inside your X & LinkedIn posts.`
                        : 'Configure a Public Published Repo in your GitHub Account bubble to automatically include zero-login toggle links.'}
                    </p>
                  </div>
                </label>
              </div>
            </div>
          </div>

          {plainSocialMarkdownWarnings.length > 0 && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-bold text-amber-900">
                  Rich text / Markdown may not render in plain social feed text
                </p>
                <p className="text-amber-900/90 leading-relaxed">
                  Detected {plainSocialMarkdownWarnings.join(', ')}. Standard{' '}
                  {isSendingPlainLinkedInText && isSendingXText
                    ? 'LinkedIn text posts and X posts'
                    : isSendingPlainLinkedInText
                    ? 'LinkedIn text posts'
                    : 'X posts'}{' '}
                  render plain text only, so Markdown syntax will appear literally. You can still launch as-is or rely on the rendered <strong>PDF / PNG Carousel</strong> visuals.
                </p>
              </div>
            </div>
          )}

          {publishError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" aria-hidden="true" />
              <span>{publishError}</span>
            </div>
          )}

          {/* Results / Web Intent Launchpad Card */}
          {results && (
            <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 text-teal-950 text-xs space-y-3 animate-fadeIn">
              <p className="font-bold flex items-center gap-1.5 text-teal-800">
                <CheckCircle2 className="w-4 h-4 text-teal-700" aria-hidden="true" />{' '}
                {results.mode === 'web-intent'
                  ? 'Assets Prepared & Composers Ready!'
                  : 'Published Successfully!'}
              </p>

              {results.shareUrl && (
                <div className="p-2.5 rounded-lg bg-white border border-teal-200 space-y-1.5">
                  <p className="text-[11px] font-semibold text-teal-800 flex items-center gap-1">
                    <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Public Share Link {results.movedFromPrivate ? '(Moved from Private Drafts)' : ''}:
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      aria-label="Published public share link"
                      type="text"
                      readOnly
                      value={results.shareUrl}
                      className="flex-1 text-[11px] font-mono bg-[#FCFBF8] border border-stone-200 rounded px-2 py-1 text-stone-800 min-w-0"
                    />
                    <button
                      type="button"
                      onClick={() => handleCopyValue('shareUrl', results.shareUrl!)}
                      className="px-2.5 py-1 rounded bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                    >
                      {copiedKey === 'shareUrl' ? (
                        <Check className="w-3 h-3" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3 h-3" aria-hidden="true" />
                      )}
                      <span>{copiedKey === 'shareUrl' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
              )}

              {results.mode === 'web-intent' ? (
                <div className="space-y-2.5">
                  {results.linkedin && (
                    <div className="p-3 rounded-lg bg-white border border-blue-200 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded bg-linkedin-blue text-white font-bold text-[10px] flex items-center justify-center">
                            in
                          </span>
                          <span className="font-bold text-stone-900">LinkedIn Composer</span>
                          {results.linkedin.assetDownloaded && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
                              ✓ {results.linkedin.assetDownloaded}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {results.linkedin.copyText && (
                            <button
                              type="button"
                              onClick={() => handleCopyValue('liText', results.linkedin!.copyText!)}
                              className="px-2.5 py-1.5 rounded-lg border border-stone-200 bg-[#FCFBF8] hover:bg-stone-100 text-stone-700 text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              {copiedKey === 'liText' ? (
                                <Check className="w-3 h-3 text-teal-700" aria-hidden="true" />
                              ) : (
                                <Copy className="w-3 h-3" aria-hidden="true" />
                              )}
                              <span>
                                {copiedKey === 'liText'
                                  ? 'Copied'
                                  : results.linkedin.copiedToClipboard
                                  ? 'Copied ✓'
                                  : 'Copy Caption'}
                              </span>
                            </button>
                          )}
                          <a
                            href={results.linkedin.postUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                              recordIntentLaunchIfNeeded('linkedin', results.linkedin!.postUrl)
                            }
                            className="px-3 py-1.5 rounded-lg bg-linkedin-blue hover:bg-linkedin-hover text-white text-[11px] font-bold inline-flex items-center gap-1 shadow-sm"
                          >
                            <span>Open LinkedIn</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        </div>
                      </div>
                      <p className="text-[11px] text-stone-600">{results.linkedin.message}</p>
                      {results.linkedin.offsiteUrl && (
                        <div className="pt-1 flex items-center justify-between text-[11px] text-stone-500 border-t border-stone-100">
                          <span>Mobile / Link-card fallback:</span>
                          <a
                            href={results.linkedin.offsiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                              recordIntentLaunchIfNeeded('linkedin', results.linkedin!.offsiteUrl!)
                            }
                            className="text-linkedin-blue font-semibold hover:underline inline-flex items-center gap-1"
                          >
                            <span>Share Offsite Card</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        </div>
                      )}
                    </div>
                  )}

                  {results.x && (
                    <div className="p-3 rounded-lg bg-white border border-stone-300 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded bg-stone-900 text-white font-bold text-[10px] flex items-center justify-center">
                            𝕏
                          </span>
                          <span className="font-bold text-stone-900">X (Twitter) Intent</span>
                          {results.x.assetDownloaded && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-stone-100 text-stone-800 border border-stone-200">
                              ✓ {results.x.assetDownloaded}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {results.x.replyText && (
                            <button
                              type="button"
                              onClick={() => handleCopyValue('xReply', results.x!.replyText!)}
                              className="px-2.5 py-1.5 rounded-lg border border-stone-200 bg-[#FCFBF8] hover:bg-stone-100 text-stone-700 text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              {copiedKey === 'xReply' ? (
                                <Check className="w-3 h-3 text-teal-700" aria-hidden="true" />
                              ) : (
                                <Copy className="w-3 h-3" aria-hidden="true" />
                              )}
                              <span>
                                {copiedKey === 'xReply'
                                  ? 'Reply Copied'
                                  : results.x.copiedToClipboard
                                  ? 'Reply Copied ✓'
                                  : 'Copy Reply 2'}
                              </span>
                            </button>
                          )}
                          {!results.x.replyText && results.x.primaryText && (
                            <button
                              type="button"
                              onClick={() => handleCopyValue('xPrimary', results.x!.primaryText!)}
                              className="px-2.5 py-1.5 rounded-lg border border-stone-200 bg-[#FCFBF8] hover:bg-stone-100 text-stone-700 text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              {copiedKey === 'xPrimary' ? (
                                <Check className="w-3 h-3 text-teal-700" aria-hidden="true" />
                              ) : (
                                <Copy className="w-3 h-3" aria-hidden="true" />
                              )}
                              <span>{copiedKey === 'xPrimary' ? 'Copied' : 'Copy Tweet'}</span>
                            </button>
                          )}
                          <a
                            href={results.x.postUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => recordIntentLaunchIfNeeded('x', results.x!.postUrl)}
                            className="px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-[11px] font-bold inline-flex items-center gap-1 shadow-sm"
                          >
                            <span>Open X Intent</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        </div>
                      </div>
                      <p className="text-[11px] text-stone-600">{results.x.message}</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5 pt-1">
                  {results.linkedin && (
                    <div className="flex items-center justify-between">
                      <span>LinkedIn: {results.linkedin.message}</span>
                      <a
                        href={results.linkedin.postUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-linkedin-blue hover:underline flex items-center gap-1 font-semibold"
                      >
                        View Post <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </div>
                  )}
                  {results.x && (
                    <div className="flex items-center justify-between">
                      <span>X: {results.x.message}</span>
                      <a
                        href={results.x.postUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-teal-700 hover:underline flex items-center gap-1 font-semibold"
                      >
                        View Tweet <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Progress Indicator */}
          {isPublishing && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-3 text-xs text-amber-900">
              <RefreshCw className="w-4 h-4 animate-spin text-amber-700" aria-hidden="true" />
              <span>{publishProgress}</span>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-stone-200 bg-[#F4F1EA] flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-stone-600 hover:text-stone-900 transition"
          >
            Close
          </button>

          <button
            type="button"
            onClick={handlePublish}
            disabled={
              isPublishing ||
              (!isLinkedInSelected &&
                !isXSelected &&
                !(canPublishPublicLink && alsoPublishPublicLink))
            }
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs sm:text-sm shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>
              {isPublishing
                ? isWebIntentMode
                  ? 'Preparing...'
                  : 'Publishing...'
                : isWebIntentMode
                ? 'Prepare & Launch Composers'
                : 'Publish Now (1-Click)'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
