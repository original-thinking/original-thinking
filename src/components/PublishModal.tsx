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
  loadSavedCarouselStyle,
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

const URL_IN_TEXT_REGEX = /(?:https?:\/\/[^\s)]+|\?u=[^&\s]+&repo=[^&\s]+(?:&post=[^&\s]+)?)/gi;

function extractUrlsFromText(text: string): string[] {
  const matches = text.match(URL_IN_TEXT_REGEX) || [];
  return Array.from(new Set(matches.map((u) => u.trim())));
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
    // Ignore permission issues if not inside synchronous gesture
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
  const [activePlatform, setActivePlatform] = useState<'linkedin' | 'x'>('linkedin');
  const [linkedinFormat, setLinkedinFormat] = useState<'carousel' | 'text'>('carousel');
  const [xFormat, setXFormat] = useState<'thread' | 'carousel' | 'single'>('thread');
  const [xCarouselAspect, setXCarouselAspect] = useState<CarouselAspect>('4:5');

  // Must be explicitly chosen by the user — never auto-publish publicly behind the scenes
  const [alsoPublishPublicLink, setAlsoPublishPublicLink] = useState(false);
  const [embedShareUrl, setEmbedShareUrl] = useState<boolean>(() => Boolean(post.publicShareUrl));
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

  const isLinkedInConnected = isWebIntentMode ? true : authStatus.linkedin.connected;
  const isXConnected = isWebIntentMode ? true : authStatus.x.connected;

  const publicRepoFullName = getStoredPublicRepo();
  const draftsRepoFullName = getStoredDraftsRepo();
  const canPublishPublicLink = Boolean(githubUser && publicRepoFullName);
  const isPublicPublishSelected = Boolean(canPublishPublicLink && alsoPublishPublicLink);

  const effectiveExistingShareUrl = results?.shareUrl || post.publicShareUrl;

  // Build preview payloads for URL & Markdown inspection
  const linkedInBaseText = generateLinkedInText(post, linkedinFormat === 'text');
  const previewShareUrl = isPublicPublishSelected || embedShareUrl ? effectiveExistingShareUrl : undefined;

  const linkedInPreviewText =
    previewShareUrl && embedShareUrl
      ? `${linkedInBaseText}\n\n🔍 Toggle between Polished & Raw Human Thinking:\n${previewShareUrl}`
      : linkedInBaseText;

  const xThreadPreview = generateXThread(post);
  const xPrimaryPreviewText = buildXIntentTweet(post, embedShareUrl ? previewShareUrl : undefined);
  const xFullPreviewText =
    xFormat === 'thread'
      ? `${xPrimaryPreviewText}\n${xThreadPreview.reply}`
      : xPrimaryPreviewText;

  const activePostText = activePlatform === 'linkedin' ? linkedInPreviewText : xFullPreviewText;
  const detectedUrlsInActivePost = extractUrlsFromText(activePostText);

  // Show warning whenever the active post shares (or is configured to share) a URL in text
  // AND explicit "Publish to Public Repo" is NOT selected
  const needsPublicPublishWarning =
    !isPublicPublishSelected && (detectedUrlsInActivePost.length > 0 || embedShareUrl);

  // Markdown formatting warning (for plain-text feeds)
  const plainSocialMarkdownWarnings =
    activePlatform === 'linkedin' && isLinkedInConnected && linkedinFormat === 'text'
      ? detectMarkdownSyntax(linkedInPreviewText)
      : activePlatform === 'x' && isXConnected
      ? detectMarkdownSyntax(xFullPreviewText)
      : [];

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

  const ensurePublicRepoPublishedIfSelected = async (): Promise<{
    shareUrl?: string;
    movedFromPrivate?: boolean;
  }> => {
    if (!isPublicPublishSelected || !githubUser) {
      return { shareUrl: effectiveExistingShareUrl };
    }
    const token = localStorage.getItem('ot_gh_token') || '';
    const publicTarget = parseOwnerAndRepo(publicRepoFullName, githubUser.login);
    const privateTarget = parseOwnerAndRepo(draftsRepoFullName, githubUser.login);

    if (!token || !publicTarget) {
      return { shareUrl: effectiveExistingShareUrl };
    }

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

    onUpdatePost?.({
      id: pubRes.slug,
      savedAt: new Date().toISOString(),
      publishedRepo: publicRepoFullName,
      publicShareUrl: pubRes.shareUrl,
    });

    return {
      shareUrl: pubRes.shareUrl,
      movedFromPrivate: pubRes.removedFromPrivate,
    };
  };

  const handlePublishLinkedIn = async () => {
    setIsPublishing(true);
    setPublishError('');
    recordedIntentRef.current.linkedin = false;

    try {
      const publicOutcome = await ensurePublicRepoPublishedIfSelected();
      const shareUrlToEmbed = embedShareUrl ? publicOutcome.shareUrl : undefined;

      const linkedInBase = generateLinkedInText(post, linkedinFormat === 'text');
      const linkedInText = shareUrlToEmbed
        ? `${linkedInBase}\n\n🔍 Toggle between Polished & Raw Human Thinking:\n${shareUrlToEmbed}`
        : linkedInBase;

      if (isWebIntentMode) {
        const nowIso = new Date().toISOString();
        let assetDownloaded: string | undefined;

        if (linkedinFormat === 'carousel') {
          setPublishProgress('Rendering & downloading LinkedIn PDF Carousel...');
          await generateLinkedInCarouselPdf(post, undefined, loadSavedCarouselStyle());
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
        const linkedInOffsiteUrl = shareUrlToEmbed
          ? `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrlToEmbed)}`
          : undefined;

        const linkedinResult = {
          postUrl: linkedInIntentUrl,
          offsiteUrl: linkedInOffsiteUrl,
          copyText: linkedInText,
          assetDownloaded,
          copiedToClipboard: copiedLinkedIn,
          message:
            linkedinFormat === 'carousel'
              ? 'PDF Carousel downloaded & post caption ready — attach your PDF inside LinkedIn.'
              : 'LinkedIn post copied & composer URL ready.',
        };

        setResults((prev) => ({
          mode: 'web-intent',
          shareUrl: publicOutcome.shareUrl ?? prev?.shareUrl,
          movedFromPrivate: publicOutcome.movedFromPrivate ?? prev?.movedFromPrivate,
          x: prev?.x,
          linkedin: linkedinResult,
        }));
        triggerConfetti();

        const opened = window.open(linkedInIntentUrl, '_blank', 'noopener,noreferrer');
        if (opened) recordIntentLaunchIfNeeded('linkedin', linkedInIntentUrl);
        return;
      }

      // Live OAuth API mode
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
      if (!res.ok || !data.success) {
        throw new Error(data?.error || 'LinkedIn publish failed');
      }

      onRecordSocialPublish?.({
        platform: 'linkedin',
        format: linkedinFormat === 'carousel' ? 'PDF Carousel' : 'Text Post',
        publishedAt: data.publishedAt || new Date().toISOString(),
        postUrl: data.postUrl,
      });
      onRecordArtifact?.({
        type: linkedinFormat === 'carousel' ? 'linkedin-pdf' : 'linkedin-text',
        label: linkedinFormat === 'carousel' ? 'LinkedIn PDF Carousel (1080x1350)' : 'LinkedIn Text Post',
        generatedAt: data.publishedAt || new Date().toISOString(),
      });

      setResults((prev) => ({
        mode: 'oauth-api',
        shareUrl: publicOutcome.shareUrl ?? prev?.shareUrl,
        movedFromPrivate: publicOutcome.movedFromPrivate ?? prev?.movedFromPrivate,
        x: prev?.x,
        linkedin: {
          postUrl: data.postUrl,
          message: data.message,
        },
      }));
      triggerConfetti();
    } catch (err: any) {
      console.error('LinkedIn publishing error:', err);
      setPublishError(err?.message || 'LinkedIn publishing failed. Please check your configuration.');
    } finally {
      setIsPublishing(false);
      setPublishProgress('');
    }
  };

  const handlePublishX = async () => {
    setIsPublishing(true);
    setPublishError('');
    recordedIntentRef.current.x = false;

    try {
      const publicOutcome = await ensurePublicRepoPublishedIfSelected();
      const shareUrlToEmbed = embedShareUrl ? publicOutcome.shareUrl : undefined;
      const xThread = generateXThread(post);

      if (isWebIntentMode) {
        const nowIso = new Date().toISOString();
        let assetDownloaded: string | undefined;
        let xSlidesCount: number | undefined;

        if (xFormat === 'carousel') {
          setPublishProgress('Rendering & downloading 2-PNG X Carousel ZIP...');
          const slides = await downloadXCarouselZip(
            post,
            undefined,
            xCarouselAspect,
            loadSavedCarouselStyle()
          );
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

        const primaryTweet = buildXIntentTweet(post, shareUrlToEmbed);
        const xIntentUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(primaryTweet)}`;
        const replyText = xFormat === 'thread' ? xThread.reply : undefined;
        const copiedXReply = replyText ? await copyTextSafely(replyText) : false;

        const xResult = {
          postUrl: xIntentUrl,
          primaryText: primaryTweet,
          replyText,
          assetDownloaded,
          copiedToClipboard: copiedXReply,
          message:
            xFormat === 'carousel'
              ? '2-Image PNG ZIP downloaded — open X composer and attach both slides.'
              : xFormat === 'thread'
              ? 'Tweet 1 intent ready — post Tweet 1, then paste Reply 2.'
              : 'Single Tweet intent ready to publish on X.',
        };

        setResults((prev) => ({
          mode: 'web-intent',
          shareUrl: publicOutcome.shareUrl ?? prev?.shareUrl,
          movedFromPrivate: publicOutcome.movedFromPrivate ?? prev?.movedFromPrivate,
          linkedin: prev?.linkedin,
          x: xResult,
        }));
        triggerConfetti();

        const opened = window.open(xIntentUrl, '_blank', 'noopener,noreferrer');
        if (opened) recordIntentLaunchIfNeeded('x', xIntentUrl);
        return;
      }

      // Live OAuth API mode
      let xSlidesCount: number | undefined;
      if (xFormat === 'carousel') {
        setPublishProgress('Rendering 2 PNG slides (Polished + Raw) for X...');
        const renderedXSlides = await renderXCarouselSlides(
          post,
          xCarouselAspect,
          loadSavedCarouselStyle()
        );
        xSlidesCount = renderedXSlides.length;
        setPublishProgress('Publishing 2-image carousel to X...');
      } else {
        setPublishProgress(
          xFormat === 'thread'
            ? 'Publishing Tweet 1 + Raw Brainstorm thread reply to X...'
            : 'Publishing hook tweet to X...'
        );
      }

      const tweetToSend = buildXIntentTweet(post, shareUrlToEmbed);
      const res = await fetch('/api/publish/x', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tweet1: tweetToSend,
          reply: xFormat === 'thread' ? xThread.reply : undefined,
          hasImageCarousel: xFormat === 'carousel',
          slideCount: xSlidesCount,
          aspect: xFormat === 'carousel' ? xCarouselAspect : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data?.error || 'X publish failed');
      }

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

      setResults((prev) => ({
        mode: 'oauth-api',
        shareUrl: publicOutcome.shareUrl ?? prev?.shareUrl,
        movedFromPrivate: publicOutcome.movedFromPrivate ?? prev?.movedFromPrivate,
        linkedin: prev?.linkedin,
        x: {
          postUrl: data.postUrl,
          message: data.message,
        },
      }));
      triggerConfetti();
    } catch (err: any) {
      console.error('X publishing error:', err);
      setPublishError(err?.message || 'X publishing failed. Please check your configuration.');
    } finally {
      setIsPublishing(false);
      setPublishProgress('');
    }
  };

  const activePlatformDisabled =
    isPublishing ||
    (activePlatform === 'linkedin' ? !isLinkedInConnected : !isXConnected);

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
                  ? 'Publish separately to LinkedIn or X via zero-backend composers'
                  : 'Post directly to LinkedIn or X using connected OAuth accounts'}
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

        {/* PLATFORM TAB SWITCHER */}
        <div className="px-4 sm:px-6 py-2.5 bg-[#FCFBF8] border-b border-stone-200">
          <div
            role="tablist"
            aria-label="Choose social publishing platform"
            className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F4F1EA] border border-stone-200"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activePlatform === 'linkedin'}
              onClick={() => {
                setActivePlatform('linkedin');
                setPublishError('');
              }}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition ${
                activePlatform === 'linkedin'
                  ? 'bg-white text-linkedin-blue shadow-sm border border-blue-200'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <span className="w-5 h-5 rounded bg-linkedin-blue text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                in
              </span>
              <span>LinkedIn</span>
              {results?.linkedin && (
                <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activePlatform === 'x'}
              onClick={() => {
                setActivePlatform('x');
                setPublishError('');
              }}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition ${
                activePlatform === 'x'
                  ? 'bg-white text-stone-950 shadow-sm border border-stone-300'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <span className="w-5 h-5 rounded bg-stone-900 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                𝕏
              </span>
              <span>X (Twitter)</span>
              {results?.x && (
                <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Modal Tab Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {/* Mode Info Banner */}
          {isWebIntentMode ? (
            <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-200 text-xs text-stone-700 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-stone-600 leading-relaxed">
                {activePlatform === 'linkedin' ? (
                  <>
                    <strong className="text-stone-900">LinkedIn Web Composer:</strong> Copies your post to clipboard, downloads any PDF carousel, and launches LinkedIn&apos;s composer (paste with <code className="text-stone-800 bg-white px-1 py-0.5 rounded border border-stone-200 text-[11px]">⌘V / Ctrl+V</code> if mobile omits text).
                  </>
                ) : (
                  <>
                    <strong className="text-stone-900">X Web Intent:</strong> Opens <code className="text-teal-800 bg-white px-1 py-0.5 rounded border border-teal-200 text-[11px]">x.com/intent/tweet</code> directly with your post pre-filled, and copies thread replies or downloads 2-slide PNGs automatically.
                  </>
                )}
              </p>
            </div>
          ) : activePlatform === 'linkedin' ? (
            /* LinkedIn OAuth Account Card */
            <div className="p-4 rounded-xl bg-[#FCFBF8] border border-stone-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-linkedin-blue flex items-center justify-center font-bold text-white text-xs">
                  in
                </span>
                <div>
                  <h4 className="text-xs font-bold text-stone-900">
                    {authStatus.linkedin.connected ? authStatus.linkedin.name : 'LinkedIn Account'}
                  </h4>
                  <p className="text-[11px] text-stone-500">
                    {authStatus.linkedin.connected ? 'Connected via OAuth (w_member_social)' : 'Not connected'}
                  </p>
                </div>
              </div>
              {authStatus.linkedin.connected ? (
                <button
                  type="button"
                  onClick={() => onDisconnect('linkedin')}
                  className="text-xs font-semibold text-red-700 hover:underline"
                >
                  Disconnect
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onConnect('linkedin')}
                  className="px-4 py-2 rounded-lg bg-linkedin-blue hover:bg-linkedin-hover text-white text-xs font-semibold transition shadow-sm"
                >
                  Connect LinkedIn
                </button>
              )}
            </div>
          ) : (
            /* X OAuth Account Card */
            <div className="p-4 rounded-xl bg-[#FCFBF8] border border-stone-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-stone-900 flex items-center justify-center font-bold text-white text-xs">
                  𝕏
                </span>
                <div>
                  <h4 className="text-xs font-bold text-stone-900">
                    {authStatus.x.connected ? authStatus.x.handle || authStatus.x.name : 'X (Twitter) Account'}
                  </h4>
                  <p className="text-[11px] text-stone-500">
                    {authStatus.x.connected ? 'Connected via OAuth (tweet.write)' : 'Not connected'}
                  </p>
                </div>
              </div>
              {authStatus.x.connected ? (
                <button
                  type="button"
                  onClick={() => onDisconnect('x')}
                  className="text-xs font-semibold text-red-700 hover:underline"
                >
                  Disconnect
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onConnect('x')}
                  className="px-4 py-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold transition"
                >
                  Connect X
                </button>
              )}
            </div>
          )}

          {/* TAB 1: LINKEDIN OPTIONS */}
          {activePlatform === 'linkedin' && (
            <div className="p-4 rounded-xl border border-blue-200 bg-[#FCFBF8] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-900">LinkedIn Post Format</span>
                <span className="text-[11px] text-linkedin-blue font-mono font-semibold">
                  {linkedinFormat === 'carousel' ? 'PDF Carousel + Caption' : 'Text Fold'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  disabled={!isLinkedInConnected}
                  onClick={() => setLinkedinFormat('carousel')}
                  className={`p-3 rounded-lg border text-left transition ${
                    linkedinFormat === 'carousel'
                      ? 'bg-blue-50 border-blue-400 text-blue-950'
                      : 'bg-white border-stone-200 text-stone-600'
                  }`}
                >
                  <p className="font-semibold flex items-center gap-1.5 text-[11px]">
                    <FileText className="w-3.5 h-3.5 text-linkedin-blue" aria-hidden="true" /> PDF Carousel (Recommended)
                  </p>
                  <p className="text-[10px] text-stone-500 mt-1">
                    {isWebIntentMode
                      ? 'Downloads 4:5 PDF & opens LinkedIn composer with caption'
                      : 'Readers click arrows in feed to flip between polished & raw'}
                  </p>
                </button>

                <button
                  type="button"
                  disabled={!isLinkedInConnected}
                  onClick={() => setLinkedinFormat('text')}
                  className={`p-3 rounded-lg border text-left transition ${
                    linkedinFormat === 'text'
                      ? 'bg-blue-50 border-blue-400 text-blue-950'
                      : 'bg-white border-stone-200 text-stone-600'
                  }`}
                >
                  <p className="font-semibold flex items-center gap-1.5 text-[11px]">
                    <Layers className="w-3.5 h-3.5 text-linkedin-blue" aria-hidden="true" /> Structured Text Post
                  </p>
                  <p className="text-[10px] text-stone-500 mt-1">
                    Raw thinking placed cleanly under &ldquo;...see more&rdquo; fold
                  </p>
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: X (TWITTER) OPTIONS */}
          {activePlatform === 'x' && (
            <div className="p-4 rounded-xl border border-stone-300 bg-[#FCFBF8] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-900">X (Twitter) Post Format</span>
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
                  disabled={!isXConnected}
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
                      ? 'Pre-fills Tweet 1 intent + Copy Reply 2'
                      : 'Tweet 1: Polished Hook • Tweet 2: Raw Brainstorm'}
                  </p>
                </button>

                <button
                  type="button"
                  disabled={!isXConnected}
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
                  disabled={!isXConnected}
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
                    Concise takeaway with optional share URL
                  </p>
                </button>
              </div>

              {xFormat === 'carousel' && (
                <div className="pt-2.5 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="text-stone-600">
                    2 images render side-by-side in X &amp; swipe full-screen when tapped.
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={!isXConnected}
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
                      disabled={!isXConnected}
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
          )}

          {/* EXPLICIT PUBLIC PUBLISHING & SHARE URL CONTROLS */}
          <div className="space-y-2.5">
            {/* Share URL Inclusion Toggle */}
            <div
              className={`p-3.5 rounded-xl border transition ${
                embedShareUrl
                  ? 'bg-[#FCFBF8] border-stone-300'
                  : 'bg-[#FCFBF8] border-stone-200'
              }`}
            >
              <label className="flex items-start gap-2.5 text-xs font-bold text-stone-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={embedShareUrl}
                  onChange={(e) => setEmbedShareUrl(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded text-teal-700 focus:ring-teal-600 bg-white border-stone-300"
                />
                <div className="space-y-0.5">
                  <span className="flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                    Include Shareable Toggle URL in {activePlatform === 'linkedin' ? 'LinkedIn' : 'X'} Post Text
                  </span>
                  <p className="text-[11px] font-normal text-stone-500">
                    {effectiveExistingShareUrl
                      ? `Will append: ${effectiveExistingShareUrl}`
                      : 'Appends your zero-login Original Thinking reader URL so followers can switch between Polished and Raw Thinking.'}
                  </p>
                </div>
              </label>
            </div>

            {/* Explicit Public Repo Publishing Toggle */}
            <div
              className={`p-3.5 rounded-xl border transition ${
                isPublicPublishSelected
                  ? 'bg-teal-50 border-teal-300'
                  : 'bg-[#FCFBF8] border-stone-200'
              }`}
            >
              <label className="flex items-start gap-2.5 text-xs font-bold text-stone-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublicPublishSelected}
                  disabled={!canPublishPublicLink}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setAlsoPublishPublicLink(checked);
                    if (checked) {
                      setEmbedShareUrl(true);
                    }
                  }}
                  className="mt-0.5 w-4 h-4 rounded text-teal-700 focus:ring-teal-600 bg-white border-stone-300"
                />
                <div className="space-y-0.5">
                  <span className="flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                    Explicitly Publish Latest Post to Public Repo
                  </span>
                  <p className="text-[11px] font-normal text-stone-600">
                    {canPublishPublicLink
                      ? `Commits this version to ${publicRepoFullName} so anyone clicking your link can read & toggle it without logging in.`
                      : 'Configure a Public Published Repo in your GitHub Account bubble to enable public GitHub Pages share links.'}
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* CONSEQUENCE WARNING WHEN POST SHARES A URL WITHOUT EXPLICIT PUBLIC PUBLISHING */}
          {needsPublicPublishWarning && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs space-y-2.5"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-bold text-amber-950">
                    Post shares a URL in text, but public publishing is not selected
                  </p>
                  <p className="text-amber-900/90 leading-relaxed">
                    {detectedUrlsInActivePost.length > 0 ? (
                      <>
                        Detected link (<code className="bg-amber-100 px-1 py-0.5 rounded text-[11px] break-all">{detectedUrlsInActivePost[0]}</code>) in your post text.{' '}
                      </>
                    ) : (
                      <>Your post is set to include an Original Thinking toggle URL. </>
                    )}
                    If you haven&apos;t explicitly published the latest version to your public repo, visitors clicking that link may hit a <strong>404 error</strong>, a <strong>private-repo login prompt</strong>, or read <strong>stale edits</strong>. Social feeds may also limit reach for external links compared to native carousels.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pl-6">
                {canPublishPublicLink ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAlsoPublishPublicLink(true);
                      setEmbedShareUrl(true);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-bold inline-flex items-center gap-1 shadow-sm transition"
                  >
                    <Globe className="w-3 h-3" aria-hidden="true" />
                    <span>Enable Public Repo Publishing</span>
                  </button>
                ) : (
                  <span className="text-[11px] font-semibold text-amber-900 bg-amber-100/80 border border-amber-200 px-2 py-1 rounded">
                    Set a Public Repo in GitHub Account first to publish links
                  </span>
                )}

                {embedShareUrl && (
                  <button
                    type="button"
                    onClick={() => setEmbedShareUrl(false)}
                    className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-amber-100/60 border border-amber-300 text-amber-950 text-[11px] font-semibold transition"
                  >
                    Omit Share URL from Text
                  </button>
                )}

                {activePlatform === 'linkedin' && linkedinFormat !== 'carousel' && (
                  <button
                    type="button"
                    onClick={() => {
                      setLinkedinFormat('carousel');
                      setEmbedShareUrl(false);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-amber-100/60 border border-amber-300 text-amber-950 text-[11px] font-semibold transition"
                  >
                    Switch to Self-Contained PDF Carousel
                  </button>
                )}

                {activePlatform === 'x' && xFormat !== 'carousel' && (
                  <button
                    type="button"
                    onClick={() => {
                      setXFormat('carousel');
                      setEmbedShareUrl(false);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-amber-100/60 border border-amber-300 text-amber-950 text-[11px] font-semibold transition"
                  >
                    Switch to 2-Image Carousel
                  </button>
                )}
              </div>
            </div>
          )}

          {plainSocialMarkdownWarnings.length > 0 && (
            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-amber-950 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-bold text-amber-900">
                  Rich text / Markdown may appear literally in plain social feed text
                </p>
                <p className="text-amber-900/90 leading-relaxed">
                  Detected {plainSocialMarkdownWarnings.join(', ')}. Consider removing raw Markdown syntax or pairing with a rendered <strong>PDF / PNG Carousel</strong>.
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

          {/* TAB-SPECIFIC RESULTS / LAUNCHPAD */}
          {results && (activePlatform === 'linkedin' ? results.linkedin : results.x) && (
            <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 text-teal-950 text-xs space-y-3 animate-fadeIn">
              <p className="font-bold flex items-center gap-1.5 text-teal-800">
                <CheckCircle2 className="w-4 h-4 text-teal-700" aria-hidden="true" />{' '}
                {results.mode === 'web-intent'
                  ? `${activePlatform === 'linkedin' ? 'LinkedIn' : 'X'} Composer Ready!`
                  : `Published to ${activePlatform === 'linkedin' ? 'LinkedIn' : 'X'}!`}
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
                activePlatform === 'linkedin' && results.linkedin ? (
                  <div className="p-3 rounded-lg bg-white border border-blue-200 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-stone-900">LinkedIn Ready</span>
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
                ) : (
                  results.x && (
                    <div className="p-3 rounded-lg bg-white border border-stone-300 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-stone-900">X (Twitter) Ready</span>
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
                  )
                )
              ) : activePlatform === 'linkedin' && results.linkedin ? (
                <div className="flex items-center justify-between">
                  <span>{results.linkedin.message}</span>
                  <a
                    href={results.linkedin.postUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-linkedin-blue hover:underline flex items-center gap-1 font-semibold"
                  >
                    View Post <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </div>
              ) : (
                results.x && (
                  <div className="flex items-center justify-between">
                    <span>{results.x.message}</span>
                    <a
                      href={results.x.postUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-teal-700 hover:underline flex items-center gap-1 font-semibold"
                    >
                      View Tweet <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </div>
                )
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

        {/* Modal Footer with Platform-Specific Publish Button */}
        <div className="px-4 sm:px-6 py-4 border-t border-stone-200 bg-[#F4F1EA] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-stone-600 hover:text-stone-900 transition"
          >
            Close
          </button>

          {activePlatform === 'linkedin' ? (
            <button
              type="button"
              onClick={handlePublishLinkedIn}
              disabled={activePlatformDisabled}
              className="flex items-center gap-2 px-5 sm:px-6 py-2.5 rounded-xl bg-linkedin-blue hover:bg-linkedin-hover text-white font-bold text-xs sm:text-sm shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>
                {isPublishing
                  ? isWebIntentMode
                    ? 'Preparing LinkedIn...'
                    : 'Publishing...'
                  : isWebIntentMode
                  ? linkedinFormat === 'carousel'
                    ? 'Download PDF & Open LinkedIn'
                    : 'Copy Text & Open LinkedIn'
                  : 'Publish to LinkedIn'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePublishX}
              disabled={activePlatformDisabled}
              className="flex items-center gap-2 px-5 sm:px-6 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs sm:text-sm shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>
                {isPublishing
                  ? isWebIntentMode
                    ? 'Preparing X Post...'
                    : 'Publishing...'
                  : isWebIntentMode
                  ? xFormat === 'carousel'
                    ? 'Download 2 PNGs & Open X'
                    : 'Open X (Twitter) Intent'
                  : 'Publish to X (Twitter)'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
