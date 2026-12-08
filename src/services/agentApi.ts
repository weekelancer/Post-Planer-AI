import {
  AgentConfig,
  AppLanguage,
  BrandDocumentUploadInput,
  BrandImageUploadInput,
  BrandProfile,
  ComplianceResult,
  ConnectorSettings,
  GeneratedBrandKitDraft,
  GeneratedFormatPackItem,
  KeywordSuggestionResult,
  MediaAnalysisResult,
  OptimizationVariant,
  PlaceSuggestion,
  PostFormat,
  ScheduledPostItem,
} from '../types/marketing';
import { getStoredLanguage } from '../i18n/translations';

async function parseJsonSafely(res: Response): Promise<Record<string, unknown> | null> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function apiPost<T>(endpoint: string, payload: Record<string, unknown>): Promise<T> {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafely(res);
  if (!res.ok) {
    const errMsg =
      typeof data?.error === 'string' && data.error
        ? data.error
        : `Request failed with status ${res.status}`;
    throw new Error(errMsg);
  }
  if (!data) {
    throw new Error('Server returned an empty or invalid JSON response.');
  }
  return data as T;
}

export async function generateMultiFormatPosts(params: {
  brandProfile: BrandProfile;
  pitch: string;
  script: string;
  formats: PostFormat[];
  mediaDescriptions: string[];
  agentConfig: AgentConfig;
  language?: AppLanguage;
}): Promise<{ items: GeneratedFormatPackItem[]; modelUsed: string }> {
  return apiPost('/api/ai/generate-formats', {
    brandProfile: params.brandProfile,
    pitch: params.pitch,
    script: params.script,
    formats: params.formats,
    mediaDescriptions: params.mediaDescriptions,
    useHighThinking: params.agentConfig.skills.highThinkingMode,
    systemPrompt: params.agentConfig.systemPrompt,
    skills: params.agentConfig.skills,
    language: params.language ?? getStoredLanguage(),
  });
}

export async function optimizeDraftContent(params: {
  draftText: string;
  format: PostFormat;
  brandProfile: BrandProfile;
  agentConfig: AgentConfig;
  language?: AppLanguage;
}): Promise<{ variants: OptimizationVariant[]; modelUsed: string }> {
  return apiPost('/api/ai/optimize', {
    draftText: params.draftText,
    format: params.format,
    brandProfile: params.brandProfile,
    systemPrompt: params.agentConfig.systemPrompt,
    useHighThinking: params.agentConfig.skills.highThinkingMode,
    language: params.language ?? getStoredLanguage(),
  });
}

export async function evaluateDraftCompliance(params: {
  draftText: string;
  format: PostFormat;
  brandProfile: BrandProfile;
  safetyGuardrails: boolean;
  language?: AppLanguage;
}): Promise<ComplianceResult> {
  return apiPost('/api/ai/compliance', {
    ...params,
    language: params.language ?? getStoredLanguage(),
  });
}

export async function extractKeywordSuggestions(params: {
  draftText: string;
  brandProfile: BrandProfile;
  useSearchGrounding: boolean;
  language?: AppLanguage;
}): Promise<KeywordSuggestionResult> {
  return apiPost('/api/ai/keywords', {
    ...params,
    language: params.language ?? getStoredLanguage(),
  });
}

export async function searchGroundedPlaces(params: {
  query: string;
  latitude?: number;
  longitude?: number;
}): Promise<{ summary: string; places: PlaceSuggestion[] }> {
  return apiPost('/api/ai/places', params);
}

export async function analyzeMediaAsset(params: {
  mediaBase64: string;
  mimeType: string;
  mediaKind: 'image' | 'video';
  prompt?: string;
  language?: AppLanguage;
}): Promise<MediaAnalysisResult> {
  return apiPost('/api/ai/analyze-media', {
    ...params,
    language: params.language ?? getStoredLanguage(),
  });
}

