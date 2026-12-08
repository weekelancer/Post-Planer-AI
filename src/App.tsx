import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  CheckCircle2,
  LayoutGrid,
  Moon,
  Sparkles,
  Star,
  Sun,
  AlertCircle,
  X,
} from 'lucide-react';
import {
  DEFAULT_AGENT_CONFIG,
  DEFAULT_CONNECTORS,
  DEFAULT_CUSTOMIZATION,
  INITIAL_POST_DRAFT,
} from './data/defaults';
import { INITIAL_BRAND_KITS } from './data/brandBuildDefaults';
import { POST_CONTENT_CATEGORIES } from './data/postCategories';
import {
  AccentPreset,
  AgentConfig,
  BrandKit,
  BrandProfile,
  BrandStickerItem,
  ComplianceResult,
  ConnectorSettings,
  CustomizationSettings,
  GeneratedFormatPackItem,
  MediaAnalysisResult,
  MediaAsset,
  PostDraft,
  PostFormat,
  ScheduledPostItem,
  TypographyPreset,
} from './types/marketing';
import { fetchPostFeed, submitPostAction } from './services/agentApi';
import {
  initWorkspaceAuth,
  signInWithGoogleWorkspace,
  signOutWorkspace,
} from './services/workspaceAuth';
import { AppView, TopBar } from './components/TopBar';
import { PostComposer } from './components/PostComposer';
import { AgentPipelinePanel } from './components/AgentPipelinePanel';
import { CreativeStudioModal } from './components/CreativeStudioModal';
import { SettingsDashboard } from './components/SettingsDashboard';
import { ScheduleModal } from './components/ScheduleModal';
import { FeedStatusMonitor } from './components/FeedStatusMonitor';
import {
  WorkspaceConfirmModal,
  WorkspaceConfirmRequest,
} from './components/WorkspaceConfirmModal';
import {
  ApplyCategoryTemplatePayload,
  PostCategoriesModal,
} from './components/PostCategoriesModal';
import { BrandBuildWorkspace } from './components/BrandBuildWorkspace';
import { useLanguage } from './i18n/LanguageContext';

interface ToastMessage {
  id: number;
  text: string;
  type: 'info' | 'error' | 'success';
}

