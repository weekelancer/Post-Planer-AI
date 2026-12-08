export type PostFormat =
  | 'text'
  | 'photo'
  | 'video'
  | 'reels'
  | 'live'
  | 'stories'
  | 'link'
  | 'carousel'
  | 'poll';

export type PrivacySetting = 'public' | 'friends' | 'only_me';

export type LayoutDensity = 'compact' | 'comfortable' | 'loose';

export type AccentPreset = 'facebook' | 'indigo' | 'emerald' | 'slate';

export type TypographyPreset = 'jakarta' | 'dm_sans' | 'outfit';

export type ThemePreference = 'system' | 'light' | 'dark';

export type AppLanguage = 'bn' | 'en';

export interface MediaAsset {
  id: string;
  type: 'image' | 'video';
  url: string;
  name: string;
  mimeType: string;
  aspectRatio?: string;
  source: 'upload' | 'preset' | 'ai_image' | 'ai_video' | 'drive';
  analysisSummary?: string;
}

export interface CarouselCard {
  id: string;
  title: string;
  description: string;
  ctaLabel: string;
  url: string;
  imageUrl: string;
}

export interface PollData {
  question: string;
  options: string[];
  durationDays: number;
}

export interface LinkPreviewData {
  url: string;
  domain: string;
  title: string;
  description: string;
  ctaLabel: string;
  imageUrl?: string;
}

export interface LiveBroadcastData {
  title: string;
  talkingPoints: string[];
  pinnedComment: string;
  streamKeyLabel: string;
}

export interface StoryFrameData {
  headline: string;
  stickerText: string;
  ctaLabel: string;
  ctaUrl: string;
}

export interface BrandProfile {
  facebookPageUrl?: string;
  brandName: string;
  pageHandle: string;
  avatarUrl: string;
  verified: boolean;
  industry: string;
  brandVoice: string;
  targetAudience: string;
  websiteUrl: string;
  defaultHashtags: string[];
  defaultProductPitch: string;
  defaultVideoScript: string;
}

export interface AgentSkills {
  toneShift: boolean;
  hashtagGenerator: boolean;
  safetyGuardrails: boolean;
  searchGrounding: boolean;
  highThinkingMode: boolean;
}

export interface AgentConfig {
  identityName: string;
  systemPrompt: string;
  creativityLevel: number; // 0 to 100 mapped cleanly to reasoning depth / prompt guidance
  skills: AgentSkills;
}

export interface ConnectorSettings {
  metaGraphVersion: string;
  metaPageId: string;
  metaAccessToken: string;
  openAiKey: string;
  anthropicKey: string;
  webhookUrl: string;
  webhookVerifyToken: string;
  slackWebhookUrl: string;
}

export interface CustomizationSettings {
  density: LayoutDensity;
  accent: AccentPreset;
  typography: TypographyPreset;
  theme: ThemePreference;
  language: AppLanguage;
}

export interface PostDraft {
  id: string;
  format: PostFormat;
  categoryId?: string;
  categoryTitle?: string;
  content: string;
  backgroundStyleId: string;
  feelingActivity: string;
  checkInLocation: string;
  checkInMapUri?: string;
  privacy: PrivacySetting;
  media: MediaAsset[];
  carouselCards: CarouselCard[];
  poll: PollData;
  linkPreview: LinkPreviewData;
  liveData: LiveBroadcastData;
  storyData: StoryFrameData;
  soundtrackUrl?: string;
  soundtrackTitle?: string;
  voiceoverUrl?: string;
  pitchUsed?: string;
  scriptUsed?: string;
}

export interface OptimizationVariant {
  style: string;
  headline: string;
  content: string;
  rationale: string;
}

export interface FlaggedTerm {
  phrase: string;
  reason: string;
  suggestion: string;
}

export interface ComplianceResult {
  status: 'PASS' | 'WARN' | 'FLAG';
  sentiment: 'Positive' | 'Neutral' | 'Urgent' | 'Risky';
  summary: string;
  flaggedTerms: FlaggedTerm[];
  recommendations: string[];
  checkedAt: string;
}

export interface GroundedSource {
  title: string;
  uri: string;
}

export interface KeywordSuggestionResult {
  hashtags: string[];
  topics: string[];
  trendingAngles: string[];
  sources: GroundedSource[];
}

export interface PlaceSuggestion {
  name: string;
  address?: string;
  uri?: string;
  snippet?: string;
}

export interface MediaAnalysisResult {
  summary: string;
  visualHooks: string[];
  keyHighlights: string[];
  suggestedPitch: string;
  suggestedScript: string;
  recommendedFormat: PostFormat;
}

export type PostPublishStatus = 'Scheduled' | 'Published' | 'Failed' | 'Draft';

export interface ScheduledPostItem {
  id: string;
  format: PostFormat;
  brandName: string;
  contentSummary: string;
  fullContent: string;
  status: PostPublishStatus;
  scheduledFor: string;
  createdAt: string;
  channel: 'Facebook Page' | 'Meta Ads Manager' | 'Facebook Reels' | 'Facebook Stories';
  optimalWindowUsed: boolean;
  hitlApprovedBy?: string;
  mediaCount: number;
  externalRef?: string;
  errorMessage?: string;
}

