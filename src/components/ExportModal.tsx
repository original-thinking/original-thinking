import React, { useState, useEffect } from 'react';
import {
  X, Copy, Check, Download, Share2, Layers, FileText,
  Sparkles, CheckCircle2, Globe, Link2, AlertTriangle,
  ChevronLeft, ChevronRight, ChevronDown, ChevronUp, Loader2,
  Images, LayoutGrid, Smartphone, Palette, SlidersHorizontal, RotateCcw
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { PostData, ArtifactRecord } from '../types';
import {
  generateLinkedInText,
  generateXThread,
  generateEmbedHtml,
  detectMarkdownSyntax
} from '../utils/formatters';
import {
  generateLinkedInCarouselPdf,
  renderLinkedInCarouselSlides,
  renderXCarouselSlides,
  downloadXCarouselZip,
  downloadSingleCarouselSlide,
  CarouselSlide,
  CarouselAspect,
  CarouselThemeId,
  CarouselStyleOptions,
  CAROUSEL_THEMES,
  DEFAULT_CAROUSEL_STYLE,
  loadSavedCarouselStyle,
  saveCarouselStyle
} from '../utils/pdfGenerator';

interface ExportModalProps {
  post: PostData;
  isOpen: boolean;
  onClose: () => void;
  onRecordArtifact?: (artifact: ArtifactRecord) => void;
  onOpenPublishLink?: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  post,
  isOpen,
  onClose,
  onRecordArtifact,
  onOpenPublishLink,
}) => {
  const [activeTab, setActiveTab] = useState<'carousels' | 'text' | 'embeds'>('carousels');
  const [carouselPlatform, setCarouselPlatform] = useState<'linkedin' | 'x'>('linkedin');
  const [textPlatform, setTextPlatform] = useState<'linkedin' | 'x'>('linkedin');

  const [includeFold, setIncludeFold] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isGeneratingZip, setIsGeneratingZip] = useState(false);
  const [xAspect, setXAspect] = useState<CarouselAspect>('4:5');
  const [xPreviewMode, setXPreviewMode] = useState<'swipe' | 'grid'>('swipe');

  const [previewSlides, setPreviewSlides] = useState<CarouselSlide[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);

  const [carouselStyle, setCarouselStyle] = useState<CarouselStyleOptions>(() =>
    loadSavedCarouselStyle()
  );
  const [showStyleCustomizer, setShowStyleCustomizer] = useState(true);

  const updateCarouselStyle = (partial: Partial<CarouselStyleOptions>) => {
    setCarouselStyle((prev) => {
      const next = { ...prev, ...partial };
      saveCarouselStyle(next);
      return next;
    });
  };

  // Render live carousel preview whenever modal is open on the Carousels tab
  useEffect(() => {
    if (!isOpen || activeTab !== 'carousels') return;

    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError('');

    const renderPromise =
      carouselPlatform === 'x'
        ? renderXCarouselSlides(post, xAspect, carouselStyle)
        : renderLinkedInCarouselSlides(post, carouselStyle);

    renderPromise
      .then((slides) => {
        if (cancelled) return;
        setPreviewSlides(slides);
        setActiveSlideIndex((prev) => (prev < slides.length ? prev : 0));
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Carousel preview error:', err);
        setPreviewError('Failed to render carousel preview.');
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, activeTab, carouselPlatform, post, xAspect, carouselStyle]);

  if (!isOpen) return null;

  const triggerConfetti = () => {
    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.8 }
    });
  };

  const copyToClipboard = (
    text: string,
    key: string,
    artifactType: ArtifactRecord['type'],
    artifactLabel: string
  ) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    onRecordArtifact?.({
      type: artifactType,
      label: artifactLabel,
      generatedAt: new Date().toISOString(),
    });
    triggerConfetti();
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const handleDownloadPdf = async () => {
    try {
      setIsGeneratingPdf(true);
      await generateLinkedInCarouselPdf(
        post,
        previewSlides.length > 0 ? previewSlides : undefined,
        carouselStyle
      );
      const themeName = CAROUSEL_THEMES[carouselStyle.themeId]?.name || 'Editorial Paper';
      onRecordArtifact?.({
        type: 'linkedin-pdf',
        label: `LinkedIn PDF Carousel (${previewSlides.length || 2} slides, ${themeName})`,
        generatedAt: new Date().toISOString(),
      });
      triggerConfetti();
    } catch (err) {
      console.error('Failed to generate PDF', err);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleDownloadXZip = async () => {
    try {
      setIsGeneratingZip(true);
      const slides = await downloadXCarouselZip(
        post,
        previewSlides.length > 0 ? previewSlides : undefined,
        xAspect,
        carouselStyle
      );
      const dims = xAspect === '1:1' ? '1080x1080' : '1080x1350';
      const themeName = CAROUSEL_THEMES[carouselStyle.themeId]?.name || 'Editorial Paper';
      onRecordArtifact?.({
        type: 'x-image-carousel',
        label: `X 2-Image Carousel (${slides.length} PNGs, ${dims}, ${themeName})`,
        generatedAt: new Date().toISOString(),
      });
      triggerConfetti();
    } catch (err) {
      console.error('Failed to generate X image carousel ZIP', err);
    } finally {
      setIsGeneratingZip(false);
    }
  };

  const handleDownloadSingleXSlide = () => {
    const slide = previewSlides[activeSlideIndex];
    if (!slide) return;
    downloadSingleCarouselSlide(slide, post.id);
    const dims = xAspect === '1:1' ? '1080x1080' : '1080x1350';
    onRecordArtifact?.({
      type: 'x-image-carousel',
      label: `X Image Slide ${slide.pageNumber}/${previewSlides.length} (${dims} PNG)`,
      generatedAt: new Date().toISOString(),
    });
    triggerConfetti();
  };

  const linkedInText = generateLinkedInText(post, includeFold);
  const xThread = generateXThread(post);
  const embedCode = generateEmbedHtml(post);
  const linkedInMarkdownFound = detectMarkdownSyntax(linkedInText);
  const xMarkdownFound = detectMarkdownSyntax(`${xThread.tweet1}\n${xThread.reply}`);
  const isCustomStyleModified =
    JSON.stringify(carouselStyle) !== JSON.stringify(DEFAULT_CAROUSEL_STYLE);

  const includeToggleItems: Array<{
    key: keyof Pick<
      CarouselStyleOptions,
      'showAuthorHeader' | 'showTitle' | 'showTags' | 'showRawMetadata' | 'showTopSwitchBar' | 'showSwipeButton'
    >;
    label: string;
  }> = [
    { key: 'showAuthorHeader', label: 'Author Card' },
    { key: 'showTitle', label: 'Title' },
    { key: 'showTags', label: 'Tags' },
    { key: 'showRawMetadata', label: 'Date & Context' },
    { key: 'showTopSwitchBar', label: 'Top Toggle Bar' },
    { key: 'showSwipeButton', label: 'Swipe Button' },
  ];

  const lookToggleItems: Array<{
    key: keyof Pick<
      CarouselStyleOptions,
      'addBorder' | 'portraitEffect' | 'showLeftAccentStripe' | 'cardShadow'
    >;
    label: string;
  }> = [
    { key: 'addBorder', label: 'Add Border' },
    { key: 'portraitEffect', label: 'Portrait Effect' },
    { key: 'showLeftAccentStripe', label: 'Accent Stripe' },
    { key: 'cardShadow', label: 'Card Shadow' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-6 bg-stone-950/60 backdrop-blur-sm animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="w-full max-w-2xl bg-white border border-stone-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-stone-200 flex items-center justify-between gap-2 bg-[#F4F1EA]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-teal-700 text-white shrink-0">
              <Share2 className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 id="export-modal-title" className="font-bold text-sm sm:text-base text-stone-900 truncate">
                Manual Post
              </h3>
              <p className="text-[11px] sm:text-xs text-stone-600 truncate">
                Download visual carousels, copy social text, or grab interactive embeds
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Manual Post modal"
            className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-200/70 transition shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* 3-Tab Switcher: Carousels | Text | Embeds */}
        <div className="px-4 sm:px-6 py-2.5 bg-[#FCFBF8] border-b border-stone-200">
          <div
            role="tablist"
            aria-label="Export category"
            className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F4F1EA] border border-stone-200"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'carousels'}
              onClick={() => setActiveTab('carousels')}
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition ${
                activeTab === 'carousels'
                  ? 'bg-white text-amber-900 shadow-sm border border-amber-200'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Images className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Carousels</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'text'}
              onClick={() => setActiveTab('text')}
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition ${
                activeTab === 'text'
                  ? 'bg-white text-stone-900 shadow-sm border border-stone-300'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Text</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'embeds'}
              onClick={() => setActiveTab('embeds')}
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition ${
                activeTab === 'embeds'
                  ? 'bg-white text-teal-800 shadow-sm border border-teal-200'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Embeds</span>
            </button>
          </div>
        </div>

        {/* Modal Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {/* ================================================================= */}
          {/* TAB 1: CAROUSELS (LinkedIn PDF Carousel + X 2-Image PNG Carousel) */}
          {/* ================================================================= */}
          {activeTab === 'carousels' && (
            <div className="space-y-4">
              {/* Sub-switcher: LinkedIn PDF vs X 2-Image */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#FCFBF8] border border-stone-200">
                <button
                  type="button"
                  onClick={() => {
                    setCarouselPlatform('linkedin');
                    setActiveSlideIndex(0);
                  }}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition ${
                    carouselPlatform === 'linkedin'
                      ? 'bg-amber-500 text-stone-950 font-bold shadow-sm'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <span className="w-4 h-4 rounded bg-linkedin-blue text-white font-bold text-[9px] flex items-center justify-center">
                    in
                  </span>
                  <span>LinkedIn PDF Carousel</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCarouselPlatform('x');
                    setActiveSlideIndex(0);
                  }}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition ${
                    carouselPlatform === 'x'
                      ? 'bg-stone-900 text-white font-bold shadow-sm'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <span className="font-bold">𝕏</span>
                  <span>X 2-Image Carousel</span>
                </button>
              </div>

              {/* THEME & LOOK CUSTOMIZER PANEL */}
              <div className="rounded-xl border border-stone-200 bg-[#FCFBF8] overflow-hidden">
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-[#F4F1EA]/70 border-b border-stone-200/70">
                  <button
                    type="button"
                    onClick={() => setShowStyleCustomizer((prev) => !prev)}
                    aria-expanded={showStyleCustomizer}
                    className="flex items-center gap-2 text-xs font-bold text-stone-900 hover:text-teal-800 transition"
                  >
                    <Palette className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                    <span>Theme Colors &amp; Look</span>
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-white border border-stone-200 text-stone-600">
                      {CAROUSEL_THEMES[carouselStyle.themeId].name}
                    </span>
                    {showStyleCustomizer ? (
                      <ChevronUp className="w-3.5 h-3.5 text-stone-500" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-stone-500" aria-hidden="true" />
                    )}
                  </button>

                  {isCustomStyleModified && (
                    <button
                      type="button"
                      onClick={() => updateCarouselStyle(DEFAULT_CAROUSEL_STYLE)}
                      className="text-[11px] font-semibold text-stone-600 hover:text-stone-950 inline-flex items-center gap-1 px-2 py-0.5 rounded hover:bg-stone-200/60 transition"
                      title="Reset theme & look to defaults"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>

                {showStyleCustomizer && (
                  <div className="p-3.5 space-y-3 text-xs">
                    {/* Theme Color Swatches */}
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 block">
                        Color Theme
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {(Object.keys(CAROUSEL_THEMES) as CarouselThemeId[]).map((themeKey) => {
                          const t = CAROUSEL_THEMES[themeKey];
                          const isSelected = carouselStyle.themeId === themeKey;
                          return (
                            <button
                              key={themeKey}
                              type="button"
                              onClick={() => updateCarouselStyle({ themeId: themeKey })}
                              title={t.description}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition ${
                                isSelected
                                  ? 'bg-stone-900 text-white border-stone-900 shadow-sm'
                                  : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                              }`}
                            >
                              <span className="inline-flex items-center -space-x-1 shrink-0" aria-hidden="true">
                                <span
                                  className="w-3 h-3 rounded-full border border-white/80"
                                  style={{ backgroundColor: t.swatchPrimary }}
                                />
                                <span
                                  className="w-3 h-3 rounded-full border border-white/80"
                                  style={{ backgroundColor: t.swatchSecondary }}
                                />
                              </span>
                              <span>{t.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Things to Include */}
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 block">
                        Things to Include
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {includeToggleItems.map((item) => {
                          const enabled = carouselStyle[item.key];
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => updateCarouselStyle({ [item.key]: !enabled })}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                                enabled
                                  ? 'bg-teal-50 border-teal-300 text-teal-900'
                                  : 'bg-white border-stone-200 text-stone-500 hover:text-stone-800'
                              }`}
                            >
                              {enabled && <Check className="w-3 h-3 text-teal-700" aria-hidden="true" />}
                              <span>{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Look, Frame & Visual Effects */}
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1">
                        <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
                        Look &amp; Effects
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {/* Texture Segmented Pill */}
                        <div className="inline-flex p-0.5 rounded-lg bg-[#F4F1EA] border border-stone-200">
                          {(['dots', 'grid', 'clean'] as const).map((tex) => (
                            <button
                              key={tex}
                              type="button"
                              onClick={() => updateCarouselStyle({ backgroundTexture: tex })}
                              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold capitalize transition ${
                                carouselStyle.backgroundTexture === tex
                                  ? 'bg-white text-stone-900 shadow-sm'
                                  : 'text-stone-600 hover:text-stone-900'
                              }`}
                            >
                              {tex}
                            </button>
                          ))}
                        </div>

                        {lookToggleItems.map((item) => {
                          const enabled = carouselStyle[item.key];
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => updateCarouselStyle({ [item.key]: !enabled })}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                                enabled
                                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                                  : 'bg-white border-stone-200 text-stone-500 hover:text-stone-800'
                              }`}
                            >
                              {enabled && <Check className="w-3 h-3 text-amber-700" aria-hidden="true" />}
                              <span>{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {carouselPlatform === 'linkedin' ? (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs leading-relaxed space-y-1">
                    <p className="font-bold text-amber-900 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-700" aria-hidden="true" />
                      LinkedIn Document Carousel (4:5 PDF):
                    </p>
                    <p className="text-amber-900">
                      Upload this PDF via LinkedIn&apos;s <strong>Document</strong> button in &ldquo;Start a post&rdquo;. Readers flip directly inside the feed between your polished post and your unfiltered human thinking.
                    </p>
                  </div>

                  {/* LIVE PDF CAROUSEL PREVIEW */}
                  <div className="rounded-2xl border border-stone-200 bg-[#F4F1EA] p-3.5 sm:p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {previewSlides.map((slide, idx) => (
                          <button
                            key={slide.pageNumber}
                            type="button"
                            onClick={() => setActiveSlideIndex(idx)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition border ${
                              activeSlideIndex === idx
                                ? slide.kind === 'polished'
                                  ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                                  : 'bg-amber-700 text-white border-amber-700 shadow-sm'
                                : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                            }`}
                          >
                            {slide.pageNumber}. {slide.label}
                          </button>
                        ))}
                      </div>
                      <span className="text-[11px] font-mono text-stone-500">
                        4:5 • 1080×1350 • {previewSlides.length || 2} slides
                      </span>
                    </div>

                    {previewLoading && previewSlides.length === 0 ? (
                      <div className="aspect-[4/5] max-w-[340px] mx-auto rounded-xl bg-white border border-stone-200 flex flex-col items-center justify-center gap-2 text-xs text-stone-500">
                        <Loader2 className="w-6 h-6 animate-spin text-teal-700" aria-hidden="true" />
                        <span>Rendering slide preview...</span>
                      </div>
                    ) : previewError ? (
                      <div className="p-6 text-center text-xs text-red-700 bg-red-50 rounded-xl border border-red-200">
                        {previewError}
                      </div>
                    ) : previewSlides.length > 0 ? (
                      <div className="relative flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveSlideIndex((prev) =>
                              prev === 0 ? previewSlides.length - 1 : prev - 1
                            )
                          }
                          aria-label="Previous carousel slide"
                          className="h-9 w-9 rounded-full bg-white border border-stone-300 shadow-sm text-stone-700 hover:text-stone-950 hover:bg-stone-50 inline-flex items-center justify-center shrink-0 transition"
                        >
                          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                        </button>

                        <div className="w-full max-w-[330px] sm:max-w-[360px] rounded-xl overflow-hidden border border-stone-300 shadow-lg bg-white">
                          <img
                            src={previewSlides[activeSlideIndex]?.dataUrl}
                            alt={`Carousel Slide ${activeSlideIndex + 1}: ${previewSlides[activeSlideIndex]?.label}`}
                            className="w-full h-auto block"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setActiveSlideIndex((prev) =>
                              prev === previewSlides.length - 1 ? 0 : prev + 1
                            )
                          }
                          aria-label="Next carousel slide"
                          className="h-9 w-9 rounded-full bg-white border border-stone-300 shadow-sm text-stone-700 hover:text-stone-950 hover:bg-stone-50 inline-flex items-center justify-center shrink-0 transition"
                        >
                          <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    ) : null}

                    {/* Download CTA */}
                    <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-2.5 border-t border-stone-200/80">
                      <p className="text-[11px] text-stone-600">
                        Exact WYSIWYG preview of the PDF slides that will be downloaded.
                      </p>
                      <button
                        type="button"
                        onClick={handleDownloadPdf}
                        disabled={isGeneratingPdf || previewLoading}
                        className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs sm:text-sm shadow-sm transition disabled:opacity-50 shrink-0"
                      >
                        <Download className="w-4 h-4" aria-hidden="true" />
                        <span>{isGeneratingPdf ? 'Generating PDF...' : 'Download Carousel PDF'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                /* X 2-IMAGE CAROUSEL SUB-TAB */
                <div className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-stone-100 border border-stone-300 text-stone-800 text-xs leading-relaxed space-y-1">
                    <p className="font-bold text-stone-950 flex items-center gap-1.5">
                      <Images className="w-4 h-4 text-stone-900" aria-hidden="true" />
                      2-Image Carousel on X (Twitter):
                    </p>
                    <p className="text-stone-700">
                      Attach <strong>2 PNG images</strong> to display them side-by-side (~7:8 each) in the feed with a full-screen horizontal swipe carousel when tapped. Text auto-scales cleanly into <strong>2 slides</strong>: Polished + Original Human Thinking.
                    </p>
                  </div>

                  {/* Aspect Ratio & Preview Mode Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FCFBF8] p-2.5 rounded-xl border border-stone-200">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-semibold text-stone-500 px-1">Ratio:</span>
                      <button
                        type="button"
                        onClick={() => setXAspect('4:5')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition border ${
                          xAspect === '4:5'
                            ? 'bg-stone-900 text-white border-stone-900'
                            : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        4:5 Portrait (Recommended)
                      </button>
                      <button
                        type="button"
                        onClick={() => setXAspect('1:1')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition border ${
                          xAspect === '1:1'
                            ? 'bg-stone-900 text-white border-stone-900'
                            : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        1:1 Square (1080×1080)
                      </button>
                    </div>

                    <div className="flex items-center gap-1 bg-stone-100 p-0.5 rounded-lg border border-stone-200">
                      <button
                        type="button"
                        onClick={() => setXPreviewMode('swipe')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition ${
                          xPreviewMode === 'swipe'
                            ? 'bg-white text-stone-900 shadow-sm'
                            : 'text-stone-600 hover:text-stone-900'
                        }`}
                      >
                        <Smartphone className="w-3 h-3" aria-hidden="true" />
                        <span>Swipe Viewer</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setXPreviewMode('grid')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition ${
                          xPreviewMode === 'grid'
                            ? 'bg-white text-stone-900 shadow-sm'
                            : 'text-stone-600 hover:text-stone-900'
                        }`}
                      >
                        <LayoutGrid className="w-3 h-3" aria-hidden="true" />
                        <span>2-Image Feed Grid</span>
                      </button>
                    </div>
                  </div>

                  {/* LIVE PREVIEW STAGE */}
                  <div className="rounded-2xl border border-stone-200 bg-[#F4F1EA] p-3.5 sm:p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {previewSlides.map((slide, idx) => (
                          <button
                            key={slide.pageNumber}
                            type="button"
                            onClick={() => {
                              setActiveSlideIndex(idx);
                              setXPreviewMode('swipe');
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition border ${
                              activeSlideIndex === idx && xPreviewMode === 'swipe'
                                ? slide.kind === 'polished'
                                  ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                                  : 'bg-amber-700 text-white border-amber-700 shadow-sm'
                                : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                            }`}
                          >
                            {slide.pageNumber}. {slide.label}
                          </button>
                        ))}
                      </div>
                      <span className="text-[11px] font-mono text-stone-500">
                        {xAspect} • {xAspect === '1:1' ? '1080×1080' : '1080×1350'} • 2 PNGs
                      </span>
                    </div>

                    {previewLoading && previewSlides.length === 0 ? (
                      <div
                        className={`${
                          xAspect === '1:1' ? 'aspect-square' : 'aspect-[4/5]'
                        } max-w-[340px] mx-auto rounded-xl bg-white border border-stone-200 flex flex-col items-center justify-center gap-2 text-xs text-stone-500`}
                      >
                        <Loader2 className="w-6 h-6 animate-spin text-stone-900" aria-hidden="true" />
                        <span>Rendering 2 PNG slides...</span>
                      </div>
                    ) : previewError ? (
                      <div className="p-6 text-center text-xs text-red-700 bg-red-50 rounded-xl border border-red-200">
                        {previewError}
                      </div>
                    ) : previewSlides.length > 0 ? (
                      xPreviewMode === 'swipe' ? (
                        <div className="relative flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setActiveSlideIndex((prev) =>
                                prev === 0 ? previewSlides.length - 1 : prev - 1
                              )
                            }
                            aria-label="Previous X carousel slide"
                            className="h-9 w-9 rounded-full bg-white border border-stone-300 shadow-sm text-stone-700 hover:text-stone-950 hover:bg-stone-50 inline-flex items-center justify-center shrink-0 transition"
                          >
                            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                          </button>

                          <div className="w-full max-w-[330px] sm:max-w-[360px] rounded-xl overflow-hidden border border-stone-300 shadow-lg bg-white">
                            <img
                              src={previewSlides[activeSlideIndex]?.dataUrl}
                              alt={`X Carousel Slide ${activeSlideIndex + 1}: ${previewSlides[activeSlideIndex]?.label}`}
                              className="w-full h-auto block"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              setActiveSlideIndex((prev) =>
                                prev === previewSlides.length - 1 ? 0 : prev + 1
                              )
                            }
                            aria-label="Next X carousel slide"
                            className="h-9 w-9 rounded-full bg-white border border-stone-300 shadow-sm text-stone-700 hover:text-stone-950 hover:bg-stone-50 inline-flex items-center justify-center shrink-0 transition"
                          >
                            <ChevronRight className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        /* X 2-Image Side-by-Side Feed Preview */
                        <div className="max-w-[460px] mx-auto bg-black rounded-2xl p-3 border border-slate-800 space-y-2">
                          <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                            <span>2-Image Side-by-Side Feed Preview (~7:8 slots)</span>
                            <span>Click either to inspect</span>
                          </div>
                          <div className="grid grid-cols-2 gap-0.5 rounded-xl overflow-hidden border border-slate-800">
                            {previewSlides.slice(0, 2).map((slide, idx) => (
                              <button
                                key={slide.pageNumber}
                                type="button"
                                onClick={() => {
                                  setActiveSlideIndex(idx);
                                  setXPreviewMode('swipe');
                                }}
                                className="aspect-[7/8] overflow-hidden bg-stone-100 block"
                              >
                                <img src={slide.dataUrl} alt={slide.label} className="w-full h-full object-cover" />
                              </button>
                            ))}
                          </div>
                        </div>
                      )
                    ) : null}

                    {/* Download CTAs */}
                    <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-2.5 border-t border-stone-200/80">
                      <button
                        type="button"
                        onClick={handleDownloadSingleXSlide}
                        disabled={previewLoading || previewSlides.length === 0}
                        className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-stone-300 hover:bg-stone-100 text-stone-800 font-semibold text-xs transition disabled:opacity-50"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Download Slide {activeSlideIndex + 1} (.png)</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDownloadXZip}
                        disabled={isGeneratingZip || previewLoading || previewSlides.length === 0}
                        className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs sm:text-sm shadow-sm transition disabled:opacity-50 shrink-0"
                      >
                        <Download className="w-4 h-4" aria-hidden="true" />
                        <span>{isGeneratingZip ? 'Bundling 2 PNGs...' : 'Download Both PNGs (.zip)'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 2: TEXT (LinkedIn Fold Post + X 2-Tweet Thread)               */}
          {/* ================================================================= */}
          {activeTab === 'text' && (
            <div className="space-y-4">
              {/* Sub-switcher: LinkedIn Text vs X Thread */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#FCFBF8] border border-stone-200">
                <button
                  type="button"
                  onClick={() => setTextPlatform('linkedin')}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition ${
                    textPlatform === 'linkedin'
                      ? 'bg-linkedin-blue text-white font-bold shadow-sm'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <span className="font-bold">in</span>
                  <span>LinkedIn Text</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTextPlatform('x')}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition ${
                    textPlatform === 'x'
                      ? 'bg-stone-900 text-white font-bold shadow-sm'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <span className="font-bold">𝕏</span>
                  <span>X (Twitter) Thread</span>
                </button>
              </div>

              {textPlatform === 'linkedin' ? (
                <div className="space-y-4">
                  {linkedInMarkdownFound.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="space-y-1">
                        <p className="font-bold text-amber-900">
                          Rich text / Markdown may not render on LinkedIn
                        </p>
                        <p className="text-amber-900/90 leading-relaxed">
                          Detected {linkedInMarkdownFound.join(', ')}. Standard LinkedIn posts only support plain text, so Markdown symbols will appear literally. Use plain text—or switch to the{' '}
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('carousels');
                              setCarouselPlatform('linkedin');
                            }}
                            className="font-bold underline hover:text-amber-950"
                          >
                            Carousels
                          </button>{' '}
                          tab.
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between bg-[#FCFBF8] p-3.5 rounded-xl border border-stone-200">
                    <div>
                      <p className="text-xs font-semibold text-stone-900">Include Raw Thought Under &ldquo;See More&rdquo; Fold</p>
                      <p className="text-[11px] text-stone-500">Readers read polished post, then click &ldquo;...see more&rdquo; to uncover raw notes</p>
                    </div>
                    <input
                      aria-label="Include raw thought under fold"
                      type="checkbox"
                      checked={includeFold}
                      onChange={(e) => setIncludeFold(e.target.checked)}
                      className="w-4 h-4 rounded text-teal-700 focus:ring-teal-600 bg-white border-stone-300 cursor-pointer"
                    />
                  </div>

                  <div className="relative">
                    <textarea
                      aria-label="LinkedIn formatted text"
                      readOnly
                      value={linkedInText}
                      rows={9}
                      className="w-full text-xs font-mono bg-[#FCFBF8] border border-stone-200 rounded-xl p-3.5 text-stone-800 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        copyToClipboard(
                          linkedInText,
                          'linkedin-text',
                          'linkedin-text',
                          includeFold ? 'LinkedIn Text (With Fold)' : 'LinkedIn Text'
                        )
                      }
                      className="absolute top-3 right-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold shadow-sm transition"
                    >
                      {copiedKey === 'linkedin-text' ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy Text</span>
                        </>
                      )}
                    </button>
                  </div>

                  <p className="text-xs text-stone-600 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-teal-700" aria-hidden="true" />
                    Ready to paste into LinkedIn&apos;s &ldquo;Start a post&rdquo; modal.
                  </p>
                </div>
              ) : (
                /* X (TWITTER) THREAD SUB-TAB */
                <div className="space-y-4">
                  {xMarkdownFound.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="space-y-1">
                        <p className="font-bold text-amber-900">
                          Rich text / Markdown may not render on X
                        </p>
                        <p className="text-amber-900/90 leading-relaxed">
                          Detected {xMarkdownFound.join(', ')}. Standard X posts display plain text only, so Markdown markers (`**`, `#`, `[text](url)`, etc.) will show up as raw characters.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Tweet 1 */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-teal-800">Tweet 1: Polished Hook</span>
                      <span className="text-stone-500 font-mono">{xThread.tweet1.length}/280</span>
                    </div>
                    <div className="relative">
                      <textarea
                        aria-label="Tweet 1 polished hook"
                        readOnly
                        value={xThread.tweet1}
                        rows={3}
                        className="w-full text-xs font-mono bg-[#FCFBF8] border border-stone-200 rounded-xl p-3 text-stone-800 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => copyToClipboard(xThread.tweet1, 'tweet-1', 'x-thread', 'X (Twitter) Thread')}
                        className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs transition"
                        title="Copy Tweet 1"
                      >
                        {copiedKey === 'tweet-1' ? (
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Reply Tweet */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-amber-800">Tweet 2: Raw Brainstorm Reply</span>
                      <span className="text-stone-500 font-mono">{xThread.reply.length}/280</span>
                    </div>
                    <div className="relative">
                      <textarea
                        aria-label="Tweet 2 raw brainstorm reply"
                        readOnly
                        value={xThread.reply}
                        rows={3}
                        className="w-full text-xs font-mono bg-[#FCFBF8] border border-stone-200 rounded-xl p-3 text-stone-800 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => copyToClipboard(xThread.reply, 'tweet-reply', 'x-thread', 'X (Twitter) Thread')}
                        className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs transition"
                        title="Copy Tweet Reply"
                      >
                        {copiedKey === 'tweet-reply' ? (
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#FCFBF8] border border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <span className="text-stone-600">
                      Want visual slides on X instead of plain text? Attach the 2 PNG slides (Polished + Raw) to your tweet.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('carousels');
                        setCarouselPlatform('x');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white font-semibold inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto transition"
                    >
                      <Images className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Open 2-Image Carousel</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 3: EMBEDS & PUBLIC SHARE LINKS                                */}
          {/* ================================================================= */}
          {activeTab === 'embeds' && (
            <div className="space-y-4">
              {/* Public GitHub Share Link Box */}
              <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-teal-900 flex items-center gap-1.5">
                    <Globe className="w-4 h-4 text-teal-700" aria-hidden="true" />
                    Public Shareable Reader Link (Zero-Login)
                  </span>
                </div>
                {post.publicShareUrl ? (
                  <div className="flex items-center gap-2">
                    <input
                      aria-label="Public shareable reader URL"
                      type="text"
                      readOnly
                      value={post.publicShareUrl}
                      className="flex-1 text-xs font-mono bg-white border border-teal-200 rounded-lg px-3 py-1.5 text-stone-800 focus:outline-none min-w-0"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(post.publicShareUrl!);
                        setCopiedKey('public-share-url');
                        triggerConfetti();
                        setTimeout(() => setCopiedKey(null), 2500);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                    >
                      {copiedKey === 'public-share-url' ? (
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{copiedKey === 'public-share-url' ? 'Copied!' : 'Copy'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <p className="text-xs text-stone-700">
                      Publish this post to your Public GitHub Repo to generate a shareable link readers can open without logging in.
                    </p>
                    {onOpenPublishLink && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenPublishLink();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
                      >
                        <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Create Public Link</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              <p className="text-xs text-stone-600">
                Or embed this responsive dual-layer card on your blog (Substack, Medium, Ghost, Webflow) so readers can toggle between polished and raw:
              </p>
              <div className="relative">
                <textarea
                  aria-label="HTML embed snippet"
                  readOnly
                  value={embedCode}
                  rows={6}
                  className="w-full text-xs font-mono bg-[#FCFBF8] border border-stone-200 rounded-xl p-3.5 text-stone-800 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => copyToClipboard(embedCode, 'embed-code', 'embed-html', 'Interactive HTML Embed')}
                  className="absolute top-3 right-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold shadow-sm transition"
                >
                  {copiedKey === 'embed-code' ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy Embed Code</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 border-t border-stone-200 bg-[#F4F1EA] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-stone-700 hover:text-stone-900 hover:bg-stone-200/70 transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
