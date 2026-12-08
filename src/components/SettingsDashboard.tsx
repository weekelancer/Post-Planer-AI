import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Bot,
  Briefcase,
  Calendar,
  CheckSquare,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  LayoutGrid,
  Loader2,
  LogOut,
  MessageSquare,
  Palette,
  Plug,
  Sparkles,
  Upload,
} from 'lucide-react';
import { analyzeFacebookPage } from '../services/agentApi';
import {
  BRAND_AVATAR_DEFAULT,
  PRODUCT_FLATLAY_DEFAULT,
  PRODUCT_HERO_DEFAULT,
} from '../data/defaults';
import {
  AccentPreset,
  AgentConfig,
  AppLanguage,
  BrandProfile,
  ConnectorSettings,
  CustomizationSettings,
  LayoutDensity,
  MediaAsset,
  PostDraft,
  ScheduledPostItem,
  ThemePreference,
  TypographyPreset,
} from '../types/marketing';
import {
  createCampaignTask,
  createGoogleDocBrief,
  createPollGoogleForm,
  DriveFileItem,
  exportCampaignToGoogleSheet,
  getGoogleFormSummary,
  listCalendarEvents,
  listChatSpaces,
  listDriveFiles,
  listTaskLists,
  readGoogleDocText,
  savePostSummaryToDrive,
  sendChatApprovalMessage,
} from '../services/workspaceAuth';
import { WorkspaceConfirmRequest } from './WorkspaceConfirmModal';
import { useLanguage } from '../i18n/LanguageContext';

interface SettingsDashboardProps {
  brandProfile: BrandProfile;
  agentConfig: AgentConfig;
  connectors: ConnectorSettings;
  customization: CustomizationSettings;
  draft: PostDraft;
  posts: ScheduledPostItem[];
  workspaceUser: User | null;
  needsWorkspaceAuth: boolean;
  onUpdateBrand: (next: BrandProfile) => void;
  onUpdateAgent: (next: AgentConfig) => void;
  onUpdateConnectors: (next: ConnectorSettings) => void;
  onUpdateCustomization: (next: CustomizationSettings) => void;
  onGoogleSignIn: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
  onImportBriefToComposer: (text: string) => void;
  onAttachMedia: (asset: MediaAsset) => void;
  onRequestWorkspaceConfirm: (req: WorkspaceConfirmRequest) => void;
  onNotify: (msg: string, type?: 'info' | 'error' | 'success') => void;
}

type SettingsTab = 'brand' | 'agent' | 'connectors' | 'customization' | 'workspace';

