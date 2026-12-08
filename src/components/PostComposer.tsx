import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BarChart2,
  BookOpen,
  Bookmark,
  ChevronDown,
  ExternalLink,
  Film,
  Globe,
  ImagePlus,
  LayoutGrid,
  Link2,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Music2,
  Palette,
  Radio,
  ScanSearch,
  Send,
  Share2,
  Smile,
  Star,
  ThumbsUp,
  Trash2,
  Upload,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  BACKGROUND_STYLES,
  CORE_POST_CONTENT_FORMATS,
  FEELING_ACTIVITY_OPTIONS,
  POST_CONTENT_FORMAT_STRATEGY_NOTE,
  POST_FORMAT_META,
} from '../data/defaults';
import {
  BrandProfile,
  LayoutDensity,
  MediaAnalysisResult,
  MediaAsset,
  PlaceSuggestion,
  PostDraft,
  PostFormat,
  PrivacySetting,
} from '../types/marketing';
import { analyzeMediaAsset, searchGroundedPlaces } from '../services/agentApi';
import { useLanguage } from '../i18n/LanguageContext';

interface PostComposerProps {
  brandProfile: BrandProfile;
  draft: PostDraft;
  density: LayoutDensity;
  accentHex: string;
  onChangeDraft: (updater: (prev: PostDraft) => PostDraft) => void;
  onOpenStudio: () => void;
  onOpenCategories: () => void;
  onActionSelect: (action: 'publish' | 'schedule' | 'draft') => void;
  onMediaAnalyzed: (analysis: MediaAnalysisResult) => void;
  onNotify: (msg: string, type?: 'info' | 'error' | 'success') => void;
}