export interface GeneratedFormatPackItem {
  format: PostFormat;
  content: string;
  hashtags: string[];
  hook: string;
  linkTitle?: string;
  linkDescription?: string;
  linkCta?: string;
  pollQuestion?: string;
  pollOptions?: string[];
  liveTitle?: string;
  liveTalkingPoints?: string[];
  livePinnedComment?: string;
  storyHeadline?: string;
  storySticker?: string;
  carouselHeadlines?: string[];
}

export type PostCategoryPriority = 'Highest' | 'Top 5 Priority' | 'Standard';

export type PostCategoryCluster = 'sales' | 'trust' | 'education' | 'operations';

export interface PostTemplateField {
  key: string;
  label: string;
  defaultValue: string;
}

export interface PostCategoryTemplateVariant {
  id: string;
  label: string;
  format: PostFormat;
  bodyTemplate: string;
  pitchTemplate: string;
  scriptTemplate: string;
  feelingActivity?: string;
  hashtags: string[];
  pollQuestion?: string;
  pollOptions?: string[];
}

export interface PostContentCategory {
  id: string;
  order: number;
  title: string;
  shortLabel: string;
  bnTitle: string;
  cluster: PostCategoryCluster;
  priority: PostCategoryPriority;
  isTopFiveRecommended: boolean;
  purpose: string;
  contentTypes: string[];
  requiredElements: string[];
  guidelineNote?: string;
  recommendedFormat: PostFormat;
  defaultFields: PostTemplateField[];
  variants: PostCategoryTemplateVariant[];
}

export interface CorePostFormatGuide {
  id: PostFormat;
  title: string;
  bnTitle: string;
  descriptionBn: string;
  bestForTags: string[];
  linkedCategoryIds: string[];
  contentMixPillar: string;
}

export type BrandBuildSection =
  | 'all_assets'
  | 'guidelines'
  | 'logos'
  | 'colours'
  | 'fonts'
  | 'stickers'
  | 'graphics'
  | 'charts';

export interface BrandLogoItem {
  id: string;
  label: string;
  variant: 'primary' | 'dark' | 'monogram' | 'lockup';
  imageUrl?: string;
  wordmark: string;
  usageNote: string;
}

export interface BrandColourToken {
  id: string;
  name: string;
  hex: string;
  role: 'Primary' | 'Accent' | 'Surface' | 'Neutral' | 'Semantic';
}

export interface BrandFontSpec {
  id: string;
  role: 'Display' | 'Body' | 'Monospace';
  family: string;
  typographyPreset?: TypographyPreset;
  weights: string;
  sampleLine: string;
}

export interface BrandStickerItem {
  id: string;
  title: string;
  headline: string;
  subline: string;
  bgHex: string;
  textHex: string;
  targetFormat: PostFormat;
}

export interface BrandGraphicItem {
  id: string;
  title: string;
  categoryLabel: string;
  aspectRatio: '1:1' | '4:3' | '16:9' | '9:16';
  imageUrl: string;
  captionHint: string;
}

export interface BrandGuidelines {
  missionStatement: string;
  storeAddress: string;
  contactPhone: string;
  doRules: string[];
  dontRules: string[];
  brandValues?: string[];
  audienceSegments?: string[];
  keyMessages?: string[];
  visualStyleSummary?: string;
}

export interface BrandKit {
  id: string;
  profile: BrandProfile;
  guidelines: BrandGuidelines;
  logos: BrandLogoItem[];
  colours: BrandColourToken[];
  fonts: BrandFontSpec[];
  stickers: BrandStickerItem[];
  graphics: BrandGraphicItem[];
}

export interface BrandDocumentUploadInput {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  base64Data?: string;
  textContent?: string;
}

export interface BrandImageUploadInput {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  role: 'logo' | 'product' | 'reference';
  dataUrl: string;
}

export interface GeneratedBrandKitDraft {
  brandOverview: {
    brandName: string;
    pageHandle: string;
    industry: string;
    websiteUrl: string;
    missionStatement: string;
    brandValues: string[];
    storeAddress: string;
    contactPhone: string;
  };
  audience: {
    targetAudience: string;
    audienceSegments: string[];
  };
  messaging: {
    defaultProductPitch: string;
    defaultVideoScript: string;
    keyMessages: string[];
    defaultHashtags: string[];
  };
  toneOfVoice: {
    brandVoice: string;
    doRules: string[];
    dontRules: string[];
  };
  visualIdentity: {
    visualStyleSummary: string;
    displayFont: 'Plus Jakarta Sans' | 'Outfit' | 'DM Sans';
    bodyFont: 'DM Sans' | 'Plus Jakarta Sans';
    colours: Array<{
      name: string;
      hex: string;
      role: 'Primary' | 'Accent' | 'Surface' | 'Neutral' | 'Semantic';
    }>;
    stickers: Array<{
      title: string;
      headline: string;
      subline: string;
      bgHex: string;
    }>;
  };
  extractedSourcesSummary: string;
}