export default function App() {
  const { lang, isBn, setLang, t, formatLabel, statusLabel } = useLanguage();
  const [activeView, setActiveView] = useState<AppView>('composer');
  const [brandKits, setBrandKits] = useState<BrandKit[]>(INITIAL_BRAND_KITS);
  const [activeKitId, setActiveKitId] = useState<string>(INITIAL_BRAND_KITS[0].id);
  const [agentConfig, setAgentConfig] = useState<AgentConfig>(DEFAULT_AGENT_CONFIG);
  const [connectors, setConnectors] = useState<ConnectorSettings>(DEFAULT_CONNECTORS);
  const [customization, setCustomization] = useState<CustomizationSettings>(() => ({
    ...DEFAULT_CUSTOMIZATION,
    language: lang,
  }));
  const [draft, setDraft] = useState<PostDraft>(INITIAL_POST_DRAFT);

  useEffect(() => {
    setCustomization((prev) => (prev.language === lang ? prev : { ...prev, language: lang }));
  }, [lang]);

  const activeBrandKit = useMemo(
    () => brandKits.find((k) => k.id === activeKitId) || brandKits[0],
    [brandKits, activeKitId]
  );
  const brandProfile = activeBrandKit.profile;

  const setBrandProfile = (next: BrandProfile) => {
    setBrandKits((prev) =>
      prev.map((kit) => (kit.id === activeBrandKit.id ? { ...kit, profile: next } : kit))
    );
  };

  const [compliance, setCompliance] = useState<ComplianceResult | null>(null);
  const [latestMediaAnalysis, setLatestMediaAnalysis] = useState<MediaAnalysisResult | null>(null);
  const [posts, setPosts] = useState<ScheduledPostItem[]>([]);

  // Schedule & HITL modal
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleActionMode, setScheduleActionMode] = useState<'publish' | 'schedule' | 'draft'>(
    'schedule'
  );
  const [submittingPost, setSubmittingPost] = useState(false);

  // Post Content Categories & Templates modal
  const [categoriesModalOpen, setCategoriesModalOpen] = useState(false);
  const [initialCategoryId, setInitialCategoryId] = useState<string>('product-showcase');

  // Google Workspace Auth & Confirmation Modal
  const [workspaceUser, setWorkspaceUser] = useState<User | null>(null);
  const [needsWorkspaceAuth, setNeedsWorkspaceAuth] = useState(true);
  const [workspaceConfirmReq, setWorkspaceConfirmReq] =
    useState<WorkspaceConfirmRequest | null>(null);
  const [workspaceExecuting, setWorkspaceExecuting] = useState(false);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [sidebarAvatarBroken, setSidebarAvatarBroken] = useState(false);

  useEffect(() => {
    setSidebarAvatarBroken(false);
  }, [brandProfile.avatarUrl]);

  const notify = (text: string, type: 'info' | 'error' | 'success' = 'info') => {
    const id = Date.now();
    setToast({ id, text, type });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 5000);
  };

  // Sync system-default light/dark mode & customization CSS variables
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const shouldDark =
        customization.theme === 'dark' || (customization.theme === 'system' && mq.matches);
      if (shouldDark) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    };

    applyTheme();
    mq.addEventListener('change', applyTheme);
    return () => mq.removeEventListener('change', applyTheme);
  }, [customization.theme]);

  useEffect(() => {
    const root = document.documentElement;
    if (customization.typography === 'outfit') {
      root.style.setProperty('--font-display', "'Outfit', 'Noto Sans Bengali', system-ui, sans-serif");
      root.style.setProperty('--font-body', "'DM Sans', 'Noto Sans Bengali', system-ui, sans-serif");
    } else if (customization.typography === 'dm_sans') {
      root.style.setProperty('--font-display', "'DM Sans', 'Noto Sans Bengali', system-ui, sans-serif");
      root.style.setProperty('--font-body', "'DM Sans', 'Noto Sans Bengali', system-ui, sans-serif");
    } else {
      root.style.setProperty('--font-display', "'Plus Jakarta Sans', 'Noto Sans Bengali', system-ui, sans-serif");
      root.style.setProperty('--font-body', "'DM Sans', 'Noto Sans Bengali', system-ui, sans-serif");
    }
  }, [customization.typography]);

  const accentHex = useMemo(() => {
    switch (customization.accent) {
      case 'indigo':
        return '#4F46E5';
      case 'emerald':
        return '#059669';
      case 'slate':
        return '#0F172A';
      default:
        return '#1877F2';
    }
  }, [customization.accent]);

  // Initialize Firebase Workspace Auth & load initial Feed Monitor posts
  useEffect(() => {
    const unsub = initWorkspaceAuth(
      (user) => {
        setWorkspaceUser(user);
        setNeedsWorkspaceAuth(false);
      },
      () => {
        setWorkspaceUser(null);
        setNeedsWorkspaceAuth(true);
      }
    );

    fetchPostFeed()
      .then((items) => setPosts(items))
      .catch(() => {
        // Initial feed remains empty if server not reachable yet
      });

    return () => unsub();
  }, []);

  const handleGoogleSignIn = async () => {
    try {
      const res = await signInWithGoogleWorkspace();
      setWorkspaceUser(res.user);
      setNeedsWorkspaceAuth(false);
      notify(`${t.toastGoogleSignedIn} ${res.user.email}`, 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleGoogleSignOut = async () => {
    await signOutWorkspace();
    setWorkspaceUser(null);
    setNeedsWorkspaceAuth(true);
    notify(t.toastGoogleSignedOut, 'info');
  };

  const handleApplyGeneratedFormat = (
    item: GeneratedFormatPackItem,
    pitch: string,
    script: string
  ) => {
    const tagsStr =
      item.hashtags && item.hashtags.length > 0
        ? `\n\n${item.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ')}`
        : '';

    setDraft((prev) => ({
      ...prev,
      format: item.format,
      content: `${item.content}${tagsStr}`.trim(),
      pitchUsed: pitch,
      scriptUsed: script,
      backgroundStyleId: item.format === 'text' ? prev.backgroundStyleId : 'none',
      linkPreview: item.linkTitle
        ? {
            ...prev.linkPreview,
            title: item.linkTitle,
            description: item.linkDescription || prev.linkPreview.description,
            ctaLabel: item.linkCta || prev.linkPreview.ctaLabel,
          }
        : prev.linkPreview,
      poll: item.pollQuestion
        ? {
            ...prev.poll,
            question: item.pollQuestion,
            options:
              item.pollOptions && item.pollOptions.length >= 2
                ? item.pollOptions
                : prev.poll.options,
          }
        : prev.poll,
      liveData: item.liveTitle
        ? {
            ...prev.liveData,
            title: item.liveTitle,
            talkingPoints:
              item.liveTalkingPoints && item.liveTalkingPoints.length > 0
                ? item.liveTalkingPoints
                : prev.liveData.talkingPoints,
            pinnedComment: item.livePinnedComment || prev.liveData.pinnedComment,
          }
        : prev.liveData,
      storyData: item.storyHeadline
        ? {
            ...prev.storyData,
            headline: item.storyHeadline,
            stickerText: item.storySticker || prev.storyData.stickerText,
          }
        : prev.storyData,
      carouselCards:
        item.carouselHeadlines && item.carouselHeadlines.length > 0
          ? prev.carouselCards.map((c, idx) => ({
              ...c,
              title: item.carouselHeadlines?.[idx] || c.title,
            }))
          : prev.carouselCards,
    }));
    setCompliance(null);
    notify(`${formatLabel(item.format).label} ${t.toastLoadedFormat}`, 'success');
  };

  const handleApplyStickerFromBrandBuild = (sticker: BrandStickerItem) => {
    setDraft((prev) => ({
      ...prev,
      format: sticker.targetFormat,
      backgroundStyleId: 'none',
      storyData: {
        ...prev.storyData,
        headline: sticker.headline,
        stickerText: sticker.subline,
      },
      content:
        sticker.targetFormat === 'stories'
          ? prev.content
          : prev.content.includes(sticker.headline)
            ? prev.content
            : `${sticker.headline} — ${sticker.subline}\n\n${prev.content}`.trim(),
    }));
    setActiveView('composer');
    notify(`"${sticker.title}" ${t.toastAppliedSticker}`, 'success');
  };

  const handleApplyBrandColourAccent = (
    accent: AccentPreset,
    _hex: string,
    name: string
  ) => {
    setCustomization((p) => ({ ...p, accent }));
    notify(`"${name}" ${t.toastAppliedAccent}`, 'success');
  };

  const handleApplyBrandTypography = (preset: TypographyPreset, familyName: string) => {
    setCustomization((p) => ({ ...p, typography: preset }));
    notify(`${t.toastAppliedTypography} ${familyName}`, 'success');
  };

  const handleApplyCategoryTemplate = (
    payload: ApplyCategoryTemplatePayload,
    target: 'composer' | 'studio'
  ) => {
    const catLabel = isBn ? payload.category.bnTitle : payload.category.title;
    setDraft((prev) => ({
      ...prev,
      format: payload.variant.format,
      categoryId: payload.category.id,
      categoryTitle: catLabel,
      content: payload.renderedBody,
      backgroundStyleId: 'none',
      feelingActivity: payload.variant.feelingActivity ?? prev.feelingActivity,
      pitchUsed: payload.renderedPitch,
      scriptUsed: payload.renderedScript,
      poll:
        payload.renderedPollQuestion &&
        payload.renderedPollOptions &&
        payload.renderedPollOptions.length >= 2
          ? {
              ...prev.poll,
              question: payload.renderedPollQuestion,
              options: payload.renderedPollOptions,
            }
          : prev.poll,
    }));
    setCompliance(null);
    setCategoriesModalOpen(false);
    if (target === 'studio') {
      setActiveView('studio');
      notify(`"${catLabel}" ${t.toastLoadedBlueprintStudio}`, 'success');
    } else {
      setActiveView('composer');
      notify(
        `"${catLabel} — ${payload.variant.label}" ${t.toastAppliedTemplateComposer}`,
        'success'
      );
    }
  };

  const handleAttachMedia = (asset: MediaAsset, switchToFormat?: PostFormat) => {
    setDraft((prev) => ({
      ...prev,
      backgroundStyleId: 'none',
      media: [asset, ...prev.media],
      format: switchToFormat || (prev.format === 'text' ? (asset.type === 'video' ? 'video' : 'photo') : prev.format),
    }));
    notify(`${t.toastAttachedMedia} "${asset.name}"`, 'success');
  };

  const handleAttachAudio = (
    kind: 'voiceover' | 'soundtrack',
    url: string,
    title?: string
  ) => {
    setDraft((prev) => ({
      ...prev,
      voiceoverUrl: kind === 'voiceover' ? url : prev.voiceoverUrl,
      soundtrackUrl: kind === 'soundtrack' ? url : prev.soundtrackUrl,
      soundtrackTitle: kind === 'soundtrack' ? title || 'Lyria Soundtrack' : prev.soundtrackTitle,
    }));
    notify(
      kind === 'voiceover' ? t.toastAttachedVoiceover : t.toastAttachedSoundtrack,
      'success'
    );
  };

  const handleApplyAnalysisToDraft = (analysis: MediaAnalysisResult) => {
    setDraft((prev) => ({
      ...prev,
      format: analysis.recommendedFormat || prev.format,
      pitchUsed: analysis.suggestedPitch,
      scriptUsed: analysis.suggestedScript,
      content: `${analysis.suggestedPitch}\n\n${brandProfile.defaultHashtags.join(' ')}`.trim(),
    }));
    notify(t.toastAppliedAnalysis, 'success');
  };

  const handleSubmitPost = async (payload: {
    action: 'publish' | 'schedule' | 'draft';
    scheduledFor: string;
    channel: ScheduledPostItem['channel'];
    optimalWindowUsed: boolean;
    hitlApprovedBy: string;
  }) => {
    setSubmittingPost(true);
    try {
      const res = await submitPostAction({
        action: payload.action,
        format: draft.format,
        brandName: brandProfile.brandName,
        fullContent: draft.content,
        scheduledFor: payload.scheduledFor,
        channel: payload.channel,
        optimalWindowUsed: payload.optimalWindowUsed,
        hitlApprovedBy: payload.hitlApprovedBy,
        mediaCount: draft.media.length,
        connectors,
      });
      setPosts(res.posts);
      setScheduleModalOpen(false);
      setActiveView('schedule');
      notify(
        res.post.status === 'Failed'
          ? `${t.toastPostFailed} ${res.post.errorMessage}`
          : `${t.toastPostSuccessPrefix} ${statusLabel(res.post.status)}।`,
        res.post.status === 'Failed' ? 'error' : 'success'
      );
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSubmittingPost(false);
    }
  };

  const executeWorkspaceConfirm = async () => {
    if (!workspaceConfirmReq) return;
    setWorkspaceExecuting(true);
    try {
      await workspaceConfirmReq.onConfirm();
      setWorkspaceConfirmReq(null);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setWorkspaceExecuting(false);
    }
  };

  const isDarkCurrently =
    customization.theme === 'dark' ||
    (customization.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-24 lg:pb-12">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onPrimaryPublish={() => {
          setScheduleActionMode('schedule');
          setScheduleModalOpen(true);
        }}
        accentHex={accentHex}
      />

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        {activeView === 'composer' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Studio Column (Desktop): Brand Snapshot & Quick Funnel */}
            <aside className="hidden lg:block lg:col-span-3 space-y-4">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {sidebarAvatarBroken || !brandProfile.avatarUrl ? (
                      <div className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-xs font-bold text-slate-700 dark:text-slate-200 shrink-0">
                        {brandProfile.brandName.slice(0, 2).toUpperCase()}
                      </div>
                    ) : (
                      <img
                        src={brandProfile.avatarUrl}
                        alt={brandProfile.brandName}
                        referrerPolicy="no-referrer"
                        onError={() => setSidebarAvatarBroken(true)}
                        className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {brandProfile.brandName}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{brandProfile.pageHandle}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setCustomization((p) => ({
                        ...p,
                        theme: isDarkCurrently ? 'light' : 'dark',
                      }))
                    }
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    title={t.toggleColorTheme}
                    aria-label={t.toggleColorTheme}
                  >
                    {isDarkCurrently ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  </button>
                </div>

                <div className="space-y-1.5 text-xs">
                  <p className="font-semibold text-slate-700 dark:text-slate-300">
                    {t.activeProductPitch}
                  </p>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-4">
                    {draft.pitchUsed || brandProfile.defaultProductPitch}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveView('studio')}
                    className="py-2.5 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" style={{ color: accentHex }} />
                    <span>{t.aiStudioBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView('brand-build')}
                    className="py-2.5 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" style={{ color: accentHex }} />
                    <span>{t.brandBuildBtn}</span>
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <LayoutGrid className="w-3.5 h-3.5" style={{ color: accentHex }} />
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {t.postCategoriesHeading}
                    </p>
                  </div>
                  <span className="text-[11px] font-medium text-slate-400">{t.top5Badge}</span>
                </div>
                <div className="space-y-1.5">
                  {POST_CONTENT_CATEGORIES.filter((c) => c.isTopFiveRecommended).map((cat) => {
                    const active = draft.categoryId === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setInitialCategoryId(cat.id);
                          setCategoriesModalOpen(true);
                        }}
                        className={`w-full px-2.5 py-2 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
                            : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {cat.order}. {isBn ? cat.bnTitle : cat.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {isBn ? cat.title : cat.bnTitle}
                          </p>
                        </div>
                        <Star className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setInitialCategoryId(draft.categoryId || POST_CONTENT_CATEGORIES[0].id);
                    setCategoriesModalOpen(true);
                  }}
                  className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
                  style={{ color: accentHex }}
                >
                  {t.browseAll12Categories}
                </button>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {t.brandAgentQuickSettings}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.voicePrefix} {brandProfile.brandVoice}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveView('settings')}
                  className="text-xs font-semibold hover:underline cursor-pointer"
                  style={{ color: accentHex }}
                >
                  {t.editBrandConnectors}
                </button>
              </div>
            </aside>

            {/* Center Focal Column: 480px Mobile Facebook Device Frame */}
            <section className="lg:col-span-5 flex flex-col items-center">
              <PostComposer
                brandProfile={brandProfile}
                draft={draft}
                density={customization.density}
                accentHex={accentHex}
                onChangeDraft={setDraft}
                onOpenStudio={() => setActiveView('studio')}
                onOpenCategories={() => {
                  setInitialCategoryId(draft.categoryId || POST_CONTENT_CATEGORIES[0].id);
                  setCategoriesModalOpen(true);
                }}
                onActionSelect={(action) => {
                  setScheduleActionMode(action);
                  setScheduleModalOpen(true);
                }}
                onMediaAnalyzed={(analysis) => setLatestMediaAnalysis(analysis)}
                onNotify={notify}
              />
            </section>

            {/* Right Studio Column: AI Agent Pipeline (Stacks cleanly under device frame on mobile) */}
            <aside className="lg:col-span-4 max-w-[480px] lg:max-w-none w-full mx-auto">
              <AgentPipelinePanel
                draft={draft}
                brandProfile={brandProfile}
                agentConfig={agentConfig}
                accentHex={accentHex}
                compliance={compliance}
                latestMediaAnalysis={latestMediaAnalysis}
                onUpdateCompliance={setCompliance}
                onApplyText={(newText) => {
                  setDraft((p) => ({ ...p, content: newText }));
                  setCompliance(null);
                }}
                onAppendHashtag={(tag) =>
                  setDraft((p) => ({
                    ...p,
                    content: p.content.includes(tag) ? p.content : `${p.content} ${tag}`.trim(),
                  }))
                }
                onApplyAnalysisToDraft={handleApplyAnalysisToDraft}
                onToggleHighThinking={(enabled) =>
                  setAgentConfig((p) => ({
                    ...p,
                    skills: { ...p.skills, highThinkingMode: enabled },
                  }))
                }
                onNotify={notify}
              />
            </aside>
          </div>
        )}

        {activeView === 'brand-build' && (
          <BrandBuildWorkspace
            brandKits={brandKits}
            activeKitId={activeBrandKit.id}
            posts={posts}
            customization={customization}
            metaAccessToken={connectors.metaAccessToken}
            accentHex={accentHex}
            onSelectKit={(kitId) => {
              const found = brandKits.find((k) => k.id === kitId);
              setActiveKitId(kitId);
              setCompliance(null);
              if (found) {
                setDraft((prev) => ({
                  ...prev,
                  pitchUsed: found.profile.defaultProductPitch,
                  scriptUsed: found.profile.defaultVideoScript,
                }));
                notify(`${t.toastSwitchedKit} "${found.profile.brandName}".`, 'success');
              }
            }}
            onUpdateKit={(updated) =>
              setBrandKits((prev) => prev.map((k) => (k.id === updated.id ? updated : k)))
            }
            onCreateKit={(newKit) => {
              setBrandKits((prev) => [newKit, ...prev]);
              setActiveKitId(newKit.id);
              setCompliance(null);
              setDraft((prev) => ({
                ...prev,
                pitchUsed: newKit.profile.defaultProductPitch,
                scriptUsed: newKit.profile.defaultVideoScript,
              }));
            }}
            onOpenTemplates={(categoryId) => {
              setInitialCategoryId(categoryId || draft.categoryId || POST_CONTENT_CATEGORIES[0].id);
              setCategoriesModalOpen(true);
            }}
            onApplyLogoAsAvatar={(imageUrl, label) => {
              setBrandProfile({ ...brandProfile, avatarUrl: imageUrl });
              notify(`"${label}" ${t.toastSetAvatar}`, 'success');
            }}
            onAttachMediaToComposer={handleAttachMedia}
            onApplyStickerToComposer={handleApplyStickerFromBrandBuild}
            onApplyColourAccent={handleApplyBrandColourAccent}
            onApplyTypography={handleApplyBrandTypography}
            onSendGuidelinesToStudio={(pitch, script) => {
              setDraft((p) => ({ ...p, pitchUsed: pitch, scriptUsed: script }));
              setActiveView('studio');
              notify(t.toastSentGuidelinesStudio, 'success');
            }}
            onJumpToComposer={() => setActiveView('composer')}
            onNotify={notify}
          />
        )}

        {activeView === 'studio' && (
          <CreativeStudioModal
            brandProfile={brandProfile}
            agentConfig={agentConfig}
            draft={draft}
            accentHex={accentHex}
            onApplyGeneratedFormat={handleApplyGeneratedFormat}
            onAttachMedia={handleAttachMedia}
            onAttachAudio={handleAttachAudio}
            onMediaAnalyzed={(analysis) => setLatestMediaAnalysis(analysis)}
            onJumpToComposer={() => setActiveView('composer')}
            onNotify={notify}
          />
        )}

        {activeView === 'schedule' && (
          <FeedStatusMonitor
            posts={posts}
            brandName={brandProfile.brandName}
            workspaceConnected={!needsWorkspaceAuth && Boolean(workspaceUser)}
            accentHex={accentHex}
            onReusePost={(item) => {
              setDraft((p) => ({
                ...p,
                format: item.format,
                content: item.fullContent,
              }));
              setActiveView('composer');
              notify(t.toastLoadedPostComposer, 'success');
            }}
            onRequestWorkspaceConfirm={setWorkspaceConfirmReq}
            onNotify={notify}
          />
        )}

        {activeView === 'settings' && (
          <SettingsDashboard
            brandProfile={brandProfile}
            agentConfig={agentConfig}
            connectors={connectors}
            customization={customization}
            draft={draft}
            posts={posts}
            workspaceUser={workspaceUser}
            needsWorkspaceAuth={needsWorkspaceAuth}
            onUpdateBrand={setBrandProfile}
            onUpdateAgent={setAgentConfig}
            onUpdateConnectors={setConnectors}
            onUpdateCustomization={(next) => {
              setCustomization(next);
              if (next.language !== lang) {
                setLang(next.language);
                notify(
                  next.language === 'bn' ? t.toastLanguageChangedBn : t.toastLanguageChangedEn,
                  'success'
                );
              }
            }}
            onGoogleSignIn={handleGoogleSignIn}
            onGoogleSignOut={handleGoogleSignOut}
            onImportBriefToComposer={(text) => {
              setDraft((p) => ({ ...p, content: text }));
              setActiveView('composer');
            }}
            onAttachMedia={(asset) => handleAttachMedia(asset)}
            onRequestWorkspaceConfirm={setWorkspaceConfirmReq}
            onNotify={notify}
          />
        )}
      </main>

      {/* Modals */}
      <ScheduleModal
        isOpen={scheduleModalOpen}
        mode={scheduleActionMode}
        draft={draft}
        brandName={brandProfile.brandName}
        compliance={compliance}
        accentHex={accentHex}
        submitting={submittingPost}
        onClose={() => setScheduleModalOpen(false)}
        onSubmit={handleSubmitPost}
      />

      <WorkspaceConfirmModal
        request={workspaceConfirmReq}
        isLoading={workspaceExecuting}
        onCancel={() => setWorkspaceConfirmReq(null)}
        onProceed={executeWorkspaceConfirm}
      />

      <PostCategoriesModal
        isOpen={categoriesModalOpen}
        initialCategoryId={initialCategoryId}
        accentHex={accentHex}
        onClose={() => setCategoriesModalOpen(false)}
        onApplyToComposer={(payload) => handleApplyCategoryTemplate(payload, 'composer')}
        onSendToStudio={(payload) => handleApplyCategoryTemplate(payload, 'studio')}
      />

      {/* Non-blocking Toast Banner */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 right-4 z-50 max-w-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg px-4 py-3 flex items-start gap-2.5 text-xs"
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          )}
          <span className="text-slate-800 dark:text-slate-100 leading-snug flex-1">
            {toast.text}
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
