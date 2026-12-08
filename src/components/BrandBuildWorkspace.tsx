import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FolderOpen,
  ImagePlus,
  Layers,
  Loader2,
  Palette,
  PenSquare,
  Plus,
  Shapes,
  Sparkles,
  Sticker,
  Trash2,
  Type,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  CORE_POST_CONTENT_FORMATS,
  POST_CONTENT_FORMAT_STRATEGY_NOTE,
} from '../data/defaults';
import { POST_CONTENT_CATEGORIES } from '../data/postCategories';
import { analyzeFacebookPage } from '../services/agentApi';
import { CreateBrandKitModal } from './CreateBrandKitModal';
import { useLanguage } from '../i18n/LanguageContext';
import {
  AccentPreset,
  BrandBuildSection,
  BrandColourToken,
  BrandGraphicItem,
  BrandKit,
  BrandLogoItem,
  BrandStickerItem,
  CustomizationSettings,
  MediaAsset,
  PostFormat,
  ScheduledPostItem,
  TypographyPreset,
} from '../types/marketing';

interface BrandBuildWorkspaceProps {
  brandKits: BrandKit[];
  activeKitId: string;
  posts: ScheduledPostItem[];
  customization: CustomizationSettings;
  metaAccessToken?: string;
  accentHex: string;
  onSelectKit: (kitId: string) => void;
  onUpdateKit: (updated: BrandKit) => void;
  onCreateKit: (newKit: BrandKit) => void;
  onOpenTemplates: (categoryId?: string) => void;
  onApplyLogoAsAvatar: (imageUrl: string, label: string) => void;
  onAttachMediaToComposer: (asset: MediaAsset, switchToFormat?: PostFormat) => void;
  onApplyStickerToComposer: (sticker: BrandStickerItem) => void;
  onApplyColourAccent: (accent: AccentPreset, hex: string, name: string) => void;
  onApplyTypography: (preset: TypographyPreset, familyName: string) => void;
  onSendGuidelinesToStudio: (pitch: string, script: string) => void;
  onJumpToComposer: () => void;
  onNotify: (msg: string, type?: 'info' | 'error' | 'success') => void;
}

const SIDEBAR_GROUP_CONFIG: Array<{
  headingKey?: 'grpIdentity' | 'grpBrandElements';
  items: Array<{
    id: BrandBuildSection;
    labelKey:
      | 'secAllAssets'
      | 'secGuidelines'
      | 'secLogos'
      | 'secColours'
      | 'secFonts'
      | 'secStickers'
      | 'secGraphics'
      | 'secCharts';
    Icon: React.ComponentType<{ className?: string }>;
  }>;
}> = [
  {
    items: [
      { id: 'all_assets', labelKey: 'secAllAssets', Icon: FolderOpen },
      { id: 'guidelines', labelKey: 'secGuidelines', Icon: BookOpen },
    ],
  },
  {
    headingKey: 'grpIdentity',
    items: [
      { id: 'logos', labelKey: 'secLogos', Icon: Layers },
      { id: 'colours', labelKey: 'secColours', Icon: Palette },
      { id: 'fonts', labelKey: 'secFonts', Icon: Type },
    ],
  },
  {
    headingKey: 'grpBrandElements',
    items: [
      { id: 'stickers', labelKey: 'secStickers', Icon: Sticker },
      { id: 'graphics', labelKey: 'secGraphics', Icon: Shapes },
      { id: 'charts', labelKey: 'secCharts', Icon: BarChart3 },
    ],
  },
];

function mapHexToNearestAccent(hex: string): AccentPreset {
  const normalized = hex.toLowerCase();
  if (normalized.includes('059669') || normalized.includes('10b981') || normalized.includes('16a34a')) {
    return 'emerald';
  }
  if (normalized.includes('4f46e5') || normalized.includes('6366f1') || normalized.includes('7c3aed')) {
    return 'indigo';
  }
  if (normalized.includes('0f172a') || normalized.includes('1e293b') || normalized.includes('111827')) {
    return 'slate';
  }
  return 'facebook';
}