function renderHighlightedText(text: string, isDarkBgCard: boolean, placeholderText: string) {
  if (!text) {
    return (
      <span className={isDarkBgCard ? 'text-white/60' : 'text-slate-400 dark:text-slate-500'}>
        {placeholderText}
      </span>
    );
  }
  const parts = text.split(/((?:#|@)[^\s#.,!?;:()[\]{}"']+)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('#') || part.startsWith('@')) {
      return (
        <span
          key={idx}
          className={
            isDarkBgCard
              ? 'font-semibold underline decoration-white/60'
              : 'text-[#1877F2] dark:text-blue-400 font-medium'
          }
        >
          {part}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export const PostComposer: React.FC<PostComposerProps> = ({
  brandProfile,
  draft,
  density,
  accentHex,
  onChangeDraft,
  onOpenStudio,
  onOpenCategories,
  onActionSelect,
  onMediaAnalyzed,
  onNotify,
}) => {
  const { isBn, t, formatLabel, feelingLabel, bgStyleLabel } = useLanguage();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const actionMenuRef = useRef<HTMLDivElement | null>(null);

  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showFeelingModal, setShowFeelingModal] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [showFormatGuideModal, setShowFormatGuideModal] = useState(false);
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [selectedAction, setSelectedAction] = useState<'publish' | 'schedule' | 'draft'>('schedule');

  const [locationQuery, setLocationQuery] = useState(draft.checkInLocation || '');
  const [placesLoading, setPlacesLoading] = useState(false);
  const [placeResults, setPlaceResults] = useState<PlaceSuggestion[]>([]);
  const [placeSummary, setPlaceSummary] = useState('');
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [pollVotes, setPollVotes] = useState<number[]>([46, 38, 16]);
  const [votedOption, setVotedOption] = useState<number | null>(null);
  const [avatarBroken, setAvatarBroken] = useState(false);
  const [brokenMediaIds, setBrokenMediaIds] = useState<Record<string, boolean>>({});
  const [isEditingText, setIsEditingText] = useState(true);

  const activeCoreFormat = useMemo(
    () => CORE_POST_CONTENT_FORMATS.find((f) => f.id === draft.format),
    [draft.format]
  );

  const bgDisabled =
    draft.format !== 'text' || draft.content.length > 130 || draft.media.length > 0;

  const activeBgStyle = useMemo(() => {
    if (bgDisabled) return BACKGROUND_STYLES[0];
    return BACKGROUND_STYLES.find((b) => b.id === draft.backgroundStyleId) || BACKGROUND_STYLES[0];
  }, [bgDisabled, draft.backgroundStyleId]);

  const isColoredCard = activeBgStyle.id !== 'none';

  useEffect(() => {
    setAvatarBroken(false);
  }, [brandProfile.avatarUrl]);

  useEffect(() => {
    setVotedOption(null);
  }, [draft.poll.question]);

  useEffect(() => {
    if (!showActionMenu) return;
    const handleOutside = (ev: MouseEvent) => {
      if (actionMenuRef.current && !actionMenuRef.current.contains(ev.target as Node)) {
        setShowActionMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showActionMenu]);

  // Auto-grow textarea height
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, isColoredCard ? 140 : 88)}px`;
  }, [draft.content, isColoredCard, draft.format, isEditingText]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const added: MediaAsset[] = [];
    for (const file of Array.from(files)) {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });
      const isVideo = file.type.startsWith('video/');
      added.push({
        id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: isVideo ? 'video' : 'image',
        url: dataUrl,
        name: file.name,
        mimeType: file.type || (isVideo ? 'video/mp4' : 'image/jpeg'),
        source: 'upload',
      });
    }

    onChangeDraft((prev) => ({
      ...prev,
      backgroundStyleId: 'none',
      media: [...prev.media, ...added],
      format:
        prev.format === 'text'
          ? added[0].type === 'video'
            ? 'video'
            : 'photo'
          : prev.format,
    }));
    e.target.value = '';
    onNotify(
      isBn ? `${added.length}${t.addedMediaNotify}` : `Added ${added.length} ${t.addedMediaNotify}`,
      'success'
    );
  };

  const moveMedia = (index: number, dir: -1 | 1) => {
    onChangeDraft((prev) => {
      const next = [...prev.media];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, media: next };
    });
  };

  const removeMedia = (id: string) => {
    onChangeDraft((prev) => ({
      ...prev,
      media: prev.media.filter((m) => m.id !== id),
    }));
  };

  const handleAnalyzeAsset = async (asset: MediaAsset) => {
    setAnalyzingId(asset.id);
    try {
      let base64Payload = asset.url;
      if (!base64Payload.startsWith('data:')) {
        const resp = await fetch(asset.url);
        if (!resp.ok) {
          throw new Error(`Could not load media asset (${resp.status}).`);
        }
        const blob = await resp.blob();
        if (blob.size > 20 * 1024 * 1024) {
          throw new Error('Media asset exceeds the 20 MB inline analysis limit.');
        }
        base64Payload = await new Promise<string>((resolve) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result || ''));
          r.readAsDataURL(blob);
        });
      } else if (base64Payload.length > 28 * 1024 * 1024) {
        throw new Error('Media asset exceeds the 20 MB inline analysis limit.');
      }
      const analysis = await analyzeMediaAsset({
        mediaBase64: base64Payload,
        mimeType: asset.mimeType,
        mediaKind: asset.type,
      });
      onChangeDraft((prev) => ({
        ...prev,
        media: prev.media.map((m) =>
          m.id === asset.id ? { ...m, analysisSummary: analysis.summary } : m
        ),
      }));
      onMediaAnalyzed(analysis);
      onNotify(t.mediaAnalyzedNotify, 'success');
    } catch (err) {
      onNotify((err as Error).message, 'error');
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleSearchPlaces = async () => {
    if (!locationQuery.trim()) return;
    setPlacesLoading(true);
    try {
      let lat: number | undefined;
      let lng: number | undefined;
      if (navigator.geolocation) {
        await new Promise<void>((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              lat = pos.coords.latitude;
              lng = pos.coords.longitude;
              resolve();
            },
            () => resolve(),
            { timeout: 3000 }
          );
        });
      }
      const res = await searchGroundedPlaces({
        query: locationQuery.trim(),
        latitude: lat,
        longitude: lng,
      });
      setPlaceResults(res.places);
      setPlaceSummary(res.summary);
    } catch (err) {
      onNotify((err as Error).message, 'error');
    } finally {
      setPlacesLoading(false);
    }
  };

  const PrivacyIcon =
    draft.privacy === 'public' ? Globe : draft.privacy === 'friends' ? Users : Lock;
  const privacyLabel =
    draft.privacy === 'public'
      ? t.privacyPublic
      : draft.privacy === 'friends'
      ? t.privacyFriends
      : t.privacyOnlyMe;

  const padClass =
    density === 'compact' ? 'p-3' : density === 'loose' ? 'p-5' : 'p-4';

  const renderMediaFrame = (asset: MediaAsset, className: string, overlayCount?: number) => {
    const isBroken = brokenMediaIds[asset.id];
    return (
      <div
        key={asset.id}
        className={`relative overflow-hidden bg-slate-100 dark:bg-slate-800 group ${className}`}
      >
        {asset.type === 'video' ? (
          <video
            src={asset.url}
            controls
            playsInline
            className="w-full h-full object-cover"
          />
        ) : isBroken ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-gradient-to-br from-slate-200 to-slate-100 dark:from-slate-800 dark:to-slate-900">
            <ImagePlus className="w-6 h-6 text-slate-400 mb-1" />
            <span className="text-xs text-slate-500 truncate max-w-full">{asset.name}</span>
          </div>
        ) : (
          <img
            src={asset.url}
            alt={asset.name}
            referrerPolicy="no-referrer"
            onError={() => setBrokenMediaIds((p) => ({ ...p, [asset.id]: true }))}
            className="w-full h-full object-cover"
          />
        )}

        {overlayCount && overlayCount > 0 ? (
          <div className="absolute inset-0 bg-black/60 flex items-center justify-center pointer-events-none">
            <span className="text-2xl font-bold text-white tabular-nums">+{overlayCount}</span>
          </div>
        ) : null}

        {/* Media Controls Overlay */}
        <div className="absolute top-2 right-2 flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => handleAnalyzeAsset(asset)}
            disabled={analyzingId === asset.id}
            title={t.analyzeWithAiTitle}
            className="p-1.5 rounded-lg bg-slate-900/80 text-white hover:bg-slate-900 text-xs flex items-center gap-1 cursor-pointer"
          >
            {analyzingId === asset.id ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ScanSearch className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => removeMedia(asset.id)}
            title={t.removeAssetTitle}
            className="p-1.5 rounded-lg bg-slate-900/80 text-white hover:bg-red-600 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  const renderMediaGrid = () => {
    const items = draft.media;
    if (items.length === 0) return null;

    if (items.length === 1) {
      return (
        <div className="w-full">
          {renderMediaFrame(items[0], 'w-full aspect-[4/3] max-h-[340px]')}
        </div>
      );
    }

    if (items.length === 2) {
      return (
        <div className="grid grid-cols-2 gap-1">
          {renderMediaFrame(items[0], 'aspect-[3/4]')}
          {renderMediaFrame(items[1], 'aspect-[3/4]')}
        </div>
      );
    }

    if (items.length === 3) {
      return (
        <div className="grid grid-cols-2 gap-1 h-[300px]">
          {renderMediaFrame(items[0], 'h-full')}
          <div className="grid grid-rows-2 gap-1 h-full">
            {renderMediaFrame(items[1], 'h-full')}
            {renderMediaFrame(items[2], 'h-full')}
          </div>
        </div>
      );
    }

    const extraCount = items.length - 4;
    return (
      <div className="grid grid-cols-2 gap-1">
        {renderMediaFrame(items[0], 'aspect-square')}
        {renderMediaFrame(items[1], 'aspect-square')}
        {renderMediaFrame(items[2], 'aspect-square')}
        {renderMediaFrame(items[3], 'aspect-square', extraCount > 0 ? extraCount : undefined)}
      </div>
    );
  };

  const actionLabel =
    selectedAction === 'publish'
      ? t.actionPublishNow
      : selectedAction === 'schedule'
      ? t.actionSchedulePost
      : t.actionSaveDraft;

  return (
    <div className="w-full max-w-[480px] mx-auto">
      {/* Centered Mobile Device Frame */}
      <div className="rounded-[28px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg overflow-hidden">
        {/* Subtle Mobile Frame Header */}
        <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/60">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {t.fbMobilePreview}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {draft.content.length} {t.charsLabel}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onOpenCategories}
              className="text-xs font-semibold text-slate-700 dark:text-slate-200 hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <LayoutGrid className="w-3.5 h-3.5" style={{ color: accentHex }} />
              <span>{t.templates12}</span>
            </button>
            <button
              type="button"
              onClick={onOpenStudio}
              className="text-xs font-semibold hover:underline cursor-pointer whitespace-nowrap"
              style={{ color: accentHex }}
            >
              {t.generateFormats}
            </button>
          </div>
        </div>

        {/* Active Content Category Bar */}
        <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-1.5 min-w-0 text-xs">
            <span className="text-slate-400 dark:text-slate-500 shrink-0">{t.categoryLabel}</span>
            <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
              {draft.categoryTitle || t.chooseCategory}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowFormatGuideModal(true)}
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
              title={t.fiveFormatsTooltip}
            >
              <BookOpen className="w-3 h-3" style={{ color: accentHex }} />
              <span>{t.fiveFormatsBtn}</span>
            </button>
            <button
              type="button"
              onClick={onOpenCategories}
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {t.browseCategoriesBtn}
            </button>
          </div>
        </div>

        {/* Format Selector Strip */}
        <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {POST_FORMAT_META.map((fmt) => {
            const active = draft.format === fmt.id;
            const coreInfo = CORE_POST_CONTENT_FORMATS.find((c) => c.id === fmt.id);
            const locFmt = formatLabel(fmt.id as PostFormat);
            return (
              <button
                key={fmt.id}
                type="button"
                title={
                  coreInfo
                    ? `${isBn ? coreInfo.bnTitle : coreInfo.title}: ${coreInfo.descriptionBn}`
                    : locFmt.shortDesc
                }
                onClick={() =>
                  onChangeDraft((prev) => ({
                    ...prev,
                    format: fmt.id as PostFormat,
                  }))
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1 ${
                  active
                    ? 'text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
                style={active ? { backgroundColor: accentHex } : undefined}
              >
                {coreInfo && (
                  <Star
                    className={`w-2.5 h-2.5 shrink-0 ${
                      active ? 'text-amber-300 fill-current' : 'text-amber-500 fill-current'
                    }`}
                  />
                )}
                <span>{locFmt.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Core Format Strategic Hint */}
        {activeCoreFormat && (
          <div className="px-4 py-1.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex items-center justify-between gap-2 text-[11px]">
            <p className="text-slate-600 dark:text-slate-300 truncate">
              <strong className="text-slate-900 dark:text-slate-100">
                {isBn ? activeCoreFormat.bnTitle : activeCoreFormat.title}:
              </strong>{' '}
              {activeCoreFormat.descriptionBn}
            </p>
            <button
              type="button"
              onClick={() => setShowFormatGuideModal(true)}
              className="font-semibold hover:underline shrink-0 cursor-pointer"
              style={{ color: accentHex }}
            >
              {t.guideBtn}
            </button>
          </div>
        )}

        {/* Facebook Post Card Surface */}
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {/* Post Author Header */}
          <div className={`${padClass} flex items-start justify-between gap-3`}>
            <div className="flex items-start gap-3 min-w-0">
              {avatarBroken || !brandProfile.avatarUrl ? (
                <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-sm font-bold text-slate-700 dark:text-slate-200 shrink-0">
                  {brandProfile.brandName.slice(0, 2).toUpperCase()}
                </div>
              ) : (
                <img
                  src={brandProfile.avatarUrl}
                  alt={brandProfile.brandName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarBroken(true)}
                  className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                />
              )}

              <div className="min-w-0">
                <div className="text-[14px] leading-snug text-slate-900 dark:text-slate-100">
                  <span className="font-semibold">{brandProfile.brandName}</span>
                  {brandProfile.verified && (
                    <BadgeCheck className="inline-block w-3.5 h-3.5 ml-1 -mt-0.5 text-[#1877F2]" />
                  )}
                  {draft.feelingActivity && (
                    <span className="text-slate-600 dark:text-slate-300 font-normal">
                      {' '}
                      {t.isFeelingPrefix ? `${t.isFeelingPrefix} ` : ''}
                      {feelingLabel(draft.feelingActivity)}
                    </span>
                  )}
                  {draft.checkInLocation && (
                    <span className="text-slate-600 dark:text-slate-300 font-normal">
                      {' '}
                      {t.atLocationPrefix}{' '}
                      {draft.checkInMapUri ? (
                        <a
                          href={draft.checkInMapUri}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-slate-900 dark:text-white hover:underline"
                        >
                          {draft.checkInLocation}
                        </a>
                      ) : (
                        <span className="font-medium text-slate-900 dark:text-white">
                          {draft.checkInLocation}
                        </span>
                      )}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  <span>{t.justNow}</span>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => setShowPrivacyModal(true)}
                    className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                    title={t.changePrivacyTitle}
                  >
                    <PrivacyIcon className="w-3.5 h-3.5" />
                    <span>{privacyLabel}</span>
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsEditingText((v) => !v)}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg cursor-pointer"
              title={isEditingText ? t.previewModeTitle : t.editTextTitle}
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>
          </div>

          {/* WYSIWYG Editor + Live Hashtag Highlighting */}
          <div
            className={`${
              isColoredCard
                ? `${activeBgStyle.cssClass} ${activeBgStyle.textColorClass} px-6 py-12 min-h-[220px] flex items-center justify-center text-center`
                : padClass
            }`}
          >
            <div className="relative w-full">
              {isEditingText ? (
                <div className="relative">
                  {/* Mirror layer for inline hashtag coloring */}
                  <div
                    aria-hidden="true"
                    className={`whitespace-pre-wrap break-words pointer-events-none ${
                      isColoredCard
                        ? 'text-xl font-bold leading-snug text-center min-h-[140px]'
                        : 'text-[15px] leading-relaxed min-h-[88px]'
                    }`}
                  >
                    {renderHighlightedText(draft.content, isColoredCard, t.composerPlaceholder)}
                    {'\n'}
                  </div>
                  <textarea
                    ref={textareaRef}
                    value={draft.content}
                    onChange={(e) =>
                      onChangeDraft((prev) => ({
                        ...prev,
                        content: e.target.value,
                      }))
                    }
                    placeholder={t.composerPlaceholder}
                    className={`absolute inset-0 w-full h-full resize-none bg-transparent text-transparent caret-blue-600 dark:caret-blue-400 focus:outline-none overflow-hidden ${
                      isColoredCard
                        ? 'text-xl font-bold leading-snug text-center caret-white'
                        : 'text-[15px] leading-relaxed'
                    }`}
                  />
                </div>
              ) : (
                <div
                  onClick={() => setIsEditingText(true)}
                  className={`whitespace-pre-wrap break-words cursor-text ${
                    isColoredCard
                      ? 'text-xl font-bold leading-snug text-center'
                      : 'text-[15px] leading-relaxed text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {renderHighlightedText(draft.content, isColoredCard, t.composerPlaceholder)}
                </div>
              )}
            </div>
          </div>

          {/* Format-Specific Canvas Renderers */}
          {draft.format === 'photo' && renderMediaGrid()}

          {draft.format === 'video' && (
            <div className="bg-slate-950">
              {draft.media.find((m) => m.type === 'video') ? (
                <video
                  src={draft.media.find((m) => m.type === 'video')?.url}
                  controls
                  playsInline
                  className="w-full aspect-video object-cover"
                />
              ) : draft.media[0] ? (
                <div className="relative aspect-video">
                  {brokenMediaIds[`vid_${draft.media[0].id}`] ? (
                    <div className="w-full h-full bg-slate-900" />
                  ) : (
                    <img
                      src={draft.media[0].url}
                      alt={draft.media[0].name}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenMediaIds((p) => ({ ...p, [`vid_${draft.media[0].id}`]: true }))
                      }
                      className="w-full h-full object-cover opacity-80"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent flex flex-col items-center justify-center text-white p-4 text-center">
                    <Video className="w-9 h-9 mb-2" />
                    <p className="text-sm font-semibold">{t.videoLandscapeReady}</p>
                    <p className="text-xs text-slate-300 mt-1">
                      {t.videoLandscapeHint}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="aspect-video flex flex-col items-center justify-center text-slate-400 p-6 text-center">
                  <Video className="w-8 h-8 mb-2" />
                  <p className="text-sm font-medium text-slate-200">{t.noVideoAttached}</p>
                  <button
                    type="button"
                    onClick={onOpenStudio}
                    className="mt-2 text-xs font-semibold text-blue-400 hover:underline cursor-pointer"
                  >
                    {t.generateVideoLink}
                  </button>
                </div>
              )}
            </div>
          )}

          {(draft.format === 'reels' || draft.format === 'stories') && (
            <div className="p-4 bg-slate-50 dark:bg-slate-950 flex justify-center">
              <div className="relative w-[240px] aspect-[9/16] rounded-2xl overflow-hidden bg-slate-900 border border-slate-700 shadow-md">
                {draft.media.find((m) => m.type === 'video') ? (
                  <video
                    src={draft.media.find((m) => m.type === 'video')?.url}
                    controls
                    playsInline
                    className="w-full h-full object-cover"
                  />
                ) : draft.media[0] && !brokenMediaIds[`reel_${draft.media[0].id}`] ? (
                  <img
                    src={draft.media[0].url}
                    alt={draft.media[0].name}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setBrokenMediaIds((p) => ({ ...p, [`reel_${draft.media[0].id}`]: true }))
                    }
                    className="w-full h-full object-cover"
                  />
                ) : null}

                {/* Story / Reel Contrast Scrim */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/40 pointer-events-none" />

                {draft.format === 'stories' && (
                  <div className="absolute top-2.5 left-2.5 right-2.5 flex gap-1">
                    <div className="h-1 flex-1 rounded-full bg-white" />
                    <div className="h-1 flex-1 rounded-full bg-white/40" />
                    <div className="h-1 flex-1 rounded-full bg-white/40" />
                  </div>
                )}

                <div className="absolute bottom-4 left-3 right-3 text-white space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    {draft.format === 'reels' ? (
                      <Film className="w-3.5 h-3.5" />
                    ) : (
                      <Bookmark className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {draft.format === 'reels' ? t.fbReelsLabel : t.fbStoryLabel}
                    </span>
                  </div>
                  {draft.format === 'stories' ? (
                    <>
                      <p className="text-sm font-bold leading-tight">
                        {draft.storyData.headline}
                      </p>
                      <div className="px-2.5 py-1.5 rounded-lg bg-white text-slate-900 text-xs font-semibold text-center">
                        {draft.storyData.stickerText}
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="text-xs text-slate-100 line-clamp-2">{draft.content}</p>
                      {draft.soundtrackTitle && (
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-200">
                          <Music2 className="w-3 h-3 shrink-0" />
                          <span className="truncate">{draft.soundtrackTitle}</span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {draft.format === 'live' && (
            <div className="p-4 space-y-3 bg-slate-950 text-white">
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-600 text-white text-xs font-bold">
                  <Radio className="w-3.5 h-3.5" />
                  <span>{t.liveBadge}</span>
                </div>
                <span className="text-xs text-slate-400">{draft.liveData.streamKeyLabel}</span>
              </div>
              <input
                type="text"
                value={draft.liveData.title}
                onChange={(e) =>
                  onChangeDraft((p) => ({
                    ...p,
                    liveData: { ...p.liveData, title: e.target.value },
                  }))
                }
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm font-semibold text-white"
              />
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-slate-400">{t.broadcastTalkingPoints}</p>
                {draft.liveData.talkingPoints.map((pt, i) => (
                  <div
                    key={i}
                    className="text-xs text-slate-200 bg-slate-900/80 border border-slate-800 rounded-lg px-3 py-2"
                  >
                    {i + 1}. {pt}
                  </div>
                ))}
              </div>
              <div className="text-xs bg-blue-950/60 border border-blue-800/50 rounded-lg px-3 py-2 text-blue-200">
                {t.pinnedCommentPrefix} {draft.liveData.pinnedComment}
              </div>
            </div>
          )}

          {draft.format === 'link' && (
            <div className="bg-slate-50 dark:bg-slate-950">
              {draft.linkPreview.imageUrl && !brokenMediaIds[`link_${draft.linkPreview.imageUrl}`] && (
                <img
                  src={draft.linkPreview.imageUrl}
                  alt={draft.linkPreview.title}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setBrokenMediaIds((p) => ({
                      ...p,
                      [`link_${draft.linkPreview.imageUrl}`]: true,
                    }))
                  }
                  className="w-full aspect-[1.91/1] object-cover"
                />
              )}
              <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5 flex-1">
                  <p className="text-[11px] font-medium text-slate-500 uppercase truncate">
                    {draft.linkPreview.domain}
                  </p>
                  <input
                    type="text"
                    value={draft.linkPreview.title}
                    onChange={(e) =>
                      onChangeDraft((p) => ({
                        ...p,
                        linkPreview: { ...p.linkPreview, title: e.target.value },
                      }))
                    }
                    className="w-full bg-transparent text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {draft.linkPreview.description}
                  </p>
                </div>
                <span className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0">
                  {draft.linkPreview.ctaLabel}
                </span>
              </div>
            </div>
          )}

          {draft.format === 'carousel' && (
            <div className="p-3 bg-slate-50 dark:bg-slate-950 overflow-x-auto flex gap-3 no-scrollbar">
              {draft.carouselCards.map((card, idx) => (
                <div
                  key={card.id}
                  className="w-[220px] shrink-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
                >
                  {brokenMediaIds[`carousel_${card.id}_${card.imageUrl}`] || !card.imageUrl ? (
                    <div className="w-full aspect-square bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                      <ImagePlus className="w-6 h-6" />
                    </div>
                  ) : (
                    <img
                      src={card.imageUrl}
                      alt={card.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenMediaIds((p) => ({
                          ...p,
                          [`carousel_${card.id}_${card.imageUrl}`]: true,
                        }))
                      }
                      className="w-full aspect-square object-cover"
                    />
                  )}
                  <div className="p-3 space-y-1.5">
                    <input
                      type="text"
                      value={card.title}
                      onChange={(e) =>
                        onChangeDraft((p) => ({
                          ...p,
                          carouselCards: p.carouselCards.map((c, i) =>
                            i === idx ? { ...c, title: e.target.value } : c
                          ),
                        }))
                      }
                      className="w-full text-xs font-semibold text-slate-900 dark:text-slate-100 bg-transparent focus:outline-none"
                    />
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                      {card.description}
                    </p>
                    <div className="pt-1">
                      <span className="inline-block w-full text-center py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {card.ctaLabel}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {draft.format === 'poll' && (
            <div className="p-4 space-y-2.5 bg-slate-50/60 dark:bg-slate-950/60">
              <input
                type="text"
                value={draft.poll.question}
                onChange={(e) =>
                  onChangeDraft((p) => ({
                    ...p,
                    poll: { ...p.poll, question: e.target.value },
                  }))
                }
                className="w-full text-sm font-semibold text-slate-900 dark:text-slate-100 bg-transparent border-b border-slate-200 dark:border-slate-800 pb-1.5 focus:outline-none"
              />
              <div className="space-y-2">
                {draft.poll.options.map((opt, idx) => {
                  const pct = pollVotes[idx] ?? 25;
                  const isPicked = votedOption === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setVotedOption(idx);
                        setPollVotes((prev) =>
                          prev.map((v, i) => (i === idx ? Math.min(80, v + 5) : Math.max(5, v - 2)))
                        );
                      }}
                      className={`w-full relative overflow-hidden rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium flex items-center justify-between cursor-pointer transition-colors ${
                        isPicked
                          ? 'border-blue-600 text-slate-900 dark:text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span
                        className="absolute inset-y-0 left-0 bg-blue-500/15 transition-all"
                        style={{ width: `${votedOption !== null ? pct : 0}%` }}
                      />
                      <span className="relative z-10">{opt}</span>
                      {votedOption !== null && (
                        <span className="relative z-10 tabular-nums font-semibold">{pct}%</span>
                      )}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500">
                {t.pollDurationPrefix} {draft.poll.durationDays} {t.pollDaysSuffix}
              </p>
            </div>
          )}

          {/* Attached Voiceover / Soundtrack Audio Bar */}
          {(draft.soundtrackUrl || draft.voiceoverUrl) && (
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 space-y-2">
              {draft.voiceoverUrl && (
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {t.ttsVoiceoverLabel}
                  </span>
                  <audio src={draft.voiceoverUrl} controls className="h-8 flex-1" />
                </div>
              )}
              {draft.soundtrackUrl && (
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {t.lyriaTrackLabel}
                  </span>
                  <audio src={draft.soundtrackUrl} controls className="h-8 flex-1" />
                </div>
              )}
            </div>
          )}

          {/* Facebook Engagement Reaction Bar */}
          <div className="px-4 py-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#1877F2] text-white">
                <ThumbsUp className="w-2.5 h-2.5" />
              </span>
              <span className="tabular-nums">128</span>
            </div>
            <div className="flex items-center gap-3 tabular-nums">
              <span>{t.commentsCount}</span>
              <span>{t.sharesCount}</span>
            </div>
          </div>

          <div className="grid grid-cols-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <div className="py-2.5 flex items-center justify-center gap-1.5">
              <ThumbsUp className="w-4 h-4" />
              <span>{t.likeAction}</span>
            </div>
            <div className="py-2.5 flex items-center justify-center gap-1.5">
              <MessageCircle className="w-4 h-4" />
              <span>{t.commentAction}</span>
            </div>
            <div className="py-2.5 flex items-center justify-center gap-1.5">
              <Share2 className="w-4 h-4" />
              <span>{t.shareAction}</span>
            </div>
          </div>
        </div>

        {/* Composer Customization & Reordering Tray */}
        <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-4">
          {/* Background Style Carousel (auto-disabled if >130 chars or media attached) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5" />
                {t.backgroundStyleLabel}
              </span>
              {bgDisabled ? (
                <span className="text-[11px] text-amber-600 dark:text-amber-400">
                  {t.bgDisabledPrefix} (
                  {draft.format !== 'text'
                    ? t.bgTextOnlyReason
                    : draft.media.length > 0
                    ? t.bgMediaAttachedReason
                    : t.bgTooLongReason}
                  )
                </span>
              ) : (
                <span className="text-[11px] text-slate-500 tabular-nums">
                  {draft.content.length}/130 {t.charsLabel}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
              {BACKGROUND_STYLES.map((bg) => {
                const isSelected = draft.backgroundStyleId === bg.id && !bgDisabled;
                return (
                  <button
                    key={bg.id}
                    type="button"
                    disabled={bgDisabled}
                    onClick={() =>
                      onChangeDraft((prev) => ({
                        ...prev,
                        backgroundStyleId: bg.id,
                      }))
                    }
                    title={bgStyleLabel(bg.id, bg.label)}
                    className={`w-9 h-9 rounded-lg border shrink-0 transition-transform cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                      bg.id === 'none'
                        ? 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700'
                        : `${bg.cssClass} border-transparent`
                    } ${isSelected ? 'ring-2 ring-blue-600 ring-offset-2 dark:ring-offset-slate-950 scale-105' : ''}`}
                  />
                );
              })}
            </div>
          </div>

          {/* Media Reordering Strip (if >1 media items) */}
          {draft.media.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.mediaOrderLabel} ({draft.media.length})
              </p>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {draft.media.map((m, idx) => (
                  <div
                    key={m.id}
                    className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shrink-0"
                  >
                    <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300 max-w-[90px] truncate">
                      {idx + 1}. {m.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => moveMedia(idx, -1)}
                      disabled={idx === 0}
                      className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                      title={t.moveEarlierTitle}
                    >
                      <ArrowLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveMedia(idx, 1)}
                      disabled={idx === draft.media.length - 1}
                      className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                      title={t.moveLaterTitle}
                    >
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Micro-Utilities Bar */}
          <div className="grid grid-cols-4 gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              multiple
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-1 py-2 px-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer min-h-[44px]"
            >
              <Upload className="w-4 h-4 text-emerald-600" />
              <span className="whitespace-nowrap">{t.utilMedia}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowFeelingModal(true)}
              className="flex flex-col items-center justify-center gap-1 py-2 px-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer min-h-[44px]"
            >
              <Smile className="w-4 h-4 text-amber-500" />
              <span className="whitespace-nowrap">{t.utilFeeling}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowLocationModal(true)}
              className="flex flex-col items-center justify-center gap-1 py-2 px-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer min-h-[44px]"
            >
              <MapPin className="w-4 h-4 text-rose-500" />
              <span className="whitespace-nowrap">{t.utilCheckIn}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPrivacyModal(true)}
              className="flex flex-col items-center justify-center gap-1 py-2 px-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer min-h-[44px]"
            >
              <PrivacyIcon className="w-4 h-4 text-blue-600" />
              <span className="whitespace-nowrap">{privacyLabel}</span>
            </button>
          </div>

          {/* Multi-Action Publish / Schedule / Draft Split Button */}
          <div ref={actionMenuRef} className="relative flex items-stretch gap-1">
            <button
              type="button"
              onClick={() => onActionSelect(selectedAction)}
              style={{ backgroundColor: accentHex }}
              className="flex-1 h-11 rounded-l-xl text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{actionLabel}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowActionMenu((v) => !v)}
              style={{ backgroundColor: accentHex }}
              aria-label={t.chooseWorkflowAria}
              className="w-11 h-11 rounded-r-xl text-white flex items-center justify-center hover:opacity-90 cursor-pointer"
            >
              <ChevronDown className="w-4 h-4" />
            </button>

            {showActionMenu && (
              <div className="absolute bottom-13 right-0 w-56 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl py-1.5 z-30">
                {(
                  [
                    { id: 'publish', label: t.actionPublishNow, sub: t.actionPublishSub },
                    { id: 'schedule', label: t.actionSchedulePost, sub: t.actionScheduleSub },
                    { id: 'draft', label: t.actionSaveDraft, sub: t.actionDraftSub },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setSelectedAction(opt.id);
                      setShowActionMenu(false);
                      onActionSelect(opt.id);
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {opt.label}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{opt.sub}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Privacy Selector Modal */}
      {showPrivacyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.modalAudiencePrivacy}
              </h3>
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {(
                [
                  { id: 'public', label: t.privacyPublic, desc: t.privacyPublicDesc, Icon: Globe },
                  { id: 'friends', label: t.privacyFriends, desc: t.privacyFriendsDesc, Icon: Users },
                  { id: 'only_me', label: t.privacyOnlyMe, desc: t.privacyOnlyMeDesc, Icon: Lock },
                ] as Array<{
                  id: PrivacySetting;
                  label: string;
                  desc: string;
                  Icon: React.ComponentType<{ className?: string }>;
                }>
              ).map(({ id, label, desc, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onChangeDraft((p) => ({ ...p, privacy: id }));
                    setShowPrivacyModal(false);
                  }}
                  className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left cursor-pointer ${
                    draft.privacy === id
                      ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <Icon className="w-5 h-5 text-slate-700 dark:text-slate-300 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {label}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Feeling / Activity Tag Builder Modal */}
      {showFeelingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.modalFeelingTitle}
              </h3>
              <button
                type="button"
                onClick={() => setShowFeelingModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 max-h-64 overflow-y-auto">
              {FEELING_ACTIVITY_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    onChangeDraft((p) => ({ ...p, feelingActivity: opt }));
                    setShowFeelingModal(false);
                  }}
                  className={`px-3.5 py-2.5 rounded-xl border text-left text-sm cursor-pointer ${
                    draft.feelingActivity === opt
                      ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30 font-semibold'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {feelingLabel(opt)}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                onChangeDraft((p) => ({ ...p, feelingActivity: '' }));
                setShowFeelingModal(false);
              }}
              className="w-full py-2 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              {t.clearFeelingBtn}
            </button>
          </div>
        </div>
      )}

      {/* Check-In Location Finder Modal (with Google Maps Grounding) */}
      {showLocationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.modalCheckInTitle}
              </h3>
              <button
                type="button"
                onClick={() => setShowLocationModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={locationQuery}
                onChange={(e) => setLocationQuery(e.target.value)}
                placeholder={t.searchLocationPlaceholder}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <button
                type="button"
                onClick={handleSearchPlaces}
                disabled={placesLoading}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {placesLoading ? t.searchingText : t.findPlacesBtn}
              </button>
            </div>

            {placeSummary && (
              <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800 max-h-28 overflow-y-auto">
                {placeSummary}
              </p>
            )}

            <div className="space-y-2 max-h-52 overflow-y-auto">
              {placeResults.map((pl, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {pl.name}
                    </p>
                    {pl.snippet && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                        {pl.snippet}
                      </p>
                    )}
                    {pl.uri && (
                      <a
                        href={pl.uri}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline mt-1"
                      >
                        <span>{t.viewOnGoogleMaps}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeDraft((p) => ({
                        ...p,
                        checkInLocation: pl.name,
                        checkInMapUri: pl.uri,
                      }));
                      setShowLocationModal(false);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    {t.selectBtn}
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => {
                  onChangeDraft((p) => ({
                    ...p,
                    checkInLocation: locationQuery.trim(),
                    checkInMapUri: undefined,
                  }));
                  setShowLocationModal(false);
                }}
                className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                {t.useCustomTextPrefix} "{locationQuery || t.noneWord}"
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeDraft((p) => ({
                    ...p,
                    checkInLocation: '',
                    checkInMapUri: undefined,
                  }));
                  setLocationQuery('');
                  setShowLocationModal(false);
                }}
                className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                {t.clearCheckInBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5 Core Post Content Formats Strategy Modal */}
      {showFormatGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="5 Core Post Content Formats"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg max-h-[88vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {POST_CONTENT_FORMAT_STRATEGY_NOTE.titleBn} ({POST_CONTENT_FORMAT_STRATEGY_NOTE.titleEn})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.clickFormatToSwitch}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFormatGuideModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                aria-label={t.cancelBtn}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 rounded-xl p-3.5">
                {POST_CONTENT_FORMAT_STRATEGY_NOTE.rationaleBn}
              </p>

              <div className="space-y-2.5">
                {CORE_POST_CONTENT_FORMATS.map((fmt, idx) => {
                  const isActive = draft.format === fmt.id;
                  return (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => {
                        onChangeDraft((prev) => ({
                          ...prev,
                          format: fmt.id,
                          backgroundStyleId: 'none',
                        }));
                        setShowFormatGuideModal(false);
                        onNotify(
                          isBn
                            ? `কম্পোজার "${fmt.bnTitle}" ফরম্যাটে পরিবর্তন করা হয়েছে।`
                            : `Switched composer to ${fmt.title} (${fmt.bnTitle}).`,
                          'success'
                        );
                      }}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer space-y-2 ${
                        isActive
                          ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-950/40'
                      }`}
                      style={isActive ? { borderColor: accentHex } : undefined}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-5 h-5 rounded-md text-[11px] font-bold text-white flex items-center justify-center shrink-0"
                            style={{ backgroundColor: accentHex }}
                          >
                            {idx + 1}
                          </span>
                          <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {isBn ? fmt.bnTitle : fmt.title}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            · {isBn ? fmt.title : fmt.bnTitle}
                          </span>
                        </div>
                        <span className="text-[11px] font-semibold uppercase text-slate-500">
                          {isActive ? t.activeBadge : t.useFormatBadge}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        {fmt.descriptionBn}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {fmt.bestForTags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-medium text-slate-600 dark:text-slate-300"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