export const SettingsDashboard: React.FC<SettingsDashboardProps> = ({
  brandProfile,
  agentConfig,
  connectors,
  customization,
  draft,
  posts,
  workspaceUser,
  needsWorkspaceAuth,
  onUpdateBrand,
  onUpdateAgent,
  onUpdateConnectors,
  onUpdateCustomization,
  onGoogleSignIn,
  onGoogleSignOut,
  onImportBriefToComposer,
  onAttachMedia,
  onRequestWorkspaceConfirm,
  onNotify,
}) => {
  const { isBn, t } = useLanguage();
  const [tab, setTab] = useState<SettingsTab>('brand');
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});
  const [signingIn, setSigningIn] = useState(false);

  // Google Workspace operational states
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [driveLoading, setDriveLoading] = useState(false);
  const [docIdInput, setDocIdInput] = useState('');
  const [docPreview, setDocPreview] = useState<{ title: string; text: string } | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<
    Array<{ id: string; summary?: string; start?: { dateTime?: string; date?: string } }>
  >([]);
  const [taskLists, setTaskLists] = useState<Array<{ id: string; title: string }>>([]);
  const [chatSpaces, setChatSpaces] = useState<Array<{ name: string; displayName?: string }>>([]);
  const [selectedSpace, setSelectedSpace] = useState('');
  const [chatErrorHint, setChatErrorHint] = useState('');
  const [formIdInput, setFormIdInput] = useState('');
  const [formSummary, setFormSummary] = useState<{
    title: string;
    questionCount: number;
    responseCount: number;
    questions: string[];
  } | null>(null);
  const [fbPageUrlInput, setFbPageUrlInput] = useState(brandProfile.facebookPageUrl || '');
  const [analyzingFbPage, setAnalyzingFbPage] = useState(false);
  const [fbPageSources, setFbPageSources] = useState<Array<{ title: string; uri: string }>>([]);
  const [fbPageError, setFbPageError] = useState('');
  const [fbRetrievalMethod, setFbRetrievalMethod] = useState('');
  const [avatarBroken, setAvatarBroken] = useState(false);

  useEffect(() => {
    setFbPageUrlInput(brandProfile.facebookPageUrl || '');
  }, [brandProfile.facebookPageUrl]);

  useEffect(() => {
    setAvatarBroken(false);
  }, [brandProfile.avatarUrl]);

  const toggleSecret = (key: string) => {
    setShowSecrets((p) => ({ ...p, [key]: !p[key] }));
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.readAsDataURL(file);
    });
    onUpdateBrand({ ...brandProfile, avatarUrl: dataUrl });
    onNotify(
      isBn ? 'ব্র্যান্ড প্রোফাইল লোগো আপডেট হয়েছে।' : 'Updated Brand Profile avatar.',
      'success'
    );
  };

  const handleAnalyzeFacebookPage = async () => {
    const trimmed = fbPageUrlInput.trim();
    if (!trimmed) {
      const msg = isBn
        ? 'প্রথমে একটি ফেসবুক পেজ লিংক পেস্ট করুন।'
        : 'Paste a Facebook Page URL first.';
      setFbPageError(msg);
      onNotify(msg, 'error');
      return;
    }
    setAnalyzingFbPage(true);
    setFbPageSources([]);
    setFbPageError('');
    setFbRetrievalMethod('');
    try {
      const { profile, sources, retrievalMethod } = await analyzeFacebookPage(
        trimmed,
        connectors.metaAccessToken
      );
      const nextUrl = profile.facebookPageUrl || trimmed;
      setFbPageUrlInput(nextUrl);
      onUpdateBrand({
        ...brandProfile,
        facebookPageUrl: nextUrl,
        brandName: profile.brandName || brandProfile.brandName,
        pageHandle: profile.pageHandle ?? '',
        avatarUrl: profile.avatarUrl || brandProfile.avatarUrl,
        industry: profile.industry ?? '',
        websiteUrl: profile.websiteUrl ?? '',
        brandVoice: profile.brandVoice ?? '',
        targetAudience: profile.targetAudience ?? '',
        defaultProductPitch: profile.defaultProductPitch ?? '',
        defaultVideoScript: profile.defaultVideoScript ?? '',
        defaultHashtags:
          profile.defaultHashtags && profile.defaultHashtags.length > 0
            ? profile.defaultHashtags
            : brandProfile.defaultHashtags,
        verified: typeof profile.verified === 'boolean' ? profile.verified : false,
      });
      setFbPageSources(sources);
      setFbRetrievalMethod(retrievalMethod || '');
      onNotify(
        isBn
          ? `${profile.brandName || 'ফেসবুক পেজ'}-এর তথ্য সংগ্রহ করে প্রোফাইলে পূরণ করা হয়েছে।`
          : `Retrieved details for ${profile.brandName || 'Facebook Page'} and auto-filled Brand Profile.`,
        'success'
      );
    } catch (err) {
      const msg = (err as Error).message;
      setFbPageError(msg);
      onNotify(msg, 'error');
    } finally {
      setAnalyzingFbPage(false);
    }
  };

  const handleSignIn = async () => {
    setSigningIn(true);
    try {
      await onGoogleSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  const handleLoadDrive = async () => {
    setDriveLoading(true);
    try {
      const files = await listDriveFiles();
      setDriveFiles(files);
      onNotify(
        isBn
          ? `Google Drive থেকে ${files.length}টি ফাইল লোড হয়েছে।`
          : `Loaded ${files.length} files from Google Drive.`,
        'success'
      );
    } catch (err) {
      onNotify((err as Error).message, 'error');
    } finally {
      setDriveLoading(false);
    }
  };

  const handleLoadCalendar = async () => {
    try {
      const events = await listCalendarEvents();
      setCalendarEvents(events);
      onNotify(
        isBn
          ? `আসন্ন ${events.length}টি Calendar ইভেন্ট লোড হয়েছে।`
          : `Loaded ${events.length} upcoming Calendar events.`,
        'success'
      );
    } catch (err) {
      onNotify((err as Error).message, 'error');
    }
  };

  const handleLoadTasks = async () => {
    try {
      const lists = await listTaskLists();
      setTaskLists(lists);
      onNotify(
        isBn
          ? `${lists.length}টি Google Tasks তালিকা লোড হয়েছে।`
          : `Loaded ${lists.length} Google Tasks list(s).`,
        'success'
      );
    } catch (err) {
      onNotify((err as Error).message, 'error');
    }
  };

  const handleLoadChatSpaces = async () => {
    setChatErrorHint('');
    try {
      const spaces = await listChatSpaces();
      setChatSpaces(spaces);
      if (spaces[0]) setSelectedSpace(spaces[0].name);
      onNotify(
        isBn
          ? `${spaces.length}টি Google Chat স্পেস লোড হয়েছে।`
          : `Loaded ${spaces.length} Google Chat space(s).`,
        'success'
      );
    } catch (err) {
      const msg = (err as Error).message;
      setChatErrorHint(msg);
      onNotify(msg, 'error');
    }
  };

  const handleReadDoc = async () => {
    if (!docIdInput.trim()) return;
    try {
      const doc = await readGoogleDocText(docIdInput);
      setDocPreview(doc);
      onNotify(
        isBn ? `Google Doc "${doc.title}" লোড হয়েছে।` : `Loaded Google Doc "${doc.title}".`,
        'success'
      );
    } catch (err) {
      onNotify((err as Error).message, 'error');
    }
  };

  const handleReadForm = async () => {
    if (!formIdInput.trim()) return;
    try {
      const summary = await getGoogleFormSummary(formIdInput);
      setFormSummary(summary);
      onNotify(
        isBn ? `Google Form "${summary.title}" লোড হয়েছে।` : `Loaded Google Form "${summary.title}".`,
        'success'
      );
    } catch (err) {
      onNotify((err as Error).message, 'error');
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
            {t.settingsHeading}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t.settingsSubheading}
          </p>
        </div>
      </div>

      {/* Tab Bar */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto no-scrollbar">
        {(
          [
            { id: 'brand', label: t.settingsTabBrand, Icon: Briefcase },
            { id: 'agent', label: t.settingsTabAgent, Icon: Bot },
            { id: 'connectors', label: t.settingsTabConnectors, Icon: Plug },
            { id: 'customization', label: t.settingsTabCustomization, Icon: Palette },
            { id: 'workspace', label: t.settingsTabWorkspace, Icon: LayoutGrid },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              tab === id
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: Brand Profile */}
      {tab === 'brand' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
          {/* Import & Auto-Fill from Facebook Page URL */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2.5">
            <div>
              <label
                htmlFor="facebook-page-url-input"
                className="text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                {t.importFbUrlLabel}
              </label>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.importFbUrlSub}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="facebook-page-url-input"
                type="text"
                value={fbPageUrlInput}
                onChange={(e) => {
                  setFbPageUrlInput(e.target.value);
                  setFbPageError('');
                  onUpdateBrand({ ...brandProfile, facebookPageUrl: e.target.value });
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAnalyzeFacebookPage();
                  }
                }}
                placeholder="https://www.facebook.com/yourbrandpage"
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={handleAnalyzeFacebookPage}
                disabled={analyzingFbPage}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 min-h-[38px]"
              >
                {analyzingFbPage ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{analyzingFbPage ? t.analyzingPageBtn : t.analyzePageBtn}</span>
              </button>
            </div>
            {fbPageError && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                  {fbPageError}
                </p>
                {fbPageError.includes('Connectors') && (
                  <button
                    type="button"
                    onClick={() => setTab('connectors')}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    {t.settingsTabConnectors}
                  </button>
                )}
              </div>
            )}
            {(fbPageSources.length > 0 || fbRetrievalMethod) && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[11px] text-slate-500">
                {fbRetrievalMethod && (
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    {fbRetrievalMethod === 'meta_graph_api'
                      ? isBn
                        ? 'Meta Graph API থেকে সংগৃহীত'
                        : 'Retrieved via Meta Graph API'
                      : fbRetrievalMethod === 'facebook_opengraph'
                        ? isBn
                          ? 'ফেসবুক পেজ থেকে সংগৃহীত'
                          : 'Retrieved from Facebook Page'
                        : fbRetrievalMethod === 'facebook_page_plugin'
                          ? isBn
                            ? 'ফেসবুক এম্বেড থেকে সংগৃহীত'
                            : 'Retrieved via Facebook Embed'
                          : isBn
                            ? 'সার্চ গ্রাউন্ডিং থেকে সংগৃহীত'
                            : 'Retrieved via Search Grounding'}
                  </span>
                )}
                {fbPageSources.length > 0 && <span>{isBn ? 'উৎস:' : 'Sources:'}</span>}
                {fbPageSources.slice(0, 3).map((src, idx) => (
                  <a
                    key={idx}
                    href={src.uri}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline truncate max-w-[220px]"
                  >
                    <ExternalLink className="w-3 h-3 shrink-0" />
                    <span className="truncate">{src.title}</span>
                  </a>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
            {avatarBroken || !brandProfile.avatarUrl ? (
              <div className="w-16 h-16 rounded-2xl bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-base font-bold text-slate-700 dark:text-slate-200 shrink-0">
                {brandProfile.brandName.slice(0, 2).toUpperCase()}
              </div>
            ) : (
              <img
                src={brandProfile.avatarUrl}
                alt={brandProfile.brandName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarBroken(true)}
                className="w-16 h-16 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            )}
            <div className="space-y-2 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <label className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{t.uploadBrandLogoBtn}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </label>
                {[BRAND_AVATAR_DEFAULT, PRODUCT_HERO_DEFAULT, PRODUCT_FLATLAY_DEFAULT].map(
                  (presetUrl, i) => (
                    <button
                      key={presetUrl}
                      type="button"
                      onClick={() => onUpdateBrand({ ...brandProfile, avatarUrl: presetUrl })}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {isBn ? `প্রিসেট ${i + 1}` : `Preset ${i + 1}`}
                    </button>
                  )
                )}
              </div>
              <p className="text-xs text-slate-500">
                {t.brandAvatarHelp}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.cbkBrandNameLabel}
              </label>
              <input
                type="text"
                value={brandProfile.brandName}
                onChange={(e) => onUpdateBrand({ ...brandProfile, brandName: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.cbkPageHandleLabel}
              </label>
              <input
                type="text"
                value={brandProfile.pageHandle}
                onChange={(e) => onUpdateBrand({ ...brandProfile, pageHandle: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.cbkIndustryLabel}
              </label>
              <input
                type="text"
                value={brandProfile.industry}
                onChange={(e) => onUpdateBrand({ ...brandProfile, industry: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.cbkWebsiteLabel}
              </label>
              <input
                type="url"
                value={brandProfile.websiteUrl}
                onChange={(e) => onUpdateBrand({ ...brandProfile, websiteUrl: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.brandVoiceToneLabel}
              </label>
              <input
                type="text"
                value={brandProfile.brandVoice}
                onChange={(e) => onUpdateBrand({ ...brandProfile, brandVoice: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.primaryAudienceLabel}
              </label>
              <input
                type="text"
                value={brandProfile.targetAudience}
                onChange={(e) =>
                  onUpdateBrand({ ...brandProfile, targetAudience: e.target.value })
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
                value={brandProfile.defaultProductPitch}
                onChange={(e) =>
                  onUpdateBrand({ ...brandProfile, defaultProductPitch: e.target.value })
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
                value={brandProfile.defaultVideoScript}
                onChange={(e) =>
                  onUpdateBrand({ ...brandProfile, defaultVideoScript: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.cbkHashtagsLabel}
              </label>
              <input
                type="text"
                value={brandProfile.defaultHashtags.join(', ')}
                onChange={(e) =>
                  onUpdateBrand({
                    ...brandProfile,
                    defaultHashtags: e.target.value
                      .split(/[,\s]+/)
                      .map((item) => item.trim())
                      .filter(Boolean)
                      .map((item) => (item.startsWith('#') ? item : `#${item}`)),
                  })
                }
                placeholder="#BrandName, #ProductLaunch"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={brandProfile.verified}
              onChange={(e) => onUpdateBrand({ ...brandProfile, verified: e.target.checked })}
              className="w-4 h-4 rounded"
            />
            <span>{t.metaVerifiedCheckbox}</span>
          </label>
        </div>
      )}

      {/* TAB 2: Agent Identity & Skills */}
      {tab === 'agent' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.agentIdentityLabel}
              </label>
              <input
                type="text"
                value={agentConfig.identityName}
                onChange={(e) =>
                  onUpdateAgent({ ...agentConfig, identityName: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>{t.creativityDialLabel}</span>
                <span className="tabular-nums font-mono">
                  {(agentConfig.creativityLevel / 100).toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={agentConfig.creativityLevel}
                onChange={(e) =>
                  onUpdateAgent({ ...agentConfig, creativityLevel: Number(e.target.value) })
                }
                className="w-full accent-blue-600 mt-2"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.customSystemPromptLabel}
              </label>
              <textarea
                rows={4}
                value={agentConfig.systemPrompt}
                onChange={(e) =>
                  onUpdateAgent({ ...agentConfig, systemPrompt: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t.agentCapabilitiesTitle}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(
                [
                  {
                    key: 'toneShift',
                    label: isBn ? 'টোন শিফট (Tone Shift)' : 'Tone Shift',
                    desc: isBn
                      ? 'শেয়ারযোগ্য, পেশাদার ও গল্প-নির্ভর ৩টি ভঙ্গিতে লেখা রূপান্তর করুন'
                      : 'Adapt copy across Shareable, Professional, and Storytelling modes',
                  },
                  {
                    key: 'hashtagGenerator',
                    label: isBn ? 'হ্যাশট্যাগ জেনারেটর' : 'Hashtag Generator',
                    desc: isBn
                      ? 'তৈরি হওয়া ফরম্যাটে স্বয়ংক্রিয়ভাবে প্রাসঙ্গিক ক্যাম্পেইন ট্যাগ যোগ করুন'
                      : 'Automatically append relevant campaign tags to generated formats',
                  },
                  {
                    key: 'safetyGuardrails',
                    label: isBn ? 'সেফটি গার্ডরেইলস' : 'Safety Guardrails',
                    desc: isBn
                      ? 'Meta কমিউনিটি ও অ্যাড নীতিমালা অনুযায়ী কঠোর যাচাই চালু রাখুন'
                      : 'Enforce strict Meta Community & Advertising Policy screening',
                  },
                  {
                    key: 'searchGrounding',
                    label: isBn ? 'Google Search গ্রাউন্ডিং' : 'Google Search Grounding',
                    desc: isBn
                      ? 'কিওয়ার্ড ইঞ্জিনে রিয়েল-টাইম ওয়েব ট্রেন্ড উৎস সংগ্রহ করুন'
                      : 'Pull real-time web trend sources in Keyword Engine',
                  },
                  {
                    key: 'highThinkingMode',
                    label: isBn
                      ? 'হাই থিংকিং কৌশল (Gemini 4 Carbon)'
                      : 'High Thinking Strategy (Gemini 4 Carbon)',
                    desc: isBn
                      ? 'জটিল ক্যাম্পেইন পরিকল্পনার জন্য ThinkingLevel.HIGH সক্রিয় করুন'
                      : 'Enable ThinkingLevel.HIGH for complex campaign reasoning',
                  },
                ] as const
              ).map(({ key, label, desc }) => (
                <label
                  key={key}
                  className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {label}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={agentConfig.skills[key]}
                    onChange={(e) =>
                      onUpdateAgent({
                        ...agentConfig,
                        skills: { ...agentConfig.skills, [key]: e.target.checked },
                      })
                    }
                    className="w-4 h-4 mt-0.5 rounded"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Connectors & APIs (Key-masked platform routing fields) */}
      {tab === 'connectors' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t.externalRoutingTitle}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.externalRoutingSub}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {isBn ? 'Meta Graph API ভার্সন' : 'Meta Graph API Version'}
              </label>
              <input
                type="text"
                value={connectors.metaGraphVersion}
                onChange={(e) =>
                  onUpdateConnectors({ ...connectors, metaGraphVersion: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {isBn ? 'Meta পেজ আইডি (Page ID)' : 'Meta Page ID'}
              </label>
              <input
                type="text"
                value={connectors.metaPageId}
                onChange={(e) =>
                  onUpdateConnectors({ ...connectors, metaPageId: e.target.value })
                }
                placeholder={isBn ? 'যেমন: 104928194827' : 'e.g. 104928194827'}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono"
              />
            </div>

            {(
              [
                {
                  key: 'metaAccessToken',
                  label: isBn
                    ? 'Meta পেজ অ্যাক্সেস টোকেন (Graph API v20.0)'
                    : 'Meta Page Access Token (Graph API v20.0)',
                  placeholder: 'EAAGm0PX4ZCps...',
                },
                {
                  key: 'openAiKey',
                  label: isBn ? 'OpenAI রাউটিং কী (ঐচ্ছিক)' : 'OpenAI Routing Key (Optional)',
                  placeholder: 'sk-...',
                },
                {
                  key: 'anthropicKey',
                  label: isBn ? 'Anthropic রাউটিং কী (ঐচ্ছিক)' : 'Anthropic Routing Key (Optional)',
                  placeholder: 'sk-ant-...',
                },
                {
                  key: 'webhookVerifyToken',
                  label: isBn ? 'ওয়েবহুক ভেরিফাই টোকেন' : 'Webhook Verify Token',
                  placeholder: 'verify_token_...',
                },
              ] as const
            ).map(({ key, label, placeholder }) => (
              <div key={key} className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {label}
                </label>
                <div className="relative">
                  <input
                    type={showSecrets[key] ? 'text' : 'password'}
                    value={connectors[key]}
                    onChange={(e) =>
                      onUpdateConnectors({ ...connectors, [key]: e.target.value })
                    }
                    placeholder={placeholder}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-3 pr-10 py-2 text-sm font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => toggleSecret(key)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={isBn ? 'গোপন তথ্য দেখান বা লুকান' : 'Toggle visibility'}
                  >
                    {showSecrets[key] ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            ))}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {isBn ? 'ইভেন্ট ওয়েবহুক কলব্যাক লিংক' : 'Event Webhook Callback URL'}
              </label>
              <input
                type="url"
                value={connectors.webhookUrl}
                onChange={(e) =>
                  onUpdateConnectors({ ...connectors, webhookUrl: e.target.value })
                }
                placeholder="https://api.yourbrand.com/webhooks/meta"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {isBn ? 'Slack HITL নোটিফিকেশন ওয়েবহুক লিংক' : 'Slack HITL Notification Webhook URL'}
              </label>
              <input
                type="url"
                value={connectors.slackWebhookUrl}
                onChange={(e) =>
                  onUpdateConnectors({ ...connectors, slackWebhookUrl: e.target.value })
                }
                placeholder="https://hooks.slack.com/services/..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Customization Engine */}
      {tab === 'customization' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {/* Language Selection (Bangla Default + English Second Option) */}
            <div className="space-y-2 sm:col-span-2 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {t.appLanguageHeading}
                </label>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {t.appLanguageDesc}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {(
                  [
                    {
                      id: 'bn',
                      title: t.langOptionBnTitle,
                      sub: t.langOptionBnSub,
                      codeBadge: 'বাং',
                    },
                    {
                      id: 'en',
                      title: t.langOptionEnTitle,
                      sub: t.langOptionEnSub,
                      codeBadge: 'EN',
                    },
                  ] as Array<{ id: AppLanguage; title: string; sub: string; codeBadge: string }>
                ).map((opt) => {
                  const selected = customization.language === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateCustomization({ ...customization, language: opt.id })}
                      className={`p-3.5 rounded-xl border text-left flex items-start gap-3 cursor-pointer transition-colors ${
                        selected
                          ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <span
                        className={`w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                          selected
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {opt.codeBadge}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-semibold ${
                            selected
                              ? 'text-blue-700 dark:text-blue-300'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {opt.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {opt.sub}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.globalDensityLabel}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'compact', label: t.densityCompact },
                    { id: 'comfortable', label: t.densityComfortable },
                    { id: 'loose', label: t.densityLoose },
                  ] as Array<{ id: LayoutDensity; label: string }>
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onUpdateCustomization({ ...customization, density: d.id })}
                    className={`py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                      customization.density === d.id
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.colorThemeLabel}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'system', label: t.themeSystem },
                    { id: 'light', label: t.themeLight },
                    { id: 'dark', label: t.themeDark },
                  ] as Array<{ id: ThemePreference; label: string }>
                ).map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => onUpdateCustomization({ ...customization, theme: th.id })}
                    className={`py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                      customization.theme === th.id
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {th.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.accentColorLabel}
              </label>
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    { id: 'facebook', label: isBn ? 'মেটা নীল' : 'Meta Blue', hex: '#1877F2' },
                    { id: 'indigo', label: isBn ? 'ইন্ডিগো' : 'Indigo', hex: '#4F46E5' },
                    { id: 'emerald', label: isBn ? 'পান্না সবুজ' : 'Emerald', hex: '#059669' },
                    { id: 'slate', label: isBn ? 'অবসিডিয়ান' : 'Obsidian', hex: '#0F172A' },
                  ] as Array<{ id: AccentPreset; label: string; hex: string }>
                ).map((ac) => (
                  <button
                    key={ac.id}
                    type="button"
                    onClick={() => onUpdateCustomization({ ...customization, accent: ac.id })}
                    className={`p-2.5 rounded-xl border flex flex-col items-center gap-1.5 text-xs font-medium cursor-pointer ${
                      customization.accent === ac.id
                        ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30 font-semibold'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-full"
                      style={{ backgroundColor: ac.hex }}
                    />
                    <span className="truncate max-w-full">{ac.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.typographyPresetLabel}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'jakarta', label: 'Jakarta' },
                    { id: 'dm_sans', label: 'DM Sans' },
                    { id: 'outfit', label: 'Outfit' },
                  ] as Array<{ id: TypographyPreset; label: string }>
                ).map((tp) => (
                  <button
                    key={tp.id}
                    type="button"
                    onClick={() => onUpdateCustomization({ ...customization, typography: tp.id })}
                    className={`py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                      customization.typography === tp.id
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {tp.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: Google Workspace Hub (Drive, Sheets, Calendar, Docs, Tasks, Chat, Forms) */}
      {tab === 'workspace' && (
        <div className="space-y-5">
          {/* Authentication Banner */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t.wsConnectionHeading}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {workspaceUser && !needsWorkspaceAuth
                  ? `${t.wsConnectedAs} ${workspaceUser.displayName || workspaceUser.email}`
                  : t.wsSignInPrompt}
              </p>
            </div>

            {needsWorkspaceAuth || !workspaceUser ? (
              <button
                type="button"
                onClick={handleSignIn}
                disabled={signingIn}
                className="inline-flex items-center gap-3 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 text-sm font-medium shadow-sm hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer shrink-0"
              >
                <svg className="w-4 h-4" viewBox="0 0 48 48" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
                <span>{signingIn ? t.signingInBtn : t.signInGoogleBtn}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onGoogleSignOut}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t.signOutBtn}</span>
              </button>
            )}
          </div>

          {!needsWorkspaceAuth && workspaceUser && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Google Drive */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <FolderOpen className="w-4 h-4 text-blue-600" />
                    <span>{isBn ? 'Google Drive অ্যাসেটস' : 'Google Drive Assets'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleLoadDrive}
                      disabled={driveLoading}
                      className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                    >
                      {driveLoading
                        ? isBn
                          ? 'লোড হচ্ছে...'
                          : 'Loading...'
                        : isBn
                          ? 'ফাইল দেখুন'
                          : 'Browse Files'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onRequestWorkspaceConfirm({
                          title: isBn
                            ? 'সক্রিয় ড্রাফট Google Drive-এ সেভ করবেন?'
                            : 'Save Active Draft to Google Drive?',
                          description: isBn
                            ? `আপনার Google Drive-এ "${brandProfile.brandName} - ${draft.format} Draft.txt" নামে একটি নতুন ফাইল তৈরি হবে।`
                            : `Creates a new text brief file "${brandProfile.brandName} - ${draft.format} Draft.txt" in your Google Drive.`,
                          serviceName: 'Google Drive',
                          confirmLabel: isBn ? 'Drive-এ সেভ করুন' : 'Save to Drive',
                          onConfirm: async () => {
                            const created = await savePostSummaryToDrive(
                              `${brandProfile.brandName} - ${draft.format} Draft`,
                              draft.content
                            );
                            onNotify(
                              isBn
                                ? `"${created.name}" Google Drive-এ সেভ হয়েছে।`
                                : `Saved "${created.name}" to Google Drive.`,
                              'success'
                            );
                          },
                        })
                      }
                      className="text-xs font-semibold text-emerald-600 hover:underline cursor-pointer"
                    >
                      {isBn ? 'ড্রাফট সেভ' : 'Save Draft'}
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {driveFiles.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      {isBn
                        ? 'Drive মিডিয়া ও ডকুমেন্ট দেখতে "ফাইল দেখুন" বাটনে ক্লিক করুন।'
                        : 'Click Browse Files to view Drive media & docs.'}
                    </p>
                  ) : (
                    driveFiles.map((f) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between gap-2 text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-950"
                      >
                        <span className="truncate font-medium">{f.name}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          {f.mimeType.startsWith('image/') && f.thumbnailLink && (
                            <button
                              type="button"
                              onClick={() => {
                                onAttachMedia({
                                  id: `drv_${f.id}`,
                                  type: 'image',
                                  url: f.thumbnailLink!,
                                  name: f.name,
                                  mimeType: f.mimeType,
                                  source: 'drive',
                                });
                                onNotify(
                                  isBn
                                    ? `Drive থেকে "${f.name}" যুক্ত করা হয়েছে।`
                                    : `Attached "${f.name}" from Drive.`,
                                  'success'
                                );
                              }}
                              className="text-blue-600 hover:underline cursor-pointer"
                            >
                              {isBn ? 'যুক্ত করুন' : 'Attach'}
                            </button>
                          )}
                          {f.mimeType === 'application/vnd.google-apps.document' && (
                            <button
                              type="button"
                              onClick={() => setDocIdInput(f.id)}
                              className="text-blue-600 hover:underline cursor-pointer"
                            >
                              {isBn ? 'Doc ID নিন' : 'Use Doc ID'}
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Google Docs */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <FileText className="w-4 h-4 text-blue-600" />
                    <span>{isBn ? 'Google Docs ব্রিফ' : 'Google Docs Briefs'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onRequestWorkspaceConfirm({
                        title: isBn
                          ? 'নতুন Google Doc ব্রিফ তৈরি করবেন?'
                          : 'Create New Google Doc Brief?',
                        description: isBn
                          ? `"${brandProfile.brandName} Campaign Script" শিরোনামে আপনার সক্রিয় ড্রাফট ও স্ক্রিপ্টসহ একটি নতুন Google Doc তৈরি হবে।`
                          : `Creates a new Google Doc titled "${brandProfile.brandName} Campaign Script" containing your active draft and script.`,
                        serviceName: 'Google Docs',
                        confirmLabel: isBn ? 'Doc তৈরি করুন' : 'Create Doc',
                        onConfirm: async () => {
                          const doc = await createGoogleDocBrief(
                            `${brandProfile.brandName} Campaign Script`,
                            `Post Copy:\n${draft.content}\n\nProduct Pitch:\n${
                              draft.pitchUsed || brandProfile.defaultProductPitch
                            }`
                          );
                          onNotify(
                            isBn
                              ? `Google Doc তৈরি হয়েছে (ID: ${doc.documentId})।`
                              : `Created Google Doc (ID: ${doc.documentId}).`,
                            'success'
                          );
                        },
                      })
                    }
                    className="text-xs font-semibold text-emerald-600 hover:underline cursor-pointer"
                  >
                    {isBn ? 'স্ক্রিপ্ট Doc তৈরি' : 'Export Script Doc'}
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={docIdInput}
                    onChange={(e) => setDocIdInput(e.target.value)}
                    placeholder={isBn ? 'Google Doc ID পেস্ট করুন...' : 'Paste Google Doc ID...'}
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleReadDoc}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                  >
                    {isBn ? 'পড়ুন' : 'Read'}
                  </button>
                </div>
                {docPreview && (
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{docPreview.title}</span>
                      <button
                        type="button"
                        onClick={() => {
                          onImportBriefToComposer(docPreview.text);
                          onNotify(
                            isBn
                              ? 'Google Doc ব্রিফ কম্পোজারে লোড হয়েছে।'
                              : 'Loaded Google Doc brief into Composer.',
                            'success'
                          );
                        }}
                        className="text-blue-600 hover:underline cursor-pointer font-semibold"
                      >
                        {isBn ? 'কম্পোজারে নিন' : 'Load to Composer'}
                      </button>
                    </div>
                    <p className="text-slate-500 line-clamp-3">{docPreview.text}</p>
                  </div>
                )}
              </div>

              {/* Google Sheets */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                  <span>{isBn ? 'Google Sheets কনটেন্ট লগ' : 'Google Sheets Content Log'}</span>
                </div>
                <p className="text-xs text-slate-500">
                  {isBn
                    ? `কিউয়ে থাকা, শিডিউল করা ও প্রকাশিত মোট ${posts.length}টি পোস্ট Google Sheet-এ এক্সপোর্ট করুন।`
                    : `Export all ${posts.length} queued, scheduled, and published posts to a structured Google Sheet.`}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onRequestWorkspaceConfirm({
                      title: isBn
                        ? 'ক্যাম্পেইন লগ Google Sheets-এ এক্সপোর্ট করবেন?'
                        : 'Export Campaign Log to Google Sheets?',
                      description: isBn
                        ? `স্ট্যাটাস, ফরম্যাট, চ্যানেল ও সময়সূচীসহ ${posts.length}টি পোস্টের একটি নতুন Google Spreadsheet তৈরি হবে।`
                        : `Creates a new Google Spreadsheet with ${posts.length} campaign post row(s) including status, format, channel, and schedule timestamp.`,
                      serviceName: 'Google Sheets',
                      confirmLabel: isBn ? 'শিট তৈরি করুন' : 'Create Spreadsheet',
                      onConfirm: async () => {
                        const rows = [
                          ['ID', 'Format', 'Status', 'Channel', 'Scheduled For', 'Summary'],
                          ...posts.map((p) => [
                            p.id,
                            p.format,
                            p.status,
                            p.channel,
                            p.scheduledFor,
                            p.contentSummary,
                          ]),
                        ];
                        const sheet = await exportCampaignToGoogleSheet(
                          `${brandProfile.brandName} Facebook Schedule`,
                          rows
                        );
                        onNotify(
                          isBn
                            ? `ক্যাম্পেইন শিট এক্সপোর্ট হয়েছে (${sheet.spreadsheetId})।`
                            : `Exported campaign sheet (${sheet.spreadsheetId}).`,
                          'success'
                        );
                      },
                    })
                  }
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  {isBn ? 'Sheets-এ সময়সূচী এক্সপোর্ট' : 'Export Schedule to Sheets'}
                </button>
              </div>

              {/* Google Calendar & Google Tasks */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <Calendar className="w-4 h-4 text-blue-600" />
                    <span>{isBn ? 'Calendar ও Tasks' : 'Calendar & Tasks'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleLoadCalendar}
                      className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                    >
                      {isBn ? 'ইভেন্ট লোড' : 'Load Events'}
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadTasks}
                      className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                    >
                      {isBn ? 'টাস্ক লোড' : 'Load Tasks'}
                    </button>
                  </div>
                </div>
                {calendarEvents.length > 0 && (
                  <div className="space-y-1 max-h-24 overflow-y-auto text-xs">
                    {calendarEvents.map((ev) => (
                      <div key={ev.id} className="truncate text-slate-600 dark:text-slate-300">
                        · {ev.summary || (isBn ? 'ক্যাম্পেইন ইভেন্ট' : 'Campaign Event')}
                      </div>
                    ))}
                  </div>
                )}
                {taskLists.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onRequestWorkspaceConfirm({
                        title: isBn
                          ? 'Google Tasks-এ HITL রিভিউ টাস্ক তৈরি করবেন?'
                          : 'Create HITL Review Task in Google Tasks?',
                        description: isBn
                          ? `"${brandProfile.brandName} (${draft.format})"-এর জন্য "${taskLists[0].title}" তালিকায় একটি রিভিউ টাস্ক যোগ করবে।`
                          : `Adds a review task to "${taskLists[0].title}" for "${brandProfile.brandName} (${draft.format})".`,
                        serviceName: 'Google Tasks',
                        confirmLabel: isBn ? 'টাস্ক তৈরি করুন' : 'Create Task',
                        onConfirm: async () => {
                          await createCampaignTask(
                            taskLists[0].id,
                            `Review FB ${draft.format} post: ${brandProfile.brandName}`,
                            draft.content
                          );
                          onNotify(
                            isBn
                              ? 'Google Tasks-এ অনুমোদন রিভিউ টাস্ক তৈরি হয়েছে।'
                              : 'Created approval review task in Google Tasks.',
                            'success'
                          );
                        },
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                  >
                    <CheckSquare className="w-3.5 h-3.5" />
                    <span>{isBn ? 'রিভিউ টাস্ক তৈরি করুন' : 'Create Review Task'}</span>
                  </button>
                )}
              </div>

              {/* Google Chat */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <MessageSquare className="w-4 h-4 text-blue-600" />
                    <span>{isBn ? 'Google Chat HITL অ্যালার্ট' : 'Google Chat HITL Alerts'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleLoadChatSpaces}
                    className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    {isBn ? 'স্পেস লোড' : 'Load Spaces'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">
                  {isBn
                    ? 'Business/Enterprise Workspace অ্যাকাউন্ট এবং Google Cloud Console-এ Chat অ্যাপ কনফিগারেশন প্রয়োজন।'
                    : 'Requires a Business/Enterprise Workspace account & Chat app configuration in Google Cloud Console.'}
                </p>
                {chatErrorHint && (
                  <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-300 space-y-1">
                    <p>{chatErrorHint}</p>
                    <a
                      href="https://console.cloud.google.com/apis/api/chat.googleapis.com/hangouts-chat"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 underline font-semibold"
                    >
                      <span>
                        {isBn
                          ? 'Cloud Console-এ Google Chat অ্যাপ কনফিগার করুন'
                          : 'Configure Google Chat App in Cloud Console'}
                      </span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
                {chatSpaces.length > 0 && (
                  <div className="flex gap-2">
                    <select
                      value={selectedSpace}
                      onChange={(e) => setSelectedSpace(e.target.value)}
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                    >
                      {chatSpaces.map((sp) => (
                        <option key={sp.name} value={sp.name}>
                          {sp.displayName || sp.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        onRequestWorkspaceConfirm({
                          title: isBn
                            ? 'Google Chat-এ অনুমোদনের অনুরোধ পাঠাবেন?'
                            : 'Send Approval Request to Google Chat?',
                          description: isBn
                            ? `নির্বাচিত Google Chat স্পেসে আপনার সক্রিয় ফেসবুক ${draft.format} ড্রাফটসহ বার্তা পাঠাবে।`
                            : `Posts a message containing your active Facebook ${draft.format} draft to the selected Google Chat space.`,
                          serviceName: 'Google Chat',
                          confirmLabel: isBn ? 'বার্তা পাঠান' : 'Send Message',
                          onConfirm: async () => {
                            await sendChatApprovalMessage(
                              selectedSpace,
                              `[HITL Review Requested] ${brandProfile.brandName} (${draft.format}): ${draft.content}`
                            );
                            onNotify(
                              isBn
                                ? 'Google Chat-এ অনুমোদনের বার্তা পাঠানো হয়েছে।'
                                : 'Sent approval message to Google Chat.',
                              'success'
                            );
                          },
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      {isBn ? 'প্রিভিউ পাঠান' : 'Send Preview'}
                    </button>
                  </div>
                )}
              </div>

              {/* Google Forms */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <Loader2 className="w-4 h-4 text-violet-600 hidden" />
                    <span>{isBn ? 'Google Forms পোল' : 'Google Forms Polls'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onRequestWorkspaceConfirm({
                        title: isBn
                          ? 'সঙ্গী Google Form পোল তৈরি করবেন?'
                          : 'Create Companion Google Form Poll?',
                        description: isBn
                          ? `আপনার ফেসবুক পোল "${draft.poll.question}"-এর ${draft.poll.options.length}টি অপশনসহ একটি Google Form তৈরি করবে।`
                          : `Creates a Google Form mirroring your Facebook Poll "${draft.poll.question}" with ${draft.poll.options.length} choices.`,
                        serviceName: 'Google Forms',
                        confirmLabel: isBn ? 'Form তৈরি করুন' : 'Create Form',
                        onConfirm: async () => {
                          const created = await createPollGoogleForm(
                            `${brandProfile.brandName} Poll`,
                            draft.poll.question,
                            draft.poll.options
                          );
                          onNotify(
                            isBn
                              ? `Google Form তৈরি হয়েছে (${created.formId})।`
                              : `Created Google Form (${created.formId}).`,
                            'success'
                          );
                        },
                      })
                    }
                    className="text-xs font-semibold text-emerald-600 hover:underline cursor-pointer"
                  >
                    {isBn ? 'পোল Form তৈরি' : 'Create Poll Form'}
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={formIdInput}
                    onChange={(e) => setFormIdInput(e.target.value)}
                    placeholder={isBn ? 'Google Form ID পেস্ট করুন...' : 'Paste Google Form ID...'}
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleReadForm}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                  >
                    {isBn ? 'পরীক্ষা করুন' : 'Inspect'}
                  </button>
                </div>
                {formSummary && (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {formSummary.title}: {formSummary.questionCount}{' '}
                    {isBn ? 'টি প্রশ্ন' : 'questions'} ·{' '}
                    <span className="tabular-nums font-semibold">
                      {formSummary.responseCount} {isBn ? 'টি উত্তর' : 'responses'}
                    </span>
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