export const BrandBuildWorkspace: React.FC<BrandBuildWorkspaceProps> = ({
  brandKits,
  activeKitId,
  posts,
  customization,
  metaAccessToken,
  accentHex,
  onSelectKit,
  onUpdateKit,
  onCreateKit,
  onOpenTemplates,
  onApplyLogoAsAvatar,
  onAttachMediaToComposer,
  onApplyStickerToComposer,
  onApplyColourAccent,
  onApplyTypography,
  onSendGuidelinesToStudio,
  onJumpToComposer,
  onNotify,
}) => {
  const { isBn, t, statusLabel } = useLanguage();
  const [section, setSection] = useState<BrandBuildSection>('all_assets');
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  // Quick add / create modals
  const [showNewKitModal, setShowNewKitModal] = useState(false);

  const [showQuickAddMenu, setShowQuickAddMenu] = useState(false);
  const [newColourName, setNewColourName] = useState('Brand Accent');
  const [newColourHex, setNewColourHex] = useState('#1877F2');
  const [newColourRole, setNewColourRole] = useState<BrandColourToken['role']>('Accent');

  const [newStickerTitle, setNewStickerTitle] = useState('');
  const [newStickerHeadline, setNewStickerHeadline] = useState('');
  const [newStickerSubline, setNewStickerSubline] = useState('');
  const [newStickerBg, setNewStickerBg] = useState('#0F172A');

  const [doRuleInput, setDoRuleInput] = useState('');
  const [dontRuleInput, setDontRuleInput] = useState('');
  const [fbSyncUrl, setFbSyncUrl] = useState('');
  const [syncingFb, setSyncingFb] = useState(false);
  const [syncSources, setSyncSources] = useState<Array<{ title: string; uri: string }>>([]);

  const logoUploadRef = useRef<HTMLInputElement | null>(null);
  const graphicUploadRef = useRef<HTMLInputElement | null>(null);

  const activeKit = useMemo(
    () => brandKits.find((k) => k.id === activeKitId) || brandKits[0],
    [brandKits, activeKitId]
  );

  useEffect(() => {
    setFbSyncUrl(activeKit.profile.facebookPageUrl || '');
    setSyncSources([]);
  }, [activeKit.id, activeKit.profile.facebookPageUrl]);

  useEffect(() => {
    setBrokenImages((prev) => {
      const next = { ...prev };
      delete next[`header_${activeKit.id}`];
      delete next[`sidebar_${activeKit.id}`];
      delete next[`card_logo_${activeKit.id}`];
      return next;
    });
  }, [activeKit.id, activeKit.profile.avatarUrl]);

  useEffect(() => {
    setBrokenImages((prev) => {
      if (!prev[`card_gfx_${activeKit.id}`]) return prev;
      const next = { ...prev };
      delete next[`card_gfx_${activeKit.id}`];
      return next;
    });
  }, [activeKit.id, activeKit.graphics]);

  // Derived real data for Charts section
  const categoryFormatChartData = useMemo(() => {
    const counts = CORE_POST_CONTENT_FORMATS.map((cf, idx) => {
      const matchingCats = POST_CONTENT_CATEGORIES.filter((c) => c.recommendedFormat === cf.id);
      const colors = ['#1877F2', '#4F46E5', '#059669', '#D97706', '#0F172A'];
      return {
        id: cf.id,
        title: cf.title,
        bnTitle: cf.bnTitle,
        count: matchingCats.length,
        categoryNames: matchingCats.map((c) => (isBn ? c.bnTitle : c.title)),
        color: colors[idx % colors.length],
      };
    });
    const total = counts.reduce((sum, item) => sum + item.count, 0) || 1;
    return { items: counts, total };
  }, [isBn]);

  const pipelineStatusData = useMemo(() => {
    const statuses: Array<{ label: string; count: number; color: string }> = [
      { label: statusLabel('Published'), count: posts.filter((p) => p.status === 'Published').length, color: '#059669' },
      { label: statusLabel('Scheduled'), count: posts.filter((p) => p.status === 'Scheduled').length, color: '#1877F2' },
      { label: statusLabel('Draft'), count: posts.filter((p) => p.status === 'Draft').length, color: '#D97706' },
      { label: statusLabel('Failed'), count: posts.filter((p) => p.status === 'Failed').length, color: '#DC2626' },
    ];
    const maxCount = Math.max(1, ...statuses.map((s) => s.count));
    return { statuses, maxCount, total: posts.length };
  }, [posts, statusLabel]);

  const markBroken = (key: string) => {
    setBrokenImages((prev) => ({ ...prev, [key]: true }));
  };

  const handleCopyHex = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
      setCopiedHex(hex);
      setTimeout(() => setCopiedHex((curr) => (curr === hex ? null : curr)), 1600);
      onNotify(isBn ? `${hex} ক্লিপবোর্ডে কপি হয়েছে।` : `Copied ${hex} to clipboard.`, 'info');
    } catch {
      onNotify(isBn ? `রঙের কোড: ${hex}` : `Colour code: ${hex}`, 'info');
    }
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.readAsDataURL(file);
    });
    const nextLogo: BrandLogoItem = {
      id: `logo_${Date.now()}`,
      label: file.name.replace(/\.[^.]+$/, ''),
      variant: 'primary',
      imageUrl: dataUrl,
      wordmark: activeKit.profile.brandName,
      usageNote: isBn ? 'আপলোডকৃত কাস্টম ব্র্যান্ড লোগো।' : 'Uploaded custom brand logo asset.',
    };
    onUpdateKit({
      ...activeKit,
      logos: [nextLogo, ...activeKit.logos],
    });
    e.target.value = '';
    onNotify(
      isBn ? `লোগো "${nextLogo.label}" ব্র্যান্ড বিল্ডে যুক্ত হয়েছে।` : `Added logo "${nextLogo.label}" to Brand Build.`,
      'success'
    );
  };

  const handleUploadGraphic = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.readAsDataURL(file);
    });
    const nextGraphic: BrandGraphicItem = {
      id: `gfx_${Date.now()}`,
      title: file.name.replace(/\.[^.]+$/, ''),
      categoryLabel: isBn ? 'আপলোডকৃত ব্র্যান্ড উপাদান' : 'Uploaded Brand Element',
      aspectRatio: '4:3',
      imageUrl: dataUrl,
      captionHint: activeKit.profile.defaultProductPitch,
    };
    onUpdateKit({
      ...activeKit,
      graphics: [nextGraphic, ...activeKit.graphics],
    });
    e.target.value = '';
    onNotify(
      isBn ? `গ্রাফিক "${nextGraphic.title}" ব্র্যান্ড উপাদানে যুক্ত হয়েছে।` : `Added graphic "${nextGraphic.title}" to Brand Elements.`,
      'success'
    );
  };

  const handleAddColour = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColourName.trim()) return;
    const token: BrandColourToken = {
      id: `col_${Date.now()}`,
      name: newColourName.trim(),
      hex: newColourHex.toUpperCase(),
      role: newColourRole,
    };
    onUpdateKit({
      ...activeKit,
      colours: [...activeKit.colours, token],
    });
    setNewColourName('');
    onNotify(
      isBn ? `${token.name} (${token.hex}) প্যালেটে যুক্ত হয়েছে।` : `Added ${token.name} (${token.hex}) to palette.`,
      'success'
    );
  };

  const handleAddSticker = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStickerHeadline.trim()) return;
    const sticker: BrandStickerItem = {
      id: `stk_${Date.now()}`,
      title: newStickerTitle.trim() || newStickerHeadline.trim(),
      headline: newStickerHeadline.trim().toUpperCase(),
      subline: newStickerSubline.trim() || activeKit.profile.pageHandle,
      bgHex: newStickerBg,
      textHex: '#FFFFFF',
      targetFormat: 'stories',
    };
    onUpdateKit({
      ...activeKit,
      stickers: [sticker, ...activeKit.stickers],
    });
    setNewStickerTitle('');
    setNewStickerHeadline('');
    setNewStickerSubline('');
    onNotify(
      isBn ? `স্টিকার "${sticker.title}" তৈরি হয়েছে।` : `Created sticker "${sticker.title}".`,
      'success'
    );
  };

  const handleSyncFromFacebook = async () => {
    const targetUrl = (fbSyncUrl || activeKit.profile.facebookPageUrl || '').trim();
    if (!targetUrl) {
      onNotify(isBn ? 'প্রথমে একটি ফেসবুক পেজ লিংক লিখুন।' : 'Enter a Facebook Page URL first.', 'error');
      return;
    }
    setSyncingFb(true);
    setSyncSources([]);
    try {
      const { profile, sources } = await analyzeFacebookPage(targetUrl, metaAccessToken);
      onUpdateKit({
        ...activeKit,
        profile: {
          ...activeKit.profile,
          facebookPageUrl: profile.facebookPageUrl || targetUrl,
          brandName: profile.brandName || activeKit.profile.brandName,
          pageHandle: profile.pageHandle || activeKit.profile.pageHandle,
          avatarUrl: profile.avatarUrl || activeKit.profile.avatarUrl,
          industry: profile.industry || activeKit.profile.industry,
          websiteUrl: profile.websiteUrl || activeKit.profile.websiteUrl,
          brandVoice: profile.brandVoice || activeKit.profile.brandVoice,
          targetAudience: profile.targetAudience || activeKit.profile.targetAudience,
          defaultProductPitch: profile.defaultProductPitch || activeKit.profile.defaultProductPitch,
          defaultVideoScript: profile.defaultVideoScript || activeKit.profile.defaultVideoScript,
          defaultHashtags:
            profile.defaultHashtags && profile.defaultHashtags.length > 0
              ? profile.defaultHashtags
              : activeKit.profile.defaultHashtags,
          verified: typeof profile.verified === 'boolean' ? profile.verified : activeKit.profile.verified,
        },
      });
      setSyncSources(sources);
      onNotify(
        isBn
          ? `ফেসবুক পেজ থেকে ব্র্যান্ড কিট "${profile.brandName || activeKit.profile.brandName}" সিঙ্ক হয়েছে।`
          : `Synced Brand Kit "${profile.brandName || activeKit.profile.brandName}" from Facebook Page.`,
        'success'
      );
    } catch (err) {
      onNotify((err as Error).message, 'error');
    } finally {
      setSyncingFb(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden grid grid-cols-1 lg:grid-cols-[260px_1fr] min-h-[680px]">
        {/* Left Sidebar Navigation (Mirrors Brand Build Architecture) */}
        <aside className="border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 flex flex-col gap-5">
          {/* Top Template Action Link */}
          <button
            type="button"
            onClick={() => onOpenTemplates()}
            className="w-full px-3 py-2 rounded-lg text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/80 transition-colors flex items-center justify-between gap-2 cursor-pointer"
          >
            <span className="truncate">{t.allBrandTemplates12}</span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>

          <div className="h-px bg-slate-200 dark:bg-slate-800" />

          {/* Active Brand Kit Switcher */}
          <div className="space-y-2">
            <label
              htmlFor="brand-kit-switcher"
              className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block px-1"
            >
              {t.activeBrandKitLabel}
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1.5">
              {brokenImages[`sidebar_${activeKit.id}`] || !activeKit.profile.avatarUrl ? (
                <div className="w-7 h-7 rounded-lg bg-slate-900 dark:bg-slate-700 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  {activeKit.profile.brandName.slice(0, 2).toUpperCase()}
                </div>
              ) : (
                <img
                  src={activeKit.profile.avatarUrl}
                  alt={activeKit.profile.brandName}
                  referrerPolicy="no-referrer"
                  onError={() => markBroken(`sidebar_${activeKit.id}`)}
                  className="w-7 h-7 rounded-lg object-cover shrink-0"
                />
              )}
              <select
                id="brand-kit-switcher"
                value={activeKit.id}
                onChange={(e) => onSelectKit(e.target.value)}
                className="flex-1 min-w-0 bg-transparent text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none cursor-pointer truncate"
              >
                {brandKits.map((kit) => (
                  <option key={kit.id} value={kit.id}>
                    {kit.profile.brandName}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => setShowNewKitModal(true)}
              className="w-full px-3 py-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-slate-400 text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.newBrandKitBtn}</span>
            </button>
          </div>

          {/* Section Nav Groups */}
          <nav aria-label={t.navBrandBuild} className="space-y-4">
            {SIDEBAR_GROUP_CONFIG.map((group, gIdx) => (
              <div key={gIdx} className="space-y-1">
                {group.headingKey && (
                  <p className="px-3 pt-1 pb-1 text-xs font-bold text-slate-900 dark:text-slate-100">
                    {t[group.headingKey]}
                  </p>
                )}
                {group.items.map(({ id, labelKey, Icon }) => {
                  const isActive = section === id;
                  return (
                    <div key={id} className="relative flex items-center">
                      <button
                        type="button"
                        onClick={() => setSection(id)}
                        className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-semibold'
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{t[labelKey]}</span>
                        </span>
                      </button>
                      {id === 'all_assets' && (
                        <button
                          type="button"
                          onClick={() => setShowQuickAddMenu((v) => !v)}
                          title={t.quickAddAssetTitle}
                          aria-label={t.quickAddAssetTitle}
                          className="absolute right-2 p-1 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-white/80 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </nav>

          {showQuickAddMenu && (
            <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1 text-xs">
              <p className="px-2 py-1 text-[11px] font-semibold text-slate-500">{t.quickAddAssetTitle}</p>
              <button
                type="button"
                onClick={() => {
                  setSection('logos');
                  setShowQuickAddMenu(false);
                  logoUploadRef.current?.click();
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {t.quickUploadLogo}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSection('colours');
                  setShowQuickAddMenu(false);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {t.quickAddColour}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSection('stickers');
                  setShowQuickAddMenu(false);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {t.quickCreateSticker}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSection('graphics');
                  setShowQuickAddMenu(false);
                  graphicUploadRef.current?.click();
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {t.quickUploadGraphic}
              </button>
            </div>
          )}

          {/* Hidden File Inputs */}
          <input
            ref={logoUploadRef}
            type="file"
            accept="image/*"
            onChange={handleUploadLogo}
            className="hidden"
          />
          <input
            ref={graphicUploadRef}
            type="file"
            accept="image/*"
            onChange={handleUploadGraphic}
            className="hidden"
          />
        </aside>

        {/* Right Brand Canvas */}
        <div className="p-6 sm:p-8 space-y-8 bg-white dark:bg-slate-900">
          {/* Brand Top Identity Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3.5 min-w-0">
              {brokenImages[`header_${activeKit.id}`] || !activeKit.profile.avatarUrl ? (
                <div className="w-12 h-12 rounded-2xl bg-slate-900 dark:bg-slate-800 text-white text-base font-bold flex items-center justify-center shrink-0">
                  {activeKit.profile.brandName.slice(0, 2).toUpperCase()}
                </div>
              ) : (
                <img
                  src={activeKit.profile.avatarUrl}
                  alt={activeKit.profile.brandName}
                  referrerPolicy="no-referrer"
                  onError={() => markBroken(`header_${activeKit.id}`)}
                  className="w-12 h-12 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                />
              )}
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate font-display">
                  {activeKit.profile.brandName}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {activeKit.profile.pageHandle} <span aria-hidden="true">·</span>{' '}
                  {activeKit.profile.industry}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onSendGuidelinesToStudio(
                    activeKit.profile.defaultProductPitch,
                    activeKit.profile.defaultVideoScript
                  )
                }
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" style={{ color: accentHex }} />
                <span>{t.sendToStudioBtn}</span>
              </button>
              <button
                type="button"
                onClick={onJumpToComposer}
                style={{ backgroundColor: accentHex }}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white hover:opacity-90 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <PenSquare className="w-3.5 h-3.5" />
                <span>{t.openComposerBtn}</span>
              </button>
            </div>
          </div>

          {/* SECTION 1: ALL ASSETS (Visual Brand Overview matching Reference Layout) */}
          {section === 'all_assets' && (
            <div className="space-y-8">
              {/* Identity Showcase Row */}
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 font-display">
                    {t.grpIdentity}
                  </h2>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {activeKit.logos.length} {t.secLogos} · {activeKit.colours.length} {t.swatchesCountLabel} ·{' '}
                    {activeKit.fonts.length} {t.secFonts}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {/* Card 1: Logos */}
                  <button
                    type="button"
                    onClick={() => setSection('logos')}
                    className="group text-left space-y-2 cursor-pointer"
                  >
                    <div className="aspect-[16/10] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 flex flex-col items-center justify-center p-5 relative transition-transform group-hover:scale-[1.01]">
                      <div className="flex items-center gap-3">
                        {activeKit.profile.avatarUrl && !brokenImages[`card_logo_${activeKit.id}`] ? (
                          <img
                            src={activeKit.profile.avatarUrl}
                            alt={activeKit.profile.brandName}
                            referrerPolicy="no-referrer"
                            onError={() => markBroken(`card_logo_${activeKit.id}`)}
                            className="w-10 h-10 rounded-xl object-cover border border-white/20"
                          />
                        ) : null}
                        <span className="text-2xl font-bold tracking-tight text-white font-display">
                          {activeKit.profile.brandName}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {t.secLogos}
                      </span>
                      <span className="text-xs text-slate-500 tabular-nums">
                        {activeKit.logos.length} {t.assetsCountLabel}
                      </span>
                    </div>
                  </button>

                  {/* Card 2: Colours */}
                  <button
                    type="button"
                    onClick={() => setSection('colours')}
                    className="group text-left space-y-2 cursor-pointer"
                  >
                    <div className="aspect-[16/10] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex transition-transform group-hover:scale-[1.01]">
                      {activeKit.colours.slice(0, 5).map((col) => (
                        <div
                          key={col.id}
                          className="flex-1 h-full"
                          style={{ backgroundColor: col.hex }}
                          title={`${col.name} (${col.hex})`}
                        />
                      ))}
                    </div>
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {t.secColours}
                      </span>
                      <span className="text-xs text-slate-500 tabular-nums">
                        {activeKit.colours.length} {t.swatchesCountLabel}
                      </span>
                    </div>
                  </button>

                  {/* Card 3: Fonts */}
                  <button
                    type="button"
                    onClick={() => setSection('fonts')}
                    className="group text-left space-y-2 cursor-pointer"
                  >
                    <div className="aspect-[16/10] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-950 p-4 flex flex-col justify-between transition-transform group-hover:scale-[1.01]">
                      <div className="flex items-baseline justify-between leading-none select-none">
                        <span
                          className="text-4xl font-bold text-blue-600/35 dark:text-blue-400/30"
                          style={{ fontFamily: activeKit.fonts[0]?.family }}
                        >
                          %
                        </span>
                        <span
                          className="text-5xl font-bold text-slate-900 dark:text-white tracking-tight"
                          style={{ fontFamily: activeKit.fonts[0]?.family }}
                        >
                          Aa
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between leading-none select-none">
                        <span
                          className="text-3xl font-semibold text-slate-700 dark:text-slate-300"
                          style={{ fontFamily: activeKit.fonts[1]?.family }}
                        >
                          Bb
                        </span>
                        <span
                          className="text-3xl font-bold text-blue-600/45 dark:text-blue-400/45 tabular-nums"
                          style={{ fontFamily: activeKit.fonts[2]?.family || activeKit.fonts[0]?.family }}
                        >
                          123
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {t.secFonts}
                      </span>
                      <span className="text-xs text-slate-500 truncate max-w-[140px]">
                        {activeKit.fonts[0]?.family}
                      </span>
                    </div>
                  </button>
                </div>
              </section>

              {/* Brand Elements Showcase Row */}
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 font-display">
                    {t.grpBrandElements}
                  </h2>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {activeKit.stickers.length} {t.stampsCountLabel} · {activeKit.graphics.length} {t.visualsCountLabel} ·
                    2 {t.secCharts}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {/* Card 4: Stickers */}
                  <button
                    type="button"
                    onClick={() => setSection('stickers')}
                    className="group text-left space-y-2 cursor-pointer"
                  >
                    <div className="aspect-[16/10] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-gradient-to-br from-slate-100 via-blue-50 to-indigo-100 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950 p-4 flex flex-col items-center justify-center gap-2 transition-transform group-hover:scale-[1.01]">
                      {activeKit.stickers.slice(0, 2).map((stk, i) => (
                        <div
                          key={stk.id}
                          style={{ backgroundColor: stk.bgHex, color: stk.textHex }}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold tracking-wide shadow-sm ${
                            i === 0 ? '-rotate-2' : 'rotate-1'
                          }`}
                        >
                          {stk.headline}
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {t.secStickers}
                      </span>
                      <span className="text-xs text-slate-500 tabular-nums">
                        {activeKit.stickers.length} {t.stampsCountLabel}
                      </span>
                    </div>
                  </button>

                  {/* Card 5: Graphics */}
                  <button
                    type="button"
                    onClick={() => setSection('graphics')}
                    className="group text-left space-y-2 cursor-pointer"
                  >
                    <div className="aspect-[16/10] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-100 dark:bg-slate-800 relative transition-transform group-hover:scale-[1.01]">
                      {activeKit.graphics[0] && !brokenImages[`card_gfx_${activeKit.id}`] ? (
                        <img
                          src={activeKit.graphics[0].imageUrl}
                          alt={activeKit.graphics[0].title}
                          referrerPolicy="no-referrer"
                          onError={() => markBroken(`card_gfx_${activeKit.id}`)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                          <ImagePlus className="w-7 h-7" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent flex items-end p-3">
                        <span className="text-xs font-semibold text-white truncate">
                          {activeKit.graphics[0]?.title || (isBn ? 'শোরুম মিডিয়া' : 'Showroom Media')}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {t.secGraphics}
                      </span>
                      <span className="text-xs text-slate-500 tabular-nums">
                        {activeKit.graphics.length} {t.visualsCountLabel}
                      </span>
                    </div>
                  </button>

                  {/* Card 6: Charts */}
                  <button
                    type="button"
                    onClick={() => setSection('charts')}
                    className="group text-left space-y-2 cursor-pointer"
                  >
                    <div className="aspect-[16/10] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-lime-100/70 dark:bg-slate-950 p-4 flex items-center justify-center gap-5 transition-transform group-hover:scale-[1.01]">
                      <svg viewBox="0 0 100 100" className="w-24 h-24 shrink-0" aria-hidden="true">
                        <circle cx="50" cy="50" r="40" fill="#0F172A" />
                        <path d="M50 50 L50 10 A40 40 0 0 1 88 62 Z" fill="#1877F2" />
                        <path d="M50 50 L88 62 A40 40 0 0 1 38 88 Z" fill="#059669" />
                      </svg>
                      <div className="space-y-1 text-left">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {t.fiveCoreFormatsLabel}
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                          {t.twelveCategoriesLabel}
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                          {posts.length} {t.trackedPostsSuffix}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {t.secCharts}
                      </span>
                      <span className="text-xs text-slate-500">{t.chartsSummarySub}</span>
                    </div>
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* SECTION 2: GUIDELINES */}
          {section === 'guidelines' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    {t.guidelinesTitle}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.guidelinesSub}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenTemplates()}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {t.open12TemplatesBtn}
                </button>
              </div>

              {/* Sync from Facebook Page URL */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2.5">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {t.syncFbUrlHeading}
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={fbSyncUrl}
                    onChange={(e) => setFbSyncUrl(e.target.value)}
                    placeholder="https://www.facebook.com/techTitans24/"
                    className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleSyncFromFacebook}
                    disabled={syncingFb}
                    style={{ backgroundColor: accentHex }}
                    className="px-4 py-2 rounded-xl text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer shrink-0"
                  >
                    {syncingFb ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>{syncingFb ? t.syncingBtn : t.analyzeSyncBtn}</span>
                  </button>
                </div>
                {syncSources.length > 0 && (
                  <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
                    {syncSources.slice(0, 3).map((s, idx) => (
                      <a
                        key={idx}
                        href={s.uri}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>{s.title}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.brandVoiceToneLabel}
                  </label>
                  <input
                    type="text"
                    value={activeKit.profile.brandVoice}
                    onChange={(e) =>
                      onUpdateKit({
                        ...activeKit,
                        profile: { ...activeKit.profile, brandVoice: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.contactPhoneLabel}
                  </label>
                  <input
                    type="text"
                    value={activeKit.guidelines.contactPhone}
                    onChange={(e) =>
                      onUpdateKit({
                        ...activeKit,
                        guidelines: { ...activeKit.guidelines, contactPhone: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.storeAddressLabel}
                  </label>
                  <input
                    type="text"
                    value={activeKit.guidelines.storeAddress}
                    onChange={(e) =>
                      onUpdateKit({
                        ...activeKit,
                        guidelines: { ...activeKit.guidelines, storeAddress: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.missionStatementLabel}
                  </label>
                  <textarea
                    rows={2}
                    value={activeKit.guidelines.missionStatement}
                    onChange={(e) =>
                      onUpdateKit({
                        ...activeKit,
                        guidelines: { ...activeKit.guidelines, missionStatement: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.defaultPitchLabel}
                  </label>
                  <textarea
                    rows={2}
                    value={activeKit.profile.defaultProductPitch}
                    onChange={(e) =>
                      onUpdateKit({
                        ...activeKit,
                        profile: { ...activeKit.profile, defaultProductPitch: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.defaultScriptLabel}
                  </label>
                  <textarea
                    rows={2}
                    value={activeKit.profile.defaultVideoScript}
                    onChange={(e) =>
                      onUpdateKit({
                        ...activeKit,
                        profile: { ...activeKit.profile, defaultVideoScript: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.visualArtSummaryLabel}
                  </label>
                  <textarea
                    rows={2}
                    value={activeKit.guidelines.visualStyleSummary || ''}
                    placeholder={isBn ? 'ছবির ফ্রেম, রঙের কনট্রাস্ট ও লেআউটের ধরন বর্ণনা করুন...' : 'Describe visual framing, photography mood, contrast, and layout direction...'}
                    onChange={(e) =>
                      onUpdateKit({
                        ...activeKit,
                        guidelines: { ...activeKit.guidelines, visualStyleSummary: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.primaryAudienceLabel}
                  </label>
                  <input
                    type="text"
                    value={activeKit.profile.targetAudience}
                    placeholder={isBn ? 'যেমন: পিসি বিল্ডার, গেমার, কনটেন্ট ক্রিয়েটর...' : 'e.g. Custom PC enthusiasts, competitive gamers, content creators...'}
                    onChange={(e) =>
                      onUpdateKit({
                        ...activeKit,
                        profile: { ...activeKit.profile, targetAudience: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.coreBrandValuesLabel}
                  </label>
                  <input
                    type="text"
                    value={(activeKit.guidelines.brandValues || []).join(', ')}
                    placeholder="Quality First, Transparent Pricing, Fast Support"
                    onChange={(e) =>
                      onUpdateKit({
                        ...activeKit,
                        guidelines: {
                          ...activeKit.guidelines,
                          brandValues: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        },
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.audienceSegmentsLabel}
                  </label>
                  <input
                    type="text"
                    value={(activeKit.guidelines.audienceSegments || []).join(', ')}
                    placeholder="PC Builders, Competitive Gamers, Creators"
                    onChange={(e) =>
                      onUpdateKit({
                        ...activeKit,
                        guidelines: {
                          ...activeKit.guidelines,
                          audienceSegments: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        },
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.keyMessagesLabel}
                  </label>
                  <input
                    type="text"
                    value={(activeKit.guidelines.keyMessages || []).join(', ')}
                    placeholder="Official warranty, Custom build tuning, Same-day dispatch"
                    onChange={(e) =>
                      onUpdateKit({
                        ...activeKit,
                        guidelines: {
                          ...activeKit.guidelines,
                          keyMessages: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        },
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Core Formats Strategy Summary */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2">
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {isBn
                    ? POST_CONTENT_FORMAT_STRATEGY_NOTE.titleBn
                    : `${POST_CONTENT_FORMAT_STRATEGY_NOTE.titleEn} (${POST_CONTENT_FORMAT_STRATEGY_NOTE.titleBn})`}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isBn
                    ? POST_CONTENT_FORMAT_STRATEGY_NOTE.rationaleBn
                    : POST_CONTENT_FORMAT_STRATEGY_NOTE.rationaleEn}
                </p>
              </div>

              {/* Do's & Don'ts */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{t.brandDosTitle}</span>
                  </div>
                  <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    {activeKit.guidelines.doRules.map((rule, idx) => (
                      <li key={idx} className="flex items-start justify-between gap-2">
                        <span>{rule}</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateKit({
                              ...activeKit,
                              guidelines: {
                                ...activeKit.guidelines,
                                doRules: activeKit.guidelines.doRules.filter((_, i) => i !== idx),
                              },
                            })
                          }
                          className="text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                          title={t.removeAssetTitle}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={doRuleInput}
                      onChange={(e) => setDoRuleInput(e.target.value)}
                      placeholder={t.addDoPlaceholder}
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!doRuleInput.trim()) return;
                        onUpdateKit({
                          ...activeKit,
                          guidelines: {
                            ...activeKit.guidelines,
                            doRules: [...activeKit.guidelines.doRules, doRuleInput.trim()],
                          },
                        });
                        setDoRuleInput('');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                    >
                      {t.addBtn}
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-400">
                    <XCircle className="w-4 h-4" />
                    <span>{t.brandDontsTitle}</span>
                  </div>
                  <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    {activeKit.guidelines.dontRules.map((rule, idx) => (
                      <li key={idx} className="flex items-start justify-between gap-2">
                        <span>{rule}</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateKit({
                              ...activeKit,
                              guidelines: {
                                ...activeKit.guidelines,
                                dontRules: activeKit.guidelines.dontRules.filter((_, i) => i !== idx),
                              },
                            })
                          }
                          className="text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                          title={t.removeAssetTitle}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={dontRuleInput}
                      onChange={(e) => setDontRuleInput(e.target.value)}
                      placeholder={t.addDontPlaceholder}
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!dontRuleInput.trim()) return;
                        onUpdateKit({
                          ...activeKit,
                          guidelines: {
                            ...activeKit.guidelines,
                            dontRules: [...activeKit.guidelines.dontRules, dontRuleInput.trim()],
                          },
                        });
                        setDontRuleInput('');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                    >
                      {t.addBtn}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 3: LOGOS */}
          {section === 'logos' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{t.secLogos}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.logosSub}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => logoUploadRef.current?.click()}
                  style={{ backgroundColor: accentHex }}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{t.uploadLogoBtn}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {activeKit.logos.map((logo) => {
                  const isCurrentAvatar =
                    Boolean(logo.imageUrl) && activeKit.profile.avatarUrl === logo.imageUrl;
                  return (
                    <div
                      key={logo.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col justify-between bg-white dark:bg-slate-950/50"
                    >
                      <div
                        className={`h-36 flex items-center justify-center p-4 ${
                          logo.variant === 'dark'
                            ? 'bg-slate-950 text-white'
                            : logo.variant === 'monogram'
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                        }`}
                      >
                        {logo.imageUrl && !brokenImages[logo.id] ? (
                          <img
                            src={logo.imageUrl}
                            alt={logo.label}
                            referrerPolicy="no-referrer"
                            onError={() => markBroken(logo.id)}
                            className="h-24 w-24 rounded-2xl object-cover border border-white/20 shadow-sm"
                          />
                        ) : (
                          <span className="text-2xl font-bold tracking-tight font-display">
                            {logo.wordmark}
                          </span>
                        )}
                      </div>

                      <div className="p-4 space-y-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {logo.label}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {logo.usageNote}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {logo.imageUrl && (
                            <button
                              type="button"
                              onClick={() => onApplyLogoAsAvatar(logo.imageUrl!, logo.label)}
                              className="flex-1 py-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
                            >
                              {isCurrentAvatar ? t.activePageAvatarBtn : t.setAsPageAvatarBtn}
                            </button>
                          )}
                          {logo.imageUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                onAttachMediaToComposer(
                                  {
                                    id: `m_logo_${Date.now()}`,
                                    type: 'image',
                                    url: logo.imageUrl!,
                                    name: logo.label,
                                    mimeType: 'image/jpeg',
                                    aspectRatio: '1:1',
                                    source: 'preset',
                                  },
                                  'photo'
                                )
                              }
                              className="py-1.5 px-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                            >
                              {t.useInPostBtn}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SECTION 4: COLOURS */}
          {section === 'colours' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{t.secColours}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.coloursSub}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {activeKit.colours.map((col) => {
                  const mappedAccent = mapHexToNearestAccent(col.hex);
                  return (
                    <div
                      key={col.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-950/40"
                    >
                      <div className="h-24 w-full relative" style={{ backgroundColor: col.hex }}>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateKit({
                              ...activeKit,
                              colours: activeKit.colours.filter((c) => c.id !== col.id),
                            })
                          }
                          title={t.removeAssetTitle}
                          className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/45 text-white hover:bg-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {col.name}
                          </span>
                          <span className="text-[11px] text-slate-500">{col.role}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopyHex(col.hex)}
                            className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-slate-700 dark:text-slate-300 hover:text-blue-600 cursor-pointer tabular-nums"
                          >
                            {copiedHex === col.hex ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{col.hex}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onApplyColourAccent(mappedAccent, col.hex, col.name)}
                            className="text-xs font-semibold hover:underline cursor-pointer"
                            style={{ color: accentHex }}
                          >
                            {t.applyUiThemeBtn}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={handleAddColour}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-end gap-3"
              >
                <div className="space-y-1 flex-1 min-w-[160px]">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.colourNameLabel}
                  </label>
                  <input
                    type="text"
                    value={newColourName}
                    onChange={(e) => setNewColourName(e.target.value)}
                    placeholder={isBn ? 'যেমন: স্টুডিও নীল' : 'e.g. Studio Cobalt'}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.hexValueLabel}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={newColourHex}
                      onChange={(e) => setNewColourHex(e.target.value)}
                      className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={newColourHex}
                      onChange={(e) => setNewColourHex(e.target.value)}
                      className="w-24 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs font-mono"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.roleLabel}
                  </label>
                  <select
                    value={newColourRole}
                    onChange={(e) => setNewColourRole(e.target.value as BrandColourToken['role'])}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                  >
                    <option value="Primary">Primary</option>
                    <option value="Accent">Accent</option>
                    <option value="Surface">Surface</option>
                    <option value="Semantic">Semantic</option>
                    <option value="Neutral">Neutral</option>
                  </select>
                </div>
                <button
                  type="submit"
                  style={{ backgroundColor: accentHex }}
                  className="px-4 py-2 rounded-xl text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
                >
                  {t.addColourBtn}
                </button>
              </form>
            </div>
          )}

          {/* SECTION 5: FONTS */}
          {section === 'fonts' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{t.secFonts}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.fontsSubPrefix} ({customization.typography}).
                </p>
              </div>

              <div className="space-y-4">
                {activeKit.fonts.map((font) => {
                  const isActivePreset =
                    font.typographyPreset && customization.typography === font.typographyPreset;
                  return (
                    <div
                      key={font.id}
                      className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {font.role}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{font.weights}</span>
                        </div>
                        <p
                          className="text-2xl font-bold text-slate-900 dark:text-slate-100 truncate"
                          style={{ fontFamily: font.family }}
                        >
                          {font.family} — Aa Bb Cc 123
                        </p>
                        <p
                          className="text-sm text-slate-600 dark:text-slate-300"
                          style={{ fontFamily: font.family }}
                        >
                          {font.sampleLine}
                        </p>
                      </div>

                      {font.typographyPreset && (
                        <button
                          type="button"
                          onClick={() => onApplyTypography(font.typographyPreset!, font.family)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                            isActivePreset
                              ? 'text-white'
                              : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                          style={isActivePreset ? { backgroundColor: accentHex } : undefined}
                        >
                          {isActivePreset ? t.activeAppFontBtn : t.setAppFontBtn}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SECTION 6: STICKERS */}
          {section === 'stickers' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{t.secStickers}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.stickersSub}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {activeKit.stickers.map((stk) => (
                  <div
                    key={stk.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-950/40"
                  >
                    <div className="h-32 bg-slate-100 dark:bg-slate-950 flex flex-col items-center justify-center p-4 gap-1.5 relative">
                      <div
                        style={{ backgroundColor: stk.bgHex, color: stk.textHex }}
                        className="px-4 py-2 rounded-xl text-sm font-bold tracking-wide shadow-sm -rotate-1 text-center"
                      >
                        {stk.headline}
                      </div>
                      <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        {stk.subline}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateKit({
                            ...activeKit,
                            stickers: activeKit.stickers.filter((s) => s.id !== stk.id),
                          })
                        }
                        className="absolute top-2 right-2 p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                        title={t.removeAssetTitle}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="p-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {stk.title}
                        </p>
                        <p className="text-[11px] text-slate-500 uppercase">{stk.targetFormat}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onApplyStickerToComposer(stk)}
                        style={{ backgroundColor: accentHex }}
                        className="px-3 py-1.5 rounded-lg text-white text-xs font-semibold hover:opacity-90 shrink-0 cursor-pointer"
                      >
                        {t.useInComposerBtn}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleAddSticker}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
              >
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.stickerLabelInput}
                  </label>
                  <input
                    type="text"
                    value={newStickerTitle}
                    onChange={(e) => setNewStickerTitle(e.target.value)}
                    placeholder={isBn ? 'যেমন: ঈদ অফার ব্যাজ' : 'e.g. Eid Offer Badge'}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.stampHeadlineInput}
                  </label>
                  <input
                    type="text"
                    value={newStickerHeadline}
                    onChange={(e) => setNewStickerHeadline(e.target.value)}
                    placeholder={isBn ? 'যেমন: সেইম-ডে ডেলিভারি' : 'e.g. SAME-DAY DELIVERY'}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.sublineInput}
                  </label>
                  <input
                    type="text"
                    value={newStickerSubline}
                    onChange={(e) => setNewStickerSubline(e.target.value)}
                    placeholder={isBn ? 'রংপুর ও কুরিয়ার' : 'Rangpur & Courier'}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={newStickerBg}
                    onChange={(e) => setNewStickerBg(e.target.value)}
                    className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0"
                  />
                  <button
                    type="submit"
                    style={{ backgroundColor: accentHex }}
                    className="flex-1 py-2 px-3 rounded-xl text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
                  >
                    {t.createStickerBtn}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* SECTION 7: GRAPHICS */}
          {section === 'graphics' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{t.secGraphics}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.graphicsSub}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => graphicUploadRef.current?.click()}
                  style={{ backgroundColor: accentHex }}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{t.uploadGraphicBtn}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {activeKit.graphics.map((gfx) => (
                  <div
                    key={gfx.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-950/40 flex flex-col justify-between"
                  >
                    <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800 relative overflow-hidden">
                      {!brokenImages[gfx.id] ? (
                        <img
                          src={gfx.imageUrl}
                          alt={gfx.title}
                          referrerPolicy="no-referrer"
                          onError={() => markBroken(gfx.id)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-slate-400">
                          <ImagePlus className="w-6 h-6 mb-1" />
                          <span className="text-xs">{gfx.title}</span>
                        </div>
                      )}
                    </div>
                    <div className="p-4 space-y-3">
                      <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {gfx.categoryLabel} <span aria-hidden="true">·</span> {gfx.aspectRatio}
                        </p>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                          {gfx.title}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onAttachMediaToComposer(
                            {
                              id: `m_gfx_${Date.now()}`,
                              type: 'image',
                              url: gfx.imageUrl,
                              name: gfx.title,
                              mimeType: 'image/jpeg',
                              aspectRatio: gfx.aspectRatio,
                              source: 'preset',
                              analysisSummary: gfx.captionHint,
                            },
                            'photo'
                          );
                          onJumpToComposer();
                        }}
                        style={{ backgroundColor: accentHex }}
                        className="w-full py-2 rounded-xl text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
                      >
                        {t.attachToComposerBtn}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SECTION 8: CHARTS */}
          {section === 'charts' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {t.chartsTitle}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.chartsSub}
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Chart 1: 12 Categories mapped to 5 Core Formats */}
                <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {t.catByFormatChartTitle}
                    </h3>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {POST_CONTENT_CATEGORIES.length} {t.categoriesCountSuffix}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {categoryFormatChartData.items.map((row) => {
                      const pct = Math.round((row.count / categoryFormatChartData.total) * 100);
                      return (
                        <div key={row.id} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {isBn ? row.bnTitle : row.title}{' '}
                              <span className="text-slate-400">({isBn ? row.title : row.bnTitle})</span>
                            </span>
                            <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                              {row.count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{ width: `${Math.max(pct, 8)}%`, backgroundColor: row.color }}
                            />
                          </div>
                          <p className="text-[11px] text-slate-500 truncate">
                            {row.categoryNames.join(' · ') || (isBn ? 'মিশ্র-ক্যাটাগরি ফরম্যাট' : 'Cross-category format')}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Chart 2: Live Scheduled & Published Queue Breakdown */}
                <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {t.queueBreakdownTitle}
                    </h3>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {pipelineStatusData.total} {t.totalPostsSuffix}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {pipelineStatusData.statuses.map((st) => {
                      const widthPct = Math.round((st.count / pipelineStatusData.maxCount) * 100);
                      return (
                        <div key={st.label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {st.label}
                            </span>
                            <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                              {st.count}
                            </span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{ width: `${st.count > 0 ? Math.max(widthPct, 10) : 0}%`, backgroundColor: st.color }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="text-slate-500">{t.readyNextPost}</span>
                    <button
                      type="button"
                      onClick={() => onOpenTemplates()}
                      className="font-semibold hover:underline cursor-pointer"
                      style={{ color: accentHex }}
                    >
                      {t.browseCatTemplatesLink}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <CreateBrandKitModal
        isOpen={showNewKitModal}
        accentHex={accentHex}
        metaAccessToken={metaAccessToken}
        onClose={() => setShowNewKitModal(false)}
        onSaveBrandKit={(newKit) => {
          onCreateKit(newKit);
          setShowNewKitModal(false);
          onNotify(
            isBn ? `${t.toastSavedKit} "${newKit.profile.brandName}".` : `Saved Brand Kit "${newKit.profile.brandName}".`,
            'success'
          );
        }}
        onNotify={onNotify}
      />
    </div>
  );
};