export async function generateHighQualityImage(params: {
  prompt: string;
  aspectRatio: '1:1' | '3:4' | '4:3' | '9:16' | '16:9';
  imageSize: '1K' | '2K' | '4K';
}): Promise<{ imageUrl: string; caption: string; imageSize: string; aspectRatio: string }> {
  return apiPost('/api/ai/image-hq', params);
}

export async function createOrEditImage(params: {
  prompt: string;
  base64Image?: string;
  mimeType?: string;
  aspectRatio: '1:1' | '3:4' | '4:3' | '9:16' | '16:9';
}): Promise<{ imageUrl: string; caption: string }> {
  return apiPost('/api/ai/image-edit', params);
}

export async function generateOrAnimateVideo(params: {
  prompt: string;
  aspectRatio: '16:9' | '9:16';
  duration: '5s' | '10s';
  imageBase64?: string;
  imageMimeType?: string;
}): Promise<{ videoUrl: string; aspectRatio: string; duration: string }> {
  return apiPost('/api/ai/video', params);
}

export async function generateVoiceoverTts(params: {
  script: string;
  mode: 'single' | 'dual';
  voiceName: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  secondaryVoiceName?: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  stylePrompt?: string;
  speaker1Name?: string;
  speaker2Name?: string;
  secondaryScript?: string;
}): Promise<{ audioDataUrl: string }> {
  return apiPost('/api/ai/tts', params);
}

export async function generateLyriaMusic(params: {
  prompt: string;
  modelMode: 'clip' | 'pro';
  imageBase64?: string;
  imageMimeType?: string;
}): Promise<{ audioDataUrl: string; lyrics: string; modelUsed: string }> {
  return apiPost('/api/ai/music', params);
}

export async function analyzeFacebookPage(
  pageUrl: string,
  metaAccessToken?: string,
  language?: AppLanguage
): Promise<{
  profile: Partial<BrandProfile> & { facebookPageUrl: string };
  sources: Array<{ title: string; uri: string }>;
  retrievalMethod?: string;
}> {
  return apiPost('/api/ai/analyze-facebook-page', {
    pageUrl,
    ...(metaAccessToken ? { metaAccessToken } : {}),
    language: language ?? getStoredLanguage(),
  });
}

export async function buildBrandKitWithAi(params: {
  brandNameHint?: string;
  facebookPageUrl?: string;
  additionalDetails?: string;
  documents: BrandDocumentUploadInput[];
  images: BrandImageUploadInput[];
  language?: AppLanguage;
}): Promise<{ generatedKit: GeneratedBrandKitDraft }> {
  return apiPost('/api/ai/build-brand-kit', {
    brandNameHint: params.brandNameHint,
    facebookPageUrl: params.facebookPageUrl,
    additionalDetails: params.additionalDetails,
    language: params.language ?? getStoredLanguage(),
    documents: params.documents.map((d) => ({
      name: d.name,
      mimeType: d.mimeType,
      base64Data: d.base64Data,
      textContent: d.textContent,
    })),
    images: params.images.map((img) => ({
      name: img.name,
      mimeType: img.mimeType,
      role: img.role,
      dataUrl: img.dataUrl,
    })),
  });
}

export async function fetchPostFeed(): Promise<ScheduledPostItem[]> {
  const res = await fetch('/api/posts');
  const data = await parseJsonSafely(res);
  if (!res.ok) {
    const errMsg =
      typeof data?.error === 'string' && data.error
        ? data.error
        : `Failed to load posts (status ${res.status}).`;
    throw new Error(errMsg);
  }
  return Array.isArray(data?.posts) ? (data.posts as ScheduledPostItem[]) : [];
}

export async function submitPostAction(params: {
  action: 'publish' | 'schedule' | 'draft';
  format: PostFormat;
  brandName: string;
  fullContent: string;
  scheduledFor: string;
  channel: ScheduledPostItem['channel'];
  optimalWindowUsed: boolean;
  hitlApprovedBy?: string;
  mediaCount: number;
  connectors: ConnectorSettings;
}): Promise<{ post: ScheduledPostItem; posts: ScheduledPostItem[] }> {
  return apiPost('/api/posts', params);
}
