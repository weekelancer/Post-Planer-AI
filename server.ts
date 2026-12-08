import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import dns from 'dns/promises';
import net from 'net';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import mammoth from 'mammoth';
import WordExtractor from 'word-extractor';

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '100mb' }));

let cachedAiKey: string | undefined;
let cachedAiClient: GoogleGenAI | null = null;
let cachedTtsClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Please add your API key in Settings > Secrets.'
    ) as Error & { statusCode?: number };
    err.statusCode = 400;
    throw err;
  }
  if (!cachedAiClient || cachedAiKey !== apiKey) {
    cachedAiKey = apiKey;
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}

function getTtsAiClient(): GoogleGenAI {
  getAiClient();
  if (!cachedTtsClient) {
    throw new Error('TTS client failed to initialize.');
  }
  return cachedTtsClient;
}

function isQuotaError(error: unknown): boolean {
  const errObj = error as { status?: number; statusCode?: number; message?: string };
  const status = errObj.statusCode || errObj.status;
  const msg = String(errObj.message || '');
  return status === 429 || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('"code":429');
}

function isFreeTierZeroLimitError(error: unknown): boolean {
  const errObj = error as { message?: string };
  const msg = String(errObj.message || '');
  return msg.includes('limit: 0') || msg.includes('free_tier');
}

async function withRetry<T>(fn: () => Promise<T>, retries = 1, baseDelayMs = 900): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < retries && isQuotaError(err) && !isFreeTierZeroLimitError(err)) {
        await new Promise((r) => setTimeout(r, baseDelayMs * Math.pow(2, attempt)));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

function handleAiError(res: Response, error: unknown, context: string) {
  const errObj = error as { status?: number; statusCode?: number; message?: string };
  const status = errObj.statusCode || errObj.status || 500;
  const rawMsg = errObj.message || 'Unknown upstream AI error';

  if (isQuotaError(error)) {
    console.warn(`[AI Quota Notice - ${context}]`, rawMsg);
  } else {
    console.error(`[AI Route Error - ${context}]`, error);
  }

  let userMessage = rawMsg;
  if (rawMsg.includes('PERMISSION_DENIED') || rawMsg.includes('API_KEY_INVALID') || status === 403) {
    userMessage =
      'API key authentication failed. Please verify your GEMINI_API_KEY in Settings > Secrets.';
  } else if (isQuotaError(error)) {
    userMessage = isFreeTierZeroLimitError(error)
      ? 'This feature uses a paid-tier Gemini model that is unavailable on the Free Tier (limit: 0). Select a billing-enabled API key in Settings > Secrets to run it.'
      : 'Quota limit reached for this Gemini model or grounding tool. Please wait a moment and retry, or select a billing-enabled API key in Settings > Secrets.';
  } else if (rawMsg.includes('NOT_FOUND') || status === 404) {
    userMessage = `Requested model or endpoint was not found (${rawMsg}).`;
  }

  return res.status(status >= 400 && status < 600 ? status : 500).json({
    error: userMessage,
    code: isQuotaError(error) ? 429 : status,
  });
}

function safeParseJsonObject<T extends Record<string, unknown>>(
  raw: string | undefined | null,
  fallback: T
): T {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    const parsed = JSON.parse(candidate);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as T;
    }
  } catch {
    const braceMatch = candidate.match(/(\{[\s\S]*\})/);
    if (braceMatch) {
      try {
        const parsed = JSON.parse(braceMatch[1]);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed as T;
        }
      } catch {
        return fallback;
      }
    }
  }
  return fallback;
}

function tryParseHttpUrl(raw: string | undefined | null): URL | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u : null;
  } catch {
    return null;
  }
}

function getOutputLanguage(raw: unknown): 'bn' | 'en' {
  return raw === 'en' ? 'en' : 'bn';
}

function getLanguagePromptRule(language: 'bn' | 'en', fieldsDesc: string): string {
  if (language === 'en') {
    return `Output Language: Write ${fieldsDesc} in clear, persuasive English.`;
  }
  return `Output Language: Write ${fieldsDesc} in natural, persuasive Bangladeshi Bengali (বাংলা) tailored for local customers—keeping product model names, brand names, URLs, and schema enum keys accurate.`;
}

function isModelUnavailableOrQuotaError(error: unknown): boolean {
  if (isQuotaError(error)) return true;
  const errObj = error as { status?: number; statusCode?: number; message?: string };
  const status = errObj.statusCode || errObj.status;
  const msg = String(errObj.message || '');
  return (
    status === 400 ||
    status === 403 ||
    status === 404 ||
    msg.includes('NOT_FOUND') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('billing')
  );
}

// In-memory campaign feed store (seeded with realistic non-empty history for the Feed Status Monitor)
interface ServerPostRecord {
  id: string;
  format: string;
  brandName: string;
  contentSummary: string;
  fullContent: string;
  status: 'Scheduled' | 'Published' | 'Failed' | 'Draft';
  scheduledFor: string;
  createdAt: string;
  channel: 'Facebook Page' | 'Meta Ads Manager' | 'Facebook Reels' | 'Facebook Stories';
  optimalWindowUsed: boolean;
  hitlApprovedBy?: string;
  mediaCount: number;
  externalRef?: string;
  errorMessage?: string;
}

const now = Date.now();
const postFeedStore: ServerPostRecord[] = [
  {
    id: 'post_101',
    format: 'photo',
    brandName: 'techTitans',
    contentSummary:
      'HP EliteBook 845 G8 (AMD Ryzen 7, 16GB RAM, 512GB SSD) handed over to a happy customer at Samabay Computer Market, Rangpur.',
    fullContent:
      'HP EliteBook 845 G8 (AMD Ryzen 7, 16GB RAM, 512GB SSD) — Dubai-imported business laptop handed over to our valued customer at Samabay Computer Market, Shop 20 & 22, Rangpur. #techTitans #LaptopShop #BrandNewLaptop #Rangpur',
    status: 'Published',
    scheduledFor: new Date(now - 3600 * 1000 * 18).toISOString(),
    createdAt: new Date(now - 3600 * 1000 * 22).toISOString(),
    channel: 'Facebook Page',
    optimalWindowUsed: true,
    hitlApprovedBy: 'Campaign Lead',
    mediaCount: 3,
    externalRef: 'fb_graph_61568751534964',
  },
  {
    id: 'post_102',
    format: 'reels',
    brandName: 'techTitans',
    contentSummary:
      '15-second showroom reel: Dubai-imported HP EliteBook 840 G7 & 845 G8 speed check before customer handover.',
    fullContent:
      '15-second showroom reel: Dubai-imported HP EliteBook 840 G7 & 845 G8 speed check before customer handover at Station Road, Rangpur. #techTitans #ForeignUsedLaptop #ITAccessories',
    status: 'Scheduled',
    scheduledFor: new Date(now + 3600 * 1000 * 5).toISOString(),
    createdAt: new Date(now - 3600 * 1000 * 2).toISOString(),
    channel: 'Facebook Reels',
    optimalWindowUsed: true,
    hitlApprovedBy: 'Campaign Lead',
    mediaCount: 1,
  },
  {
    id: 'post_103',
    format: 'carousel',
    brandName: 'techTitans',
    contentSummary:
      'Complete IT Solution under one roof: Brand-new & reconditioned laptops, CCTV cameras, gadgets & networking gear.',
    fullContent:
      'Complete IT Solution under one roof: Brand-new & reconditioned laptops, CCTV cameras, gadgets & networking gear. Call/WhatsApp +880 1717-340640. #techTitans #CCTV #Networking #Rangpur',
    status: 'Scheduled',
    scheduledFor: new Date(now + 3600 * 1000 * 26).toISOString(),
    createdAt: new Date(now - 3600 * 1000 * 4).toISOString(),
    channel: 'Meta Ads Manager',
    optimalWindowUsed: true,
    hitlApprovedBy: 'Store Director',
    mediaCount: 4,
  },
  {
    id: 'post_104',
    format: 'poll',
    brandName: 'techTitans',
    contentSummary:
      'Community poll: Which Dubai-imported business laptop series should we restock first next week?',
    fullContent:
      'Community poll: Which Dubai-imported business laptop series should we restock first next week? Vote below! #techTitans #Laptop #Rangpur',
    status: 'Failed',
    scheduledFor: new Date(now - 3600 * 1000 * 4).toISOString(),
    createdAt: new Date(now - 3600 * 1000 * 8).toISOString(),
    channel: 'Facebook Page',
    optimalWindowUsed: false,
    mediaCount: 0,
    errorMessage: 'Meta Graph API token not configured in Connectors & APIs.',
  },
];

// 1. Multi-Format Post Generator (Supports Gemini 4 Hydrogen & Gemini 4 Carbon High Thinking)
app.post('/api/ai/generate-formats', async (req: Request, res: Response) => {
  try {
    const ai = getAiClient();
    const {
      brandProfile,
      pitch,
      script,
      formats,
      mediaDescriptions,
      useHighThinking,
      systemPrompt,
      skills,
      language,
    } = req.body;
    const outputLang = getOutputLanguage(language);

    if (!pitch || typeof pitch !== 'string') {
      return res.status(400).json({ error: 'Product pitch is required.' });
    }

    const requestedFormats: string[] =
      Array.isArray(formats) && formats.length > 0
        ? formats
        : ['text', 'photo', 'video', 'reels', 'live', 'stories', 'link', 'carousel', 'poll'];

    const systemInstruction = [
      `You are an expert Facebook Performance Marketer & Creative Strategist for "${brandProfile?.brandName || 'Brand'}".`,
      `Brand Voice: ${brandProfile?.brandVoice || 'Warm, authoritative, editorial'}.`,
      `Target Audience: ${brandProfile?.targetAudience || 'Modern digital consumers'}.`,
      systemPrompt ? `Custom Agent Instruction: ${systemPrompt}` : '',
      skills?.safetyGuardrails
        ? 'Strictly comply with Meta Advertising Standards (no exaggerated medical claims, no before/after body shaming, no spammy clickbait).'
        : '',
      skills?.hashtagGenerator
        ? 'Include 3-5 targeted hashtags for each format.'
        : 'Keep hashtags minimal (0-2 max).',
      getLanguagePromptRule(
        outputLang,
        `all post content, hooks, linkTitle, linkDescription, linkCta, pollQuestion, pollOptions, liveTitle, liveTalkingPoints, livePinnedComment, storyHeadline, storySticker, and carouselHeadlines (strictly keep the "format" field as one of: ${requestedFormats.join(', ')})`
      ),
    ]
      .filter(Boolean)
      .join('\n');

    const prompt = `
Product Pitch: ${pitch}
Product Video/Audio Script: ${script || 'None provided — infer engaging spoken hook from pitch.'}
Attached Product Media Context: ${mediaDescriptions?.length ? mediaDescriptions.join('; ') : 'General brand product showcase'}
Brand Website: ${brandProfile?.websiteUrl || 'https://example.com'}

Generate native, high-converting Facebook posts for EACH of these formats: ${requestedFormats.join(', ')}.
Tailor the copy length, pacing, and metadata to each Facebook format:
- text: punchy status or story (<125 chars if suited for colored background card, or structured storytelling).
- photo: visual caption inviting saves/comments.
- video: feed video caption + opening hook.
- reels: energetic 9:16 short-form caption + 3-second visual/audio hook.
- live: Live broadcast announcement + liveTitle + 3 liveTalkingPoints + livePinnedComment.
- stories: concise storyHeadline + storySticker text + swipe CTA.
- link: conversion copy + linkTitle + linkDescription + linkCta.
- carousel: narrative intro + 3 carouselHeadlines for swipe cards.
- poll: conversational prompt + pollQuestion + 3 concise pollOptions.
`;

    let modelUsed = useHighThinking ? 'gemini-4-carbon' : 'gemini-4-hydrogen';
    const baseConfig: Record<string, unknown> = {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                format: { type: Type.STRING },
                content: { type: Type.STRING },
                hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
                hook: { type: Type.STRING },
                linkTitle: { type: Type.STRING },
                linkDescription: { type: Type.STRING },
                linkCta: { type: Type.STRING },
                pollQuestion: { type: Type.STRING },
                pollOptions: { type: Type.ARRAY, items: { type: Type.STRING } },
                liveTitle: { type: Type.STRING },
                liveTalkingPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                livePinnedComment: { type: Type.STRING },
                storyHeadline: { type: Type.STRING },
                storySticker: { type: Type.STRING },
                carouselHeadlines: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['format', 'content', 'hashtags', 'hook'],
            },
          },
        },
        required: ['items'],
      },
    };

    const primaryConfig: Record<string, unknown> = useHighThinking
      ? { ...baseConfig, thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH } }
      : baseConfig;

    let response;
    try {
      response = await withRetry(() =>
        ai.models.generateContent({
          model: modelUsed,
          contents: prompt,
          config: primaryConfig,
        })
      );
    } catch (primaryErr) {
      if (useHighThinking && isModelUnavailableOrQuotaError(primaryErr)) {
        modelUsed = 'gemini-4-hydrogen';
        try {
          response = await withRetry(() =>
            ai.models.generateContent({
              model: modelUsed,
              contents: prompt,
              config: baseConfig,
            })
          );
        } catch (hydrogenErr) {
          if (!isQuotaError(hydrogenErr)) throw hydrogenErr;
          modelUsed = 'gemini-3.1-flash-lite';
          response = await withRetry(() =>
            ai.models.generateContent({
              model: modelUsed,
              contents: prompt,
              config: baseConfig,
            })
          );
        }
      } else if (isQuotaError(primaryErr)) {
        modelUsed = 'gemini-3.1-flash-lite';
        response = await withRetry(() =>
          ai.models.generateContent({
            model: modelUsed,
            contents: prompt,
            config: baseConfig,
          })
        );
      } else {
        throw primaryErr;
      }
    }

    const parsed = safeParseJsonObject<{ items?: unknown[] }>(response.text, { items: [] });
    return res.json({ items: Array.isArray(parsed.items) ? parsed.items : [], modelUsed });
  } catch (error) {
    return handleAiError(res, error, 'generate-formats');
  }
});

// 2. Content Optimizer Agent (Supports High Thinking via gemini-4-carbon)
app.post('/api/ai/optimize', async (req: Request, res: Response) => {
  try {
    const ai = getAiClient();
    const { draftText, format, brandProfile, systemPrompt, useHighThinking, language } = req.body;
    const outputLang = getOutputLanguage(language);

    if (!draftText || typeof draftText !== 'string') {
      return res.status(400).json({ error: 'Draft text is required to optimize.' });
    }

    let modelUsed = useHighThinking ? 'gemini-4-carbon' : 'gemini-4-hydrogen';
    const baseConfig: Record<string, unknown> = {
      systemInstruction: `You are a Facebook Content Optimizer Agent for "${brandProfile?.brandName || 'Brand'}". ${systemPrompt || ''} Brand Voice: ${brandProfile?.brandVoice || 'Authentic and clear'}. ${getLanguagePromptRule(
        outputLang,
        'all headlines, optimized post content, and rationales (strictly keep the "style" field as "Maximize Shareability", "Professional", or "Storytelling")'
      )}`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          variants: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                style: { type: Type.STRING, description: 'Maximize Shareability, Professional, or Storytelling' },
                headline: { type: Type.STRING },
                content: { type: Type.STRING },
                rationale: { type: Type.STRING },
              },
              required: ['style', 'headline', 'content', 'rationale'],
            },
          },
        },
        required: ['variants'],
      },
    };

    const primaryConfig: Record<string, unknown> = useHighThinking
      ? { ...baseConfig, thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH } }
      : baseConfig;

    const optimizePrompt = `Optimize this Facebook "${format || 'text'}" post draft into exactly 3 distinct variations:
1. "Maximize Shareability" (high engagement, relatable hook, saves/shares)
2. "Professional" (credible, clear value proposition, executive polish)
3. "Storytelling" (narrative arc, sensory detail, emotional resonance)

Active Draft:
"""
${draftText}
"""`;

    let response;
    try {
      response = await withRetry(() =>
        ai.models.generateContent({
          model: modelUsed,
          contents: optimizePrompt,
          config: primaryConfig,
        })
      );
    } catch (primaryErr) {
      if (useHighThinking && isModelUnavailableOrQuotaError(primaryErr)) {
        modelUsed = 'gemini-4-hydrogen';
        try {
          response = await withRetry(() =>
            ai.models.generateContent({
              model: modelUsed,
              contents: optimizePrompt,
              config: baseConfig,
            })
          );
        } catch (hydrogenErr) {
          if (!isQuotaError(hydrogenErr)) throw hydrogenErr;
          modelUsed = 'gemini-3.1-flash-lite';
          response = await withRetry(() =>
            ai.models.generateContent({
              model: modelUsed,
              contents: optimizePrompt,
              config: baseConfig,
            })
          );
        }
      } else if (isQuotaError(primaryErr)) {
        modelUsed = 'gemini-3.1-flash-lite';
        response = await withRetry(() =>
          ai.models.generateContent({
            model: modelUsed,
            contents: optimizePrompt,
            config: baseConfig,
          })
        );
      } else {
        throw primaryErr;
      }
    }

    const parsed = safeParseJsonObject<{ variants?: unknown[] }>(response.text, { variants: [] });
    return res.json({ variants: Array.isArray(parsed.variants) ? parsed.variants : [], modelUsed });
  } catch (error) {
    return handleAiError(res, error, 'optimize');
  }
});

// 3. Compliance Evaluator Agent
app.post('/api/ai/compliance', async (req: Request, res: Response) => {
  try {
    const ai = getAiClient();
    const { draftText, format, brandProfile, safetyGuardrails, language } = req.body;
    const outputLang = getOutputLanguage(language);

    if (!draftText || typeof draftText !== 'string') {
      return res.status(400).json({ error: 'Draft content is required for compliance scan.' });
    }

    const compliancePrompt = `Evaluate the following Facebook "${format || 'text'}" post for Meta Community Standards, Facebook Ad Policy compliance, and brand sentiment.
Brand: ${brandProfile?.brandName || 'Brand'} (${brandProfile?.industry || 'Retail'})
Strict Safety Guardrails: ${safetyGuardrails ? 'Enabled' : 'Standard'}

Post Content:
"""
${draftText}
"""`;
    const complianceConfig = {
      systemInstruction: `You are a Meta Ads & Community Standards Compliance Evaluator. Flag personal attribute assertions, unrealistic guarantees, medical claims, clickbait engagement bait, or hostile tone. ${getLanguagePromptRule(
        outputLang,
        'summary, reason, suggestion, and recommendations (strictly keep "status" as PASS, WARN, or FLAG, and "sentiment" as Positive, Neutral, Urgent, or Risky)'
      )}`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          status: { type: Type.STRING, description: 'PASS, WARN, or FLAG' },
          sentiment: { type: Type.STRING, description: 'Positive, Neutral, Urgent, or Risky' },
          summary: { type: Type.STRING },
          flaggedTerms: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                phrase: { type: Type.STRING },
                reason: { type: Type.STRING },
                suggestion: { type: Type.STRING },
              },
              required: ['phrase', 'reason', 'suggestion'],
            },
          },
          recommendations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['status', 'sentiment', 'summary', 'flaggedTerms', 'recommendations'],
      },
    };

    let response;
    try {
      response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: compliancePrompt,
          config: complianceConfig,
        })
      );
    } catch (err) {
      if (!isQuotaError(err)) throw err;
      response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: compliancePrompt,
          config: complianceConfig,
        })
      );
    }

    const parsed = safeParseJsonObject(response.text, {
      status: 'WARN',
      sentiment: 'Neutral',
      summary: 'Compliance evaluation returned an incomplete payload. Review manually before publishing.',
      flaggedTerms: [],
      recommendations: [],
    });
    return res.json({
      ...parsed,
      checkedAt: new Date().toISOString(),
    });
  } catch (error) {
    return handleAiError(res, error, 'compliance');
  }
});

// 4. Keyword Engine (with optional Google Search Grounding via gemini-4-hydrogen)
app.post('/api/ai/keywords', async (req: Request, res: Response) => {
  try {
    const ai = getAiClient();
    const { draftText, brandProfile, useSearchGrounding, language } = req.body;
    const outputLang = getOutputLanguage(language);

    if (!draftText || typeof draftText !== 'string') {
      return res.status(400).json({ error: 'Draft text is required for keyword extraction.' });
    }

    if (useSearchGrounding) {
      try {
        const response = await withRetry(() =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: `Analyze this Facebook post draft and research current trending topics, hashtags, and cultural angles for "${brandProfile?.industry || 'Consumer Brand'}".
${getLanguagePromptRule(outputLang, 'topics and trendingAngles (plus practical #hashtags suited for Facebook reach)')}
Draft: "${draftText}"

Return ONLY valid JSON matching:
{
  "hashtags": ["#Tag1", "#Tag2"],
  "topics": ["Topic 1", "Topic 2"],
  "trendingAngles": ["Angle 1", "Angle 2"]
}`,
            config: {
              tools: [{ googleSearch: {} }],
            },
          })
        );

        const raw = (response.text ?? '').trim();
        const jsonMatch = raw.match(/```json\s*([\s\S]*?)\s*```/) || raw.match(/(\{[\s\S]*\})/);
        let parsed = { hashtags: [] as string[], topics: [] as string[], trendingAngles: [] as string[] };
        if (jsonMatch) {
          try {
            parsed = JSON.parse(jsonMatch[1]);
          } catch {
            const tags = raw.match(/#[A-Za-z0-9_]+/g) || [];
            parsed.hashtags = Array.from(new Set(tags)).slice(0, 8);
            parsed.topics = [brandProfile?.industry || 'Brand Marketing'];
            parsed.trendingAngles = [raw.slice(0, 160)];
          }
        }

        const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
        const sources = chunks
          .filter((c) => c.web?.uri)
          .map((c) => ({
            title: c.web?.title || c.web?.uri || 'Web Source',
            uri: c.web?.uri || '',
          }));

        return res.json({
          hashtags: parsed.hashtags || [],
          topics: parsed.topics || [],
          trendingAngles: parsed.trendingAngles || [],
          sources,
        });
      } catch (searchErr) {
        if (!isQuotaError(searchErr)) {
          throw searchErr;
        }
      }
    }

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `Extract key topics and recommend 6 high-performing Facebook hashtags and 3 trending content angles for this draft. ${getLanguagePromptRule(
          outputLang,
          'topics and trendingAngles'
        )}\n"${draftText}"`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
              topics: { type: Type.ARRAY, items: { type: Type.STRING } },
              trendingAngles: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['hashtags', 'topics', 'trendingAngles'],
          },
        },
      })
    );

    const parsed = safeParseJsonObject<{
      hashtags?: string[];
      topics?: string[];
      trendingAngles?: string[];
    }>(response.text, {});
    return res.json({
      hashtags: parsed.hashtags || [],
      topics: parsed.topics || [],
      trendingAngles: parsed.trendingAngles || [],
      sources: [],
    });
  } catch (error) {
    return handleAiError(res, error, 'keywords');
  }
});

// 5. Check-In Place Finder (Google Maps Grounding via gemini-4-hydrogen)
app.post('/api/ai/places', async (req: Request, res: Response) => {
  try {
    const ai = getAiClient();
    const { query, latitude, longitude } = req.body;

    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: 'Location search query is required.' });
    }

    const config: Record<string, unknown> = {
      tools: [{ googleMaps: {} }],
    };

    if (typeof latitude === 'number' && typeof longitude === 'number') {
      config.toolConfig = {
        retrievalConfig: {
          latLng: { latitude, longitude },
        },
      };
    }

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Find real physical locations, retail stores, studios, or venues matching: "${query}". List the top 4 venues with their neighborhood or city.`,
        config,
      })
    );

    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const places = chunks
      .filter((c) => c.maps?.uri || c.maps?.title)
      .map((c) => {
        const firstSnippet = c.maps?.placeAnswerSources?.reviewSnippets?.[0] as
          | { title?: string; text?: string; content?: string }
          | undefined;
        return {
          name: c.maps?.title || query,
          uri: c.maps?.uri,
          snippet: firstSnippet?.text || firstSnippet?.content || firstSnippet?.title,
        };
      });

    return res.json({
      summary: response.text || '',
      places,
    });
  } catch (error) {
    return handleAiError(res, error, 'places');
  }
});

// 6. Multimodal Image & Video Analyzer (gemini-4-hydrogen with gemini-3.1-flash-lite fallback)
app.post('/api/ai/analyze-media', async (req: Request, res: Response) => {
  try {
    const ai = getAiClient();
    const { mediaBase64, mimeType, mediaKind, prompt, language } = req.body;
    const outputLang = getOutputLanguage(language);

    if (!mediaBase64 || typeof mediaBase64 !== 'string' || !mimeType || typeof mimeType !== 'string') {
      return res.status(400).json({ error: 'Media payload and mimeType are required.' });
    }

    const cleanBase64 = (mediaBase64.includes(',') ? mediaBase64.split(',')[1] : mediaBase64).trim();
    if (!cleanBase64) {
      return res.status(400).json({ error: 'Media payload is empty.' });
    }

    const byteLength = Buffer.from(cleanBase64, 'base64').length;
    if (byteLength > 20 * 1024 * 1024) {
      return res.status(400).json({
        error: 'Media file exceeds the 20 MB inline analysis limit. Please upload a smaller image or shorter video clip.',
      });
    }

    const analysisContents = {
      parts: [
        {
          inlineData: {
            mimeType,
            data: cleanBase64,
          },
        },
        {
          text: `${
            prompt ||
            `Analyze this product ${mediaKind === 'video' ? 'video' : 'image'} for a Facebook marketing campaign. Extract visual hooks, product highlights, a crisp product pitch, a 15-second Reels/Video spoken script, and recommend the best Facebook post format (photo, video, reels, carousel, or stories).`
          }\n${getLanguagePromptRule(
            outputLang,
            'summary, visualHooks, keyHighlights, suggestedPitch, and suggestedScript (strictly keep "recommendedFormat" as one of: photo, video, reels, carousel, or stories)'
          )}`,
        },
      ],
    };

    const analysisConfig = {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          visualHooks: { type: Type.ARRAY, items: { type: Type.STRING } },
          keyHighlights: { type: Type.ARRAY, items: { type: Type.STRING } },
          suggestedPitch: { type: Type.STRING },
          suggestedScript: { type: Type.STRING },
          recommendedFormat: { type: Type.STRING },
        },
        required: [
          'summary',
          'visualHooks',
          'keyHighlights',
          'suggestedPitch',
          'suggestedScript',
          'recommendedFormat',
        ],
      },
    };

    let modelUsed = 'gemini-4-hydrogen';
    let response;
    try {
      response = await withRetry(() =>
        ai.models.generateContent({
          model: modelUsed,
          contents: analysisContents,
          config: analysisConfig,
        })
      );
    } catch (primaryErr) {
      if (!isModelUnavailableOrQuotaError(primaryErr)) throw primaryErr;
      modelUsed = 'gemini-3.1-flash-lite';
      response = await withRetry(() =>
        ai.models.generateContent({
          model: modelUsed,
          contents: analysisContents,
          config: analysisConfig,
        })
      );
    }

    const parsed = safeParseJsonObject(response.text, {
      summary: 'Media analysis completed.',
      visualHooks: [],
      keyHighlights: [],
      suggestedPitch: '',
      suggestedScript: '',
      recommendedFormat: mediaKind === 'video' ? 'reels' : 'photo',
    });
    return res.json({ ...parsed, modelUsed });
  } catch (error) {
    return handleAiError(res, error, 'analyze-media');
  }
});

// 7. High-Quality Image Generation (gemini-nano-banana-2.1 with 1K, 2K, 4K)
app.post('/api/ai/image-hq', async (req: Request, res: Response) => {
  try {
    const ai = getAiClient();
    const { prompt, aspectRatio, imageSize } = req.body;

    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ error: 'Image prompt is required.' });
    }

    const allowedSizes = ['1K', '2K', '4K'];
    const selectedSize = allowedSizes.includes(imageSize) ? imageSize : '1K';
    const allowedRatios = ['1:1', '3:4', '4:3', '9:16', '16:9'];
    const selectedRatio = allowedRatios.includes(aspectRatio) ? aspectRatio : '1:1';

    const response = await ai.models.generateContent({
      model: 'gemini-nano-banana-2.1',
      contents: {
        parts: [{ text: prompt }],
      },
      config: {
        imageConfig: {
          aspectRatio: selectedRatio,
          imageSize: selectedSize,
        },
      },
    });

    let imageUrl = '';
    let caption = '';
    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if (part.inlineData?.data) {
        const mime = part.inlineData.mimeType ?? 'image/png';
        imageUrl = `data:${mime};base64,${part.inlineData.data}`;
      } else if (part.text) {
        caption += part.text;
      }
    }

    if (!imageUrl) {
      return res.status(502).json({ error: 'Model did not return an image asset.' });
    }

    return res.json({ imageUrl, caption, imageSize: selectedSize, aspectRatio: selectedRatio });
  } catch (error) {
    return handleAiError(res, error, 'image-hq');
  }
});

// 8. Create & Edit Images (gemini-nano-banana-2.1)
app.post('/api/ai/image-edit', async (req: Request, res: Response) => {
  try {
    const ai = getAiClient();
    const { prompt, base64Image, mimeType, aspectRatio } = req.body;

    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ error: 'Prompt is required.' });
    }

    const parts: Array<{ text?: string; inlineData?: { data: string; mimeType: string } }> = [];
    if (base64Image) {
      const cleanBase64 = base64Image.includes(',') ? base64Image.split(',')[1] : base64Image;
      parts.push({
        inlineData: {
          data: cleanBase64,
          mimeType: mimeType || 'image/png',
        },
      });
    }
    parts.push({ text: prompt });

    const allowedRatios = ['1:1', '3:4', '4:3', '9:16', '16:9'];
    const selectedRatio = allowedRatios.includes(aspectRatio) ? aspectRatio : '1:1';

    const response = await ai.models.generateContent({
      model: 'gemini-nano-banana-2.1',
      contents: { parts },
      config: {
        imageConfig: {
          aspectRatio: selectedRatio,
        },
      },
    });

    let imageUrl = '';
    let caption = '';
    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if (part.inlineData?.data) {
        const mime = part.inlineData.mimeType ?? 'image/png';
        imageUrl = `data:${mime};base64,${part.inlineData.data}`;
      } else if (part.text) {
        caption += part.text;
      }
    }

    if (!imageUrl) {
      return res.status(502).json({ error: 'Image model did not return an image.' });
    }

    return res.json({ imageUrl, caption });
  } catch (error) {
    return handleAiError(res, error, 'image-edit');
  }
});

// 9. Video Generation & Image-to-Video Animation (gemini-omni-1.2-flash via Interactions API)
app.post('/api/ai/video', async (req: Request, res: Response) => {
  try {
    const ai = getAiClient();
    const { prompt, aspectRatio, duration, imageBase64, imageMimeType } = req.body;

    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ error: 'Video prompt is required.' });
    }

    const safeRatio = aspectRatio === '9:16' ? '9:16' : '16:9';
    const safeDuration = duration === '10s' ? '10s' : '5s';

    let inputPayload:
      | string
      | Array<{ type: 'image'; mime_type: string; data: string } | { type: 'text'; text: string }>;

    if (imageBase64) {
      const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      inputPayload = [
        {
          type: 'image',
          mime_type: imageMimeType || 'image/png',
          data: cleanBase64,
        },
        {
          type: 'text',
          text: prompt,
        },
      ];
    } else {
      inputPayload = prompt;
    }

    const interaction = await ai.interactions.create(
      {
        model: 'gemini-omni-1.2-flash',
        input: inputPayload,
        background: false,
        store: false,
        stream: false,
        response_format: {
          type: 'video',
          aspect_ratio: safeRatio,
          duration: safeDuration,
        },
      },
      { timeout: 300000 }
    );

    const videoPart = interaction.output_video;
    if (videoPart?.data) {
      const mime = videoPart.mime_type || 'video/mp4';
      return res.json({
        videoUrl: `data:${mime};base64,${videoPart.data}`,
        aspectRatio: safeRatio,
        duration: safeDuration,
      });
    }
    if (videoPart?.uri) {
      return res.json({
        videoUrl: videoPart.uri,
        aspectRatio: safeRatio,
        duration: safeDuration,
      });
    }

    return res.status(502).json({ error: 'Video interaction completed without video output.' });
  } catch (error) {
    return handleAiError(res, error, 'video');
  }
});

// 10. Text-to-Speech (gemini-3.8-flash-lite-tts / gemini-3.8-flash-tts via v1beta)
app.post('/api/ai/tts', async (req: Request, res: Response) => {
  try {
    const ttsAi = getTtsAiClient();
    const {
      script,
      mode,
      voiceName,
      secondaryVoiceName,
      stylePrompt,
      speaker1Name,
      speaker2Name,
      secondaryScript,
    } = req.body;

    if (!script || typeof script !== 'string') {
      return res.status(400).json({ error: 'Script text is required for voiceover.' });
    }

    const allowedVoices = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];
    const v1 = allowedVoices.includes(voiceName) ? voiceName : 'Kore';
    const v2 = allowedVoices.includes(secondaryVoiceName) ? secondaryVoiceName : 'Puck';

    if (mode === 'dual') {
      const s1 = speaker1Name?.trim() || 'Host';
      const s2 = speaker2Name?.trim() || 'Guest';
      const line2 = secondaryScript?.trim() || 'Absolutely, that makes total sense for daily routines.';

      const response = await withRetry(() =>
        ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `${s1}: ${script}`,
                  speechMetadata: {
                    speaker: s1,
                    style: stylePrompt || 'Enthusiastic, warm social creator',
                  },
                },
                {
                  text: `${s2}: ${line2}`,
                  speechMetadata: {
                    speaker: s2,
                    style: 'Curious, natural co-host',
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              multiSpeakerVoiceConfig: {
                speakerVoiceConfigs: [
                  { speaker: s1, voiceConfig: { prebuiltVoiceConfig: { voiceName: v1 } } },
                  { speaker: s2, voiceConfig: { prebuiltVoiceConfig: { voiceName: v2 } } },
                ],
              },
            },
          },
        })
      );

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return res.status(502).json({ error: 'TTS model returned no audio data.' });
      }
      return res.json({ audioDataUrl: `data:audio/wav;base64,${base64Audio}` });
    }

    const singleContents = [
      {
        role: 'user' as const,
        parts: [
          {
            text: script,
            speechMetadata: {
              style: stylePrompt || 'Clear, warm, energetic social media creator',
            },
          },
        ],
      },
    ];
    const singleConfig = {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: v1 },
        },
      },
    };

    let response;
    try {
      response = await withRetry(() =>
        ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: singleContents,
          config: singleConfig,
        })
      );
    } catch (primaryErr) {
      if (!isModelUnavailableOrQuotaError(primaryErr)) throw primaryErr;
      response = await withRetry(() =>
        ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-tts',
          contents: singleContents,
          config: singleConfig,
        })
      );
    }

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      return res.status(502).json({ error: 'TTS model returned no audio data.' });
    }
    return res.json({ audioDataUrl: `data:audio/wav;base64,${base64Audio}` });
  } catch (error) {
    return handleAiError(res, error, 'tts');
  }
});

// 11. Music Generation (lyria-3-clip-preview / lyria-3-pro-preview)
app.post('/api/ai/music', async (req: Request, res: Response) => {
  try {
    const ai = getAiClient();
    const { prompt, modelMode, imageBase64, imageMimeType } = req.body;

    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ error: 'Music prompt is required.' });
    }

    const model = modelMode === 'pro' ? 'lyria-3-pro-preview' : 'lyria-3-clip-preview';
    const contents = imageBase64
      ? {
          parts: [
            { text: prompt },
            {
              inlineData: {
                data: imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64,
                mimeType: imageMimeType || 'image/jpeg',
              },
            },
          ],
        }
      : prompt;

    const responseStream = await ai.models.generateContentStream({
      model,
      contents,
    });

    const audioChunks: Buffer[] = [];
    let lyrics = '';
    let mimeType = 'audio/mpeg';

    for await (const chunk of responseStream) {
      const parts = chunk.candidates?.[0]?.content?.parts;
      if (!parts) continue;
      for (const part of parts) {
        if (part.inlineData?.data) {
          if (audioChunks.length === 0 && part.inlineData.mimeType) {
            mimeType = part.inlineData.mimeType;
          }
          audioChunks.push(Buffer.from(part.inlineData.data, 'base64'));
        }
        if (part.text) {
          lyrics += part.text;
        }
      }
    }

    if (audioChunks.length === 0) {
      return res.status(502).json({ error: 'Lyria returned no audio stream.' });
    }

    const audioBase64 = Buffer.concat(audioChunks).toString('base64');
    return res.json({
      audioDataUrl: `data:${mimeType};base64,${audioBase64}`,
      lyrics: lyrics.trim(),
      modelUsed: model,
    });
  } catch (error) {
    return handleAiError(res, error, 'music');
  }
});

// 11b. Analyze Facebook Page URL to auto-fill Brand Profile
const ALLOWED_FACEBOOK_HOSTS = new Set([
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'mbasic.facebook.com',
  'web.facebook.com',
  'fb.com',
  'www.fb.com',
]);

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#xb7;/gi, '·')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    });
}

function unescapeFbJsonString(input: string): string {
  return decodeHtmlEntities(
    input
      .replace(/\\\//g, '/')
      .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
  );
}

function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const norm = ip.toLowerCase();
    if (norm === '::1' || norm === '::' || norm.startsWith('fc') || norm.startsWith('fd') || norm.startsWith('fe80')) {
      return true;
    }
    if (norm.startsWith('::ffff:')) {
      return isPrivateOrReservedIp(norm.slice(7));
    }
    return false;
  }
  return true;
}

async function isSafePublicHttpUrl(rawUrl: string): Promise<URL | null> {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.endsWith('.localhost')
    ) {
      return null;
    }
    if (net.isIP(host)) {
      return isPrivateOrReservedIp(host) ? null : parsed;
    }
    const records = await dns.lookup(host, { all: true });
    if (!records.length || records.some((r) => isPrivateOrReservedIp(r.address))) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function fetchAllowlistedFacebookUrl(
  initialUrl: string,
  userAgent: string
): Promise<{ finalUrl: string; resolvedUrl: string; html: string; loginWalled: boolean } | null> {
  let currentUrl = initialUrl;
  let lastNonLoginUrl = initialUrl;
  for (let hop = 0; hop < 5; hop++) {
    const parsed = new URL(currentUrl);
    if (
      (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
      !ALLOWED_FACEBOOK_HOSTS.has(parsed.hostname.toLowerCase())
    ) {
      return null;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(currentUrl, {
        method: 'GET',
        headers: {
          'User-Agent': userAgent,
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        redirect: 'manual',
        signal: controller.signal,
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) return null;
        const nextUrl = new URL(location, currentUrl);
        if (!ALLOWED_FACEBOOK_HOSTS.has(nextUrl.hostname.toLowerCase())) {
          return null;
        }
        if (nextUrl.pathname.startsWith('/login')) {
          return {
            finalUrl: nextUrl.toString(),
            resolvedUrl: lastNonLoginUrl,
            html: '',
            loginWalled: true,
          };
        }
        lastNonLoginUrl = nextUrl.toString();
        currentUrl = nextUrl.toString();
        continue;
      }

      const html = await res.text();
      const loginWalled =
        new URL(currentUrl).pathname.startsWith('/login') ||
        /<title[^>]*>\s*Log in to Facebook\s*<\/title>/i.test(html);
      return {
        finalUrl: currentUrl,
        resolvedUrl: loginWalled ? lastNonLoginUrl : currentUrl,
        html,
        loginWalled,
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }
  return null;
}

function isAllowedFacebookImageHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return (
    h === 'lookaside.fbsbx.com' ||
    h === 'graph.facebook.com' ||
    h.endsWith('.fbcdn.net') ||
    h.endsWith('.fbsbx.com')
  );
}

async function fetchFacebookAvatarAsDataUrl(imageUrl: string): Promise<string> {
  if (!imageUrl) return '';
  try {
    const parsed = new URL(imageUrl);
    if (parsed.protocol !== 'https:' || !isAllowedFacebookImageHost(parsed.hostname)) {
      return '';
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch(parsed.toString(), {
        headers: {
          'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
          Accept: 'image/*',
        },
        redirect: 'manual',
        signal: controller.signal,
      });
      if (!res.ok) return '';
      const contentType = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!contentType.startsWith('image/')) return '';
      const arrayBuf = await res.arrayBuffer();
      if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > 1_500_000) return '';
      return `data:${contentType};base64,${Buffer.from(arrayBuf).toString('base64')}`;
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return '';
  }
}

function extractMetaMap(html: string): Record<string, string> {
  const metas: Record<string, string> = {};
  for (const match of html.matchAll(
    /<meta[^>]+(?:property|name)=["']([^"']+)["'][^>]+content=["']([^"']*)["']/gi
  )) {
    metas[match[1].toLowerCase()] = decodeHtmlEntities(match[2]).trim();
  }
  for (const match of html.matchAll(
    /<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']([^"']+)["']/gi
  )) {
    const key = match[2].toLowerCase();
    if (!metas[key]) {
      metas[key] = decodeHtmlEntities(match[1]).trim();
    }
  }
  return metas;
}

function extractPageIdentifier(parsedUrl: URL): string {
  const idParam = parsedUrl.searchParams.get('id');
  if (idParam && /^[a-zA-Z0-9._-]+$/.test(idParam)) {
    return idParam;
  }
  const segments = parsedUrl.pathname.split('/').filter(Boolean);
  if (segments.length === 0) return '';
  if ((segments[0] === 'pages' || segments[0] === 'people') && segments[segments.length - 1]) {
    const last = segments[segments.length - 1];
    if (/^[a-zA-Z0-9._-]+$/.test(last)) return last;
  }
  if (
    segments[0] !== 'profile.php' &&
    segments[0] !== 'share' &&
    segments[0] !== 'watch' &&
    /^[a-zA-Z0-9._-]+$/.test(segments[0])
  ) {
    return segments[0];
  }
  return '';
}

function cleanFacebookOgDescription(ogDesc: string, pageName: string): { bio: string; stats: string } {
  if (!ogDesc) return { bio: '', stats: '' };
  let working = ogDesc.trim();
  if (pageName && working.toLowerCase().startsWith(pageName.toLowerCase())) {
    working = working.slice(pageName.length).replace(/^[.\s·-]+/, '').trim();
  }
  const statsParts: string[] = [];
  const statsRegex = /^((?:[\d.,KMB]+\s+(?:likes|followers|talking about this|were here)(?:\s*[·•]\s*)?)+)\.?/i;
  const statsMatch = working.match(statsRegex);
  if (statsMatch) {
    statsParts.push(statsMatch[1].trim());
    working = working.slice(statsMatch[0].length).replace(/^[.\s·-]+/, '').trim();
  }
  return { bio: working, stats: statsParts.join(' · ') };
}

function extractExternalWebsiteCandidate(html: string): string {
  const blockedDomains = new Set([
    'facebook.com',
    'fb.com',
    'fb.me',
    'messenger.com',
    'instagram.com',
    'meta.com',
    'whatsapp.com',
    'threads.net',
    'oculus.com',
    'apple.com',
    'play.google.com',
  ]);
  for (const m of html.matchAll(/l\.facebook\.com(?:\\\/|\/)l\.php\?u=([^"&\\\s]+)/g)) {
    try {
      const decoded = decodeURIComponent(unescapeFbJsonString(m[1]));
      const u = new URL(decoded);
      if (u.protocol !== 'https:' && u.protocol !== 'http:') continue;
      const host = u.hostname.toLowerCase().replace(/^www\./, '');
      if ([...blockedDomains].some((d) => host === d || host.endsWith(`.${d}`))) continue;
      // Prefer root/homepage links or clean non-shortener website URLs
      return u.toString();
    } catch {
      continue;
    }
  }
  return '';
}

app.post('/api/ai/analyze-facebook-page', async (req: Request, res: Response) => {
  try {
    const ai = getAiClient();
    const { pageUrl, metaAccessToken, language } = req.body;
    const outputLang = getOutputLanguage(language);

    if (!pageUrl || typeof pageUrl !== 'string') {
      return res.status(400).json({ error: 'Facebook Page URL is required.' });
    }

    let normalizedInput = pageUrl.trim();
    if (!/^https?:\/\//i.test(normalizedInput)) {
      normalizedInput = `https://${normalizedInput}`;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(normalizedInput);
    } catch {
      return res.status(400).json({ error: 'Please enter a valid URL (e.g. https://www.facebook.com/pagename).' });
    }

    if (
      (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') ||
      !ALLOWED_FACEBOOK_HOSTS.has(parsedUrl.hostname.toLowerCase())
    ) {
      return res.status(400).json({
        error: 'URL must be a valid public Facebook page URL (facebook.com or fb.com).',
      });
    }

    // Strip noisy Facebook tracking query parameters while keeping ?id= for profile.php
    const cleanUrl = new URL(parsedUrl.toString());
    if (cleanUrl.hostname.toLowerCase() === 'm.facebook.com' || cleanUrl.hostname.toLowerCase() === 'mbasic.facebook.com' || cleanUrl.hostname.toLowerCase() === 'web.facebook.com') {
      cleanUrl.hostname = 'www.facebook.com';
    }
    const preservedId = cleanUrl.searchParams.get('id');
    cleanUrl.search = preservedId ? `?id=${encodeURIComponent(preservedId)}` : '';
    const safeUrl = cleanUrl.toString();
    const pageIdentifier = extractPageIdentifier(cleanUrl);

    // 1. Optional Meta Graph API lookup if the marketer configured a Meta Access Token in Connectors
    let graphData: {
      name?: string;
      username?: string;
      about?: string;
      description?: string;
      category?: string;
      website?: string;
      followers_count?: number;
      fan_count?: number;
      is_verified?: boolean;
      link?: string;
      pictureUrl?: string;
    } | null = null;

    const cleanToken = typeof metaAccessToken === 'string' ? metaAccessToken.trim() : '';
    if (cleanToken && pageIdentifier && /^[a-zA-Z0-9._-]+$/.test(pageIdentifier)) {
      try {
        const gUrl = new URL(`https://graph.facebook.com/v20.0/${pageIdentifier}`);
        gUrl.searchParams.set(
          'fields',
          'name,username,about,description,category,website,fan_count,followers_count,is_verified,link,picture.type(large)'
        );
        gUrl.searchParams.set('access_token', cleanToken);
        const gRes = await fetch(gUrl.toString());
        if (gRes.ok) {
          const gJson = (await gRes.json()) as {
            name?: string;
            username?: string;
            about?: string;
            description?: string;
            category?: string;
            website?: string;
            fan_count?: number;
            followers_count?: number;
            is_verified?: boolean;
            link?: string;
            picture?: { data?: { url?: string } };
          };
          if (gJson.name) {
            graphData = {
              ...gJson,
              pictureUrl: gJson.picture?.data?.url,
            };
          }
        }
      } catch {
        // Continue to public metadata retrieval
      }
    }

    // 2. Direct public Facebook Page metadata retrieval (OpenGraph + embedded JSON + Page Plugin fallback)
    const directFetch = await fetchAllowlistedFacebookUrl(
      safeUrl,
      'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)'
    );

    let canonicalUrl = graphData?.link || directFetch?.resolvedUrl || safeUrl;
    let retrievedName = graphData?.name || '';
    let retrievedBio = graphData?.about || graphData?.description || '';
    let retrievedStats = '';
    let retrievedCategory = graphData?.category || '';
    let retrievedWebsite = graphData?.website || '';
    let retrievedVerified = Boolean(graphData?.is_verified);
    let retrievedAvatarSource = graphData?.pictureUrl || '';
    let retrievalMethod = graphData ? 'meta_graph_api' : '';

    if (directFetch && !directFetch.loginWalled && directFetch.html) {
      const metas = extractMetaMap(directFetch.html);
      const ogTitle = metas['og:title'] || '';
      const isGenericTitle =
        !ogTitle ||
        /^facebook$/i.test(ogTitle) ||
        /^log in/i.test(ogTitle);

      if (!isGenericTitle) {
        retrievalMethod = retrievalMethod || 'facebook_opengraph';
        if (!retrievedName) retrievedName = ogTitle;
        const ogUrlParsed = tryParseHttpUrl(metas['og:url']);
        if (ogUrlParsed && ALLOWED_FACEBOOK_HOSTS.has(ogUrlParsed.hostname.toLowerCase())) {
          canonicalUrl = ogUrlParsed.toString();
        } else {
          canonicalUrl = directFetch.finalUrl;
        }
        if (!retrievedBio && metas['og:description']) {
          const cleaned = cleanFacebookOgDescription(metas['og:description'], retrievedName);
          retrievedBio = cleaned.bio;
          retrievedStats = cleaned.stats;
        }
        if (!retrievedAvatarSource && metas['og:image']) {
          retrievedAvatarSource = metas['og:image'];
        }
        if (!retrievedCategory) {
          const catMatch = directFetch.html.match(/"category_name":"([^"]+)"/);
          if (catMatch) retrievedCategory = unescapeFbJsonString(catMatch[1]);
        }
        if (!retrievedVerified && /"is_verified"\s*:\s*true/.test(directFetch.html)) {
          retrievedVerified = true;
        }
        if (!retrievedWebsite) {
          retrievedWebsite = extractExternalWebsiteCandidate(directFetch.html);
        }
      }
    }

    // 2b. Facebook Page Plugin fallback (extracts structured PagePluginV2.react JSON props + visible fallback)
    let retrievedPhone = '';
    let retrievedRecentPosts: string[] = [];
    let retrievedHashtagsFromPosts: string[] = [];
    const preserveCleanVanityUrl = Boolean(pageIdentifier && !/^\d+$/.test(pageIdentifier));

    if (!retrievedName) {
      const pluginTargetUrl = canonicalUrl || safeUrl;
      const pluginUrl = `https://www.facebook.com/plugins/page.php?href=${encodeURIComponent(
        pluginTargetUrl
      )}&tabs=timeline&width=500&height=600`;
      const pluginFetch = await fetchAllowlistedFacebookUrl(
        pluginUrl,
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36'
      );
      if (pluginFetch?.html) {
        // Parse structured PagePluginV2.react props embedded in script JSON
        const marker = '"PagePluginV2.react"';
        const markerIdx = pluginFetch.html.indexOf(marker);
        let pluginProps: {
          pageName?: string;
          pageURL?: string;
          profilePicURL?: string;
          followerCountFormatted?: string;
          isVerified?: boolean;
          pageDescription?: string;
          pageCategory?: string;
          pagePhone?: string;
          pageWebsite?: string;
          timelinePosts?: Array<{ message?: string; linkTitle?: string }>;
        } | null = null;

        if (markerIdx !== -1) {
          const sub = pluginFetch.html.slice(markerIdx);
          const propsKeyIdx = sub.indexOf('"props":{');
          if (propsKeyIdx !== -1) {
            const start = sub.indexOf('{', propsKeyIdx);
            let depth = 0;
            let end = -1;
            let inStr = false;
            let esc = false;
            for (let i = start; i < sub.length; i++) {
              const ch = sub[i];
              if (esc) {
                esc = false;
                continue;
              }
              if (ch === '\\') {
                esc = true;
                continue;
              }
              if (ch === '"') {
                inStr = !inStr;
                continue;
              }
              if (!inStr) {
                if (ch === '{') depth++;
                else if (ch === '}') {
                  depth--;
                  if (depth === 0) {
                    end = i + 1;
                    break;
                  }
                }
              }
            }
            if (end !== -1) {
              try {
                pluginProps = JSON.parse(sub.slice(start, end));
              } catch {
                pluginProps = null;
              }
            }
          }
        }

        if (pluginProps?.pageName?.trim()) {
          retrievedName = pluginProps.pageName.trim();
          retrievalMethod = retrievalMethod || 'facebook_page_plugin';
          if (pluginProps.followerCountFormatted) {
            retrievedStats = `${pluginProps.followerCountFormatted} followers`;
          }
          if (!retrievedBio && pluginProps.pageDescription) {
            retrievedBio = pluginProps.pageDescription.trim();
          }
          if (!retrievedCategory && pluginProps.pageCategory) {
            retrievedCategory = pluginProps.pageCategory.trim();
          }
          if (!retrievedVerified && pluginProps.isVerified) {
            retrievedVerified = true;
          }
          if (!retrievedAvatarSource && pluginProps.profilePicURL) {
            retrievedAvatarSource = pluginProps.profilePicURL;
          }
          if (!retrievedWebsite && pluginProps.pageWebsite) {
            retrievedWebsite = pluginProps.pageWebsite;
          }
          if (pluginProps.pagePhone) {
            retrievedPhone = pluginProps.pagePhone.trim();
          }
          if (!preserveCleanVanityUrl && pluginProps.pageURL) {
            try {
              const pUrl = new URL(pluginProps.pageURL);
              if (ALLOWED_FACEBOOK_HOSTS.has(pUrl.hostname.toLowerCase())) {
                pUrl.searchParams.delete('ref');
                canonicalUrl = pUrl.toString();
              }
            } catch {
              // keep canonicalUrl
            }
          }
          if (Array.isArray(pluginProps.timelinePosts)) {
            retrievedRecentPosts = pluginProps.timelinePosts
              .map((p) => (typeof p?.message === 'string' ? p.message.trim() : ''))
              .filter(Boolean)
              .slice(0, 4);
            const tagSet = new Set<string>();
            for (const msg of retrievedRecentPosts) {
              for (const tag of msg.match(/#[A-Za-z0-9_]+/g) || []) {
                tagSet.add(tag);
              }
            }
            retrievedHashtagsFromPosts = Array.from(tagSet).slice(0, 8);
          }
        } else {
          const visibleText = decodeHtmlEntities(
            pluginFetch.html
              .replace(/<script[\s\S]*?<\/script>/gi, ' ')
              .replace(/<style[\s\S]*?<\/style>/gi, ' ')
              .replace(/<[^>]+>/g, ' ')
              .replace(/\s+/g, ' ')
              .trim()
          );
          const pluginMatch = visibleText.match(
            /^Facebook\s+(.+?)\s+(?:([\d.,KMB]+\s+(?:followers?|likes?))\s+)?(?:Follow Page|Like Page)/i
          );
          if (pluginMatch && pluginMatch[1] && !/^Facebook$/i.test(pluginMatch[1])) {
            retrievedName = pluginMatch[1].trim();
            retrievedStats = (pluginMatch[2] || '').trim();
            retrievalMethod = retrievalMethod || 'facebook_page_plugin';
          }
          if (!retrievedAvatarSource) {
            const scontentMatch = pluginFetch.html.match(/https:\/\/scontent[^"'\s\\]+/);
            if (scontentMatch) {
              retrievedAvatarSource = decodeHtmlEntities(scontentMatch[0]);
            }
          }
        }
      }
    }

    // 3. Fetch official website metadata (strictly SSRF-safe public IP check) if we found a website
    let websiteTitle = '';
    let websiteDescription = '';
    if (retrievedWebsite) {
      const firstCandidate = retrievedWebsite.split(/[\s,;]+/)[0];
      const normalizedSite = /^https?:\/\//i.test(firstCandidate)
        ? firstCandidate
        : `https://${firstCandidate}`;
      const safeSiteUrl = await isSafePublicHttpUrl(normalizedSite);
      if (safeSiteUrl) {
        retrievedWebsite = safeSiteUrl.toString();
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4000);
        try {
          const siteRes = await fetch(safeSiteUrl.toString(), {
            headers: {
              'User-Agent': 'Mozilla/5.0 (compatible; PulseCraftBot/1.0)',
              Accept: 'text/html',
            },
            redirect: 'manual',
            signal: controller.signal,
          });
          if (siteRes.ok) {
            const siteHtml = (await siteRes.text()).slice(0, 250_000);
            const siteMetas = extractMetaMap(siteHtml);
            const titleMatch = siteHtml.match(/<title[^>]*>([^<]*)<\/title>/i);
            websiteTitle = decodeHtmlEntities(titleMatch?.[1] || '').trim();
            websiteDescription = siteMetas['description'] || siteMetas['og:description'] || '';
          }
        } catch {
          // Non-fatal website enrichment
        } finally {
          clearTimeout(timeout);
        }
      } else {
        retrievedWebsite = '';
      }
    }

    // Fetch avatar as data URL if available
    const avatarDataUrl = retrievedAvatarSource
      ? await fetchFacebookAvatarAsDataUrl(retrievedAvatarSource)
      : '';

    const hasRetrievedMetadata = Boolean(retrievedName);
    const derivedCanonicalSlug = (() => {
      try {
        const u = new URL(canonicalUrl);
        return extractPageIdentifier(u);
      } catch {
        return pageIdentifier;
      }
    })();

    const derivedHandle =
      graphData?.username
        ? `@${graphData.username}`
        : derivedCanonicalSlug && !/^\d+$/.test(derivedCanonicalSlug)
          ? `@${derivedCanonicalSlug}`
          : retrievedName
            ? `@${retrievedName.toLowerCase().replace(/[^a-z0-9]/g, '')}`
            : '';

    // 4A. If direct Facebook retrieval succeeded, synthesize complete Brand Profile grounded in real retrieved facts
    if (hasRetrievedMetadata) {
      const groundedFacts = [
        `Canonical Facebook URL: ${canonicalUrl}`,
        `Retrieved Page Name: ${retrievedName}`,
        derivedHandle ? `Page Handle: ${derivedHandle}` : '',
        retrievedCategory ? `Retrieved Category/Industry: ${retrievedCategory}` : '',
        retrievedStats ? `Page Stats: ${retrievedStats}` : '',
        retrievedPhone ? `Contact Phone: ${retrievedPhone}` : '',
        retrievedBio ? `Retrieved Facebook Bio/About: ${retrievedBio}` : '',
        retrievedRecentPosts.length > 0
          ? `Recent Posts from Page:\n${retrievedRecentPosts.map((p, i) => `Post ${i + 1}: ${p.slice(0, 450)}`).join('\n\n')}`
          : '',
        retrievedHashtagsFromPosts.length > 0
          ? `Hashtags Used on Page: ${retrievedHashtagsFromPosts.join(', ')}`
          : '',
        retrievedWebsite ? `Retrieved Website URL: ${retrievedWebsite}` : '',
        websiteTitle ? `Official Website Title: ${websiteTitle}` : '',
        websiteDescription ? `Official Website Description: ${websiteDescription}` : '',
        `Verified on Facebook: ${retrievedVerified}`,
      ]
        .filter(Boolean)
        .join('\n');

      const synthesisPrompt = `You are structuring a Brand Profile from VERIFIED metadata retrieved from a real Facebook Page.
Strictly preserve the brand identity from the retrieved facts below — NEVER invent or substitute a different company.
${getLanguagePromptRule(
  outputLang,
  'industry, brandVoice, targetAudience, defaultProductPitch, and defaultVideoScript (keep exact official brandName, pageHandle, and websiteUrl accurate)'
)}

${groundedFacts}

Generate a clean, accurate BrandProfile JSON grounded strictly in the facts above:
- brandName: Exact official brand/page name ("${retrievedName}")
- pageHandle: Handle starting with @
- industry: Specific industry/category inferred from the bio, posts, and category ("${retrievedCategory}")
- websiteUrl: Official website URL ("${retrievedWebsite}" or empty string if unknown)
- brandVoice: Concise 4-8 word tone/voice description matching this brand
- targetAudience: Concise target audience persona for this brand (include city/region if evident from posts)
- defaultProductPitch: 1-2 sentence flagship product/value pitch tailored to this exact brand
- defaultVideoScript: Short 15-second spoken Reels/video script tailored to this exact brand
- defaultHashtags: Array of 3-5 relevant #Hashtags for this brand (reuse hashtags from their posts when available)
- verified: ${retrievedVerified}`;

      const schemaConfig = {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            brandName: { type: Type.STRING },
            pageHandle: { type: Type.STRING },
            industry: { type: Type.STRING },
            websiteUrl: { type: Type.STRING },
            brandVoice: { type: Type.STRING },
            targetAudience: { type: Type.STRING },
            defaultProductPitch: { type: Type.STRING },
            defaultVideoScript: { type: Type.STRING },
            defaultHashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
            verified: { type: Type.BOOLEAN },
          },
          required: [
            'brandName',
            'pageHandle',
            'industry',
            'brandVoice',
            'targetAudience',
            'defaultProductPitch',
            'defaultVideoScript',
            'defaultHashtags',
            'verified',
          ],
        },
      };

      let response;
      try {
        response = await withRetry(() =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: synthesisPrompt,
            config: schemaConfig,
          })
        );
      } catch (err) {
        if (!isQuotaError(err)) throw err;
        response = await withRetry(() =>
          ai.models.generateContent({
            model: 'gemini-3.1-flash-lite',
            contents: synthesisPrompt,
            config: schemaConfig,
          })
        );
      }

      const parsed = safeParseJsonObject<Record<string, unknown>>(response.text, {});

      const sanitizeHttpUrl = (val: unknown): string => {
        if (typeof val !== 'string' || !val.trim()) return '';
        try {
          const u = new URL(val.trim());
          return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '';
        } catch {
          return '';
        }
      };

      const finalWebsite =
        sanitizeHttpUrl(retrievedWebsite) || sanitizeHttpUrl(parsed.websiteUrl);
      const sources: Array<{ title: string; uri: string }> = [
        { title: `${retrievedName} — Facebook Page`, uri: canonicalUrl },
      ];
      if (finalWebsite) {
        sources.push({ title: websiteTitle || 'Official Website', uri: finalWebsite });
      }

      return res.json({
        profile: {
          facebookPageUrl: canonicalUrl,
          brandName: retrievedName,
          pageHandle:
            derivedHandle ||
            (typeof parsed.pageHandle === 'string' ? parsed.pageHandle : ''),
          avatarUrl: avatarDataUrl || undefined,
          industry:
            typeof parsed.industry === 'string' && parsed.industry.trim()
              ? parsed.industry.trim()
              : retrievedCategory,
          websiteUrl: finalWebsite,
          brandVoice:
            typeof parsed.brandVoice === 'string' ? parsed.brandVoice : '',
          targetAudience:
            typeof parsed.targetAudience === 'string' ? parsed.targetAudience : '',
          defaultProductPitch:
            typeof parsed.defaultProductPitch === 'string' && parsed.defaultProductPitch
              ? parsed.defaultProductPitch
              : retrievedBio,
          defaultVideoScript:
            typeof parsed.defaultVideoScript === 'string' ? parsed.defaultVideoScript : '',
          defaultHashtags:
            Array.isArray(parsed.defaultHashtags) && parsed.defaultHashtags.length > 0
              ? parsed.defaultHashtags.filter((t): t is string => typeof t === 'string')
              : retrievedHashtagsFromPosts,
          verified: retrievedVerified || Boolean(parsed.verified),
        },
        sources,
        retrievalMethod,
      });
    }

    // 4B. Direct Facebook fetch was blocked/login-walled: try Google Search Grounding (NO ungrounded fallback to prevent hallucination)
    let searchResponse;
    try {
      searchResponse = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Search the web for the real public Facebook Page "${safeUrl}" (slug/id: "${pageIdentifier || safeUrl}").
ONLY extract real facts you find in search results. ${getLanguagePromptRule(
            outputLang,
            'industry, brandVoice, targetAudience, defaultProductPitch, and defaultVideoScript'
          )} Return ONLY valid JSON:
{
  "brandName": "Official page or brand name",
  "pageHandle": "@handle",
  "industry": "Primary industry or category",
  "websiteUrl": "https://...",
  "brandVoice": "Concise 4-8 word brand voice description",
  "targetAudience": "Concise target audience description",
  "defaultProductPitch": "1-2 sentence flagship product or service pitch",
  "defaultVideoScript": "Short 15-second spoken Reels/video script for this brand",
  "defaultHashtags": ["#Tag1", "#Tag2", "#Tag3"],
  "verified": false
}`,
          config: {
            tools: [{ googleSearch: {} }],
          },
        })
      );
    } catch (searchErr) {
      if (isQuotaError(searchErr)) {
        return res.status(422).json({
          error:
            'Facebook restricted public preview for this Page URL, and Google Search grounding quota is currently exhausted. Try a public Page username URL (e.g. https://www.facebook.com/pagename), add a Meta Graph API token in Connectors & APIs, or fill in the Brand Profile fields manually.',
        });
      }
      throw searchErr;
    }

    const searchChunks = searchResponse.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const sanitizeHttpUrl = (val: unknown): string => {
      if (typeof val !== 'string' || !val.trim()) return '';
      try {
        const u = new URL(val.trim());
        return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '';
      } catch {
        return '';
      }
    };
    const searchSources = searchChunks
      .map((c) => ({
        title: c.web?.title || c.web?.uri || 'Source',
        uri: sanitizeHttpUrl(c.web?.uri),
      }))
      .filter((s) => s.uri !== '');

    if (searchSources.length === 0) {
      return res.status(422).json({
        error:
          'Could not retrieve verified public details for that Facebook Page URL (Facebook may require login for this page). Connect a Meta Graph API token in Connectors & APIs or enter the brand details manually below.',
      });
    }

    const profileData = safeParseJsonObject<Record<string, unknown>>(searchResponse.text, {});
    if (Object.keys(profileData).length === 0) {
      return res.status(502).json({
        error: 'Could not parse structured brand profile details from search results.',
      });
    }
    return res.json({
      profile: {
        facebookPageUrl: safeUrl,
        brandName: typeof profileData.brandName === 'string' ? profileData.brandName : '',
        pageHandle: typeof profileData.pageHandle === 'string' ? profileData.pageHandle : '',
        industry: typeof profileData.industry === 'string' ? profileData.industry : '',
        websiteUrl: sanitizeHttpUrl(profileData.websiteUrl),
        brandVoice: typeof profileData.brandVoice === 'string' ? profileData.brandVoice : '',
        targetAudience:
          typeof profileData.targetAudience === 'string' ? profileData.targetAudience : '',
        defaultProductPitch:
          typeof profileData.defaultProductPitch === 'string'
            ? profileData.defaultProductPitch
            : '',
        defaultVideoScript:
          typeof profileData.defaultVideoScript === 'string'
            ? profileData.defaultVideoScript
            : '',
        defaultHashtags: Array.isArray(profileData.defaultHashtags)
          ? profileData.defaultHashtags.filter((t): t is string => typeof t === 'string')
          : [],
        verified: Boolean(profileData.verified),
      },
      sources: searchSources,
      retrievalMethod: 'google_search_grounding',
    });
  } catch (error) {
    return handleAiError(res, error, 'analyze-facebook-page');
  }
});

// 11c. Multimodal AI Brand-Building Agent (PDF, DOC, DOCX, TXT, Images + Written Notes)
app.post('/api/ai/build-brand-kit', async (req: Request, res: Response) => {
  try {
    const ai = getAiClient();
    const {
      brandNameHint,
      facebookPageUrl,
      additionalDetails,
      documents,
      images,
      language,
    } = req.body as {
      brandNameHint?: string;
      facebookPageUrl?: string;
      additionalDetails?: string;
      language?: string;
      documents?: Array<{
        name?: string;
        mimeType?: string;
        base64Data?: string;
        textContent?: string;
      }>;
      images?: Array<{
        name?: string;
        mimeType?: string;
        role?: string;
        dataUrl?: string;
      }>;
    };
    const outputLang = getOutputLanguage(language);

    const docList = Array.isArray(documents) ? documents.slice(0, 6) : [];
    const imgList = Array.isArray(images) ? images.slice(0, 6) : [];
    const notes = typeof additionalDetails === 'string' ? additionalDetails.trim() : '';
    const hintName = typeof brandNameHint === 'string' ? brandNameHint.trim() : '';
    const fbUrl = typeof facebookPageUrl === 'string' ? facebookPageUrl.trim() : '';

    if (docList.length === 0 && imgList.length === 0 && !notes && !hintName) {
      return res.status(400).json({
        error:
          'Please upload at least one document or image, or write some brand details before generating.',
      });
    }

    type ContentPart =
      | { text: string }
      | { inlineData: { mimeType: string; data: string } };
    const parts: ContentPart[] = [];
    const processedSourceNames: string[] = [];
    const wordExtractor = new WordExtractor();

    // Parse uploaded documents (PDF inlineData, DOCX via mammoth, DOC via word-extractor, TXT/MD/CSV inline text)
    for (const doc of docList) {
      const fileName = (doc.name || 'document').slice(0, 120);
      const lowerName = fileName.toLowerCase();
      const rawMime = (doc.mimeType || '').toLowerCase();
      const rawB64 = doc.base64Data
        ? doc.base64Data.includes(',')
          ? doc.base64Data.split(',')[1]
          : doc.base64Data
        : '';

      if (doc.textContent && typeof doc.textContent === 'string') {
        const cleanText = doc.textContent.trim().slice(0, 40_000);
        if (cleanText) {
          parts.push({
            text: `--- Document "${fileName}" (Plain Text) ---\n${cleanText}`,
          });
          processedSourceNames.push(fileName);
        }
        continue;
      }

      if (!rawB64) continue;
      const buf = Buffer.from(rawB64, 'base64');
      if (buf.length > 10 * 1024 * 1024) {
        return res.status(400).json({
          error: `Document "${fileName}" exceeds the 10 MB limit.`,
        });
      }

      if (rawMime === 'application/pdf' || lowerName.endsWith('.pdf')) {
        parts.push({
          inlineData: {
            mimeType: 'application/pdf',
            data: rawB64,
          },
        });
        parts.push({
          text: `Attached PDF brand document above: "${fileName}". Extract brand overview, products, audience, voice, values, colors, and typography if present.`,
        });
        processedSourceNames.push(fileName);
      } else if (
        lowerName.endsWith('.docx') ||
        rawMime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ) {
        try {
          const result = await mammoth.extractRawText({ buffer: buf });
          const extracted = (result.value || '').trim().slice(0, 40_000);
          if (extracted) {
            parts.push({
              text: `--- Document "${fileName}" (DOCX) ---\n${extracted}`,
            });
            processedSourceNames.push(fileName);
          }
        } catch (err) {
          console.warn(`[DOCX parse failed for ${fileName}]`, err);
          return res.status(400).json({
            error: `Could not read DOCX file "${fileName}". Please verify it is not password-protected or corrupted.`,
          });
        }
      } else if (lowerName.endsWith('.doc') || rawMime === 'application/msword') {
        try {
          const extractedDoc = await wordExtractor.extract(buf);
          const extracted = (extractedDoc.getBody() || '').trim().slice(0, 40_000);
          if (extracted) {
            parts.push({
              text: `--- Document "${fileName}" (DOC) ---\n${extracted}`,
            });
            processedSourceNames.push(fileName);
          }
        } catch (err) {
          console.warn(`[DOC parse failed for ${fileName}]`, err);
          return res.status(400).json({
            error: `Could not extract text from legacy DOC file "${fileName}". Try saving as DOCX or PDF.`,
          });
        }
      } else {
        const decodedText = buf.toString('utf8').trim().slice(0, 40_000);
        if (decodedText) {
          parts.push({
            text: `--- Document "${fileName}" ---\n${decodedText}`,
          });
          processedSourceNames.push(fileName);
        }
      }
    }

    // Attach uploaded brand images (logos, product photos, visual references)
    for (const img of imgList) {
      if (!img.dataUrl) continue;
      const cleanB64 = img.dataUrl.includes(',') ? img.dataUrl.split(',')[1] : img.dataUrl;
      const headerMatch = img.dataUrl.match(/^data:([^;]+);base64,/);
      const mimeType = img.mimeType || headerMatch?.[1] || 'image/jpeg';
      if (!mimeType.startsWith('image/')) continue;
      const roleLabel =
        img.role === 'logo'
          ? 'Brand Logo'
          : img.role === 'product'
            ? 'Product Photo'
            : 'Visual Reference';

      parts.push({
        inlineData: {
          mimeType,
          data: cleanB64,
        },
      });
      parts.push({
        text: `Attached image above: "${img.name || 'image'}" (Role: ${roleLabel}). Inspect its visual style, dominant hex colors, typography vibe, and subject matter.`,
      });
      processedSourceNames.push(`${img.name || 'image'} (${roleLabel})`);
    }

    const instructionPrompt = `You are a Principal Brand Strategist & Creative Director AI Agent.
Analyze ALL provided uploaded documents, visual assets (logos, product photos, mood/visual references), and written brand notes to build a comprehensive, structured, ready-to-use Brand Kit for Facebook marketing and brand consistency.

${hintName ? `User Brand Name Hint: ${hintName}` : ''}
${fbUrl ? `Facebook Page URL: ${fbUrl}` : ''}
${notes ? `Additional Brand Details & Preferences Provided by User:\n"""\n${notes.slice(0, 20_000)}\n"""` : ''}

Instructions:
1. Extract concrete facts from the documents, images, and written notes — brand name, industry, products/services, location/contact details, mission, values, target audience segments, key messaging, tone of voice, and visual style.
2. Inspect any attached logos or visual references to propose a cohesive 4-5 colour palette with valid 6-digit hex codes (#RRGGBB), distinct roles (Primary, Accent, Surface, Semantic, Neutral), and clear descriptive names.
3. Choose the best matching displayFont from strictly one of: "Plus Jakarta Sans", "Outfit", "DM Sans"; and bodyFont from strictly one of: "DM Sans", "Plus Jakarta Sans".
4. Write a concise, high-converting defaultProductPitch (1-2 sentences) and a 15-second spoken Reels/video defaultVideoScript tailored to this exact brand.
5. Generate 3-5 relevant #Hashtags, 3-4 Brand Do's, 3-4 Brand Don'ts, and 2-3 punchy Story/Post stickers matching the brand's colors and offers.
6. Summarize which files/notes contributed to the synthesis in extractedSourcesSummary (1 concise sentence).
7. ${getLanguagePromptRule(
      outputLang,
      'industry, missionStatement, brandValues, targetAudience, audienceSegments, defaultProductPitch, defaultVideoScript, keyMessages, brandVoice, doRules, dontRules, visualStyleSummary, colour names, sticker title/headline/subline, and extractedSourcesSummary (strictly keep displayFont as "Plus Jakarta Sans" | "Outfit" | "DM Sans", bodyFont as "DM Sans" | "Plus Jakarta Sans", and colour role as "Primary" | "Accent" | "Surface" | "Neutral" | "Semantic")'
    )}`;

    parts.push({ text: instructionPrompt });

    const schemaConfig = {
      systemInstruction: `Synthesize strictly from the provided documents, images, and user notes. Do not fabricate unrelated companies or placeholder text. ${getLanguagePromptRule(
        outputLang,
        'all descriptive Brand Kit text fields'
      )}`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          brandOverview: {
            type: Type.OBJECT,
            properties: {
              brandName: { type: Type.STRING },
              pageHandle: { type: Type.STRING },
              industry: { type: Type.STRING },
              websiteUrl: { type: Type.STRING },
              missionStatement: { type: Type.STRING },
              brandValues: { type: Type.ARRAY, items: { type: Type.STRING } },
              storeAddress: { type: Type.STRING },
              contactPhone: { type: Type.STRING },
            },
            required: [
              'brandName',
              'pageHandle',
              'industry',
              'websiteUrl',
              'missionStatement',
              'brandValues',
              'storeAddress',
              'contactPhone',
            ],
          },
          audience: {
            type: Type.OBJECT,
            properties: {
              targetAudience: { type: Type.STRING },
              audienceSegments: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['targetAudience', 'audienceSegments'],
          },
          messaging: {
            type: Type.OBJECT,
            properties: {
              defaultProductPitch: { type: Type.STRING },
              defaultVideoScript: { type: Type.STRING },
              keyMessages: { type: Type.ARRAY, items: { type: Type.STRING } },
              defaultHashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'defaultProductPitch',
              'defaultVideoScript',
              'keyMessages',
              'defaultHashtags',
            ],
          },
          toneOfVoice: {
            type: Type.OBJECT,
            properties: {
              brandVoice: { type: Type.STRING },
              doRules: { type: Type.ARRAY, items: { type: Type.STRING } },
              dontRules: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['brandVoice', 'doRules', 'dontRules'],
          },
          visualIdentity: {
            type: Type.OBJECT,
            properties: {
              visualStyleSummary: { type: Type.STRING },
              displayFont: { type: Type.STRING },
              bodyFont: { type: Type.STRING },
              colours: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    hex: { type: Type.STRING },
                    role: { type: Type.STRING },
                  },
                  required: ['name', 'hex', 'role'],
                },
              },
              stickers: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    headline: { type: Type.STRING },
                    subline: { type: Type.STRING },
                    bgHex: { type: Type.STRING },
                  },
                  required: ['title', 'headline', 'subline', 'bgHex'],
                },
              },
            },
            required: [
              'visualStyleSummary',
              'displayFont',
              'bodyFont',
              'colours',
              'stickers',
            ],
          },
          extractedSourcesSummary: { type: Type.STRING },
        },
        required: [
          'brandOverview',
          'audience',
          'messaging',
          'toneOfVoice',
          'visualIdentity',
          'extractedSourcesSummary',
        ],
      },
    };

    let response;
    try {
      response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: { parts },
          config: schemaConfig,
        })
      );
    } catch (err) {
      if (!isQuotaError(err)) throw err;
      response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: { parts },
          config: schemaConfig,
        })
      );
    }

    const parsed = safeParseJsonObject<Record<string, any>>(response.text, {});
    if (Object.keys(parsed).length === 0) {
      return res.status(502).json({
        error: 'Brand-building AI agent returned an empty or unreadable Brand Kit structure. Please retry.',
      });
    }

    const normalizeHex = (val: unknown, fallback: string) => {
      if (typeof val !== 'string') return fallback;
      const m = val.trim().match(/^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/);
      return m ? val.trim().toUpperCase() : fallback;
    };

    const allowedRoles = new Set(['Primary', 'Accent', 'Surface', 'Neutral', 'Semantic']);
    const colours = Array.isArray(parsed?.visualIdentity?.colours)
      ? parsed.visualIdentity.colours.slice(0, 6).map((c: Record<string, unknown>, i: number) => ({
          name: typeof c?.name === 'string' && c.name.trim() ? c.name.trim() : `Brand Colour ${i + 1}`,
          hex: normalizeHex(c?.hex, i === 0 ? '#0F172A' : i === 1 ? '#1877F2' : '#059669'),
          role:
            typeof c?.role === 'string' && allowedRoles.has(c.role)
              ? c.role
              : i === 0
                ? 'Primary'
                : i === 1
                  ? 'Accent'
                  : 'Surface',
        }))
      : [
          { name: 'Primary Ink', hex: '#0F172A', role: 'Primary' },
          { name: 'Brand Accent', hex: '#1877F2', role: 'Accent' },
          { name: 'Clean Surface', hex: '#F8FAFC', role: 'Surface' },
        ];

    const rawDisplay = parsed?.visualIdentity?.displayFont;
    const displayFont =
      rawDisplay === 'Outfit' || rawDisplay === 'DM Sans' ? rawDisplay : 'Plus Jakarta Sans';
    const rawBody = parsed?.visualIdentity?.bodyFont;
    const bodyFont = rawBody === 'Plus Jakarta Sans' ? 'Plus Jakarta Sans' : 'DM Sans';

    return res.json({
      generatedKit: {
        brandOverview: {
          brandName:
            parsed?.brandOverview?.brandName || hintName || 'New Brand Kit',
          pageHandle:
            parsed?.brandOverview?.pageHandle ||
            `@${(parsed?.brandOverview?.brandName || hintName || 'brand').toLowerCase().replace(/[^a-z0-9]+/g, '')}`,
          industry: parsed?.brandOverview?.industry || 'Retail & Digital Commerce',
          websiteUrl: parsed?.brandOverview?.websiteUrl || fbUrl || '',
          missionStatement: parsed?.brandOverview?.missionStatement || '',
          brandValues: Array.isArray(parsed?.brandOverview?.brandValues)
            ? parsed.brandOverview.brandValues
            : [],
          storeAddress: parsed?.brandOverview?.storeAddress || '',
          contactPhone: parsed?.brandOverview?.contactPhone || '',
        },
        audience: {
          targetAudience: parsed?.audience?.targetAudience || '',
          audienceSegments: Array.isArray(parsed?.audience?.audienceSegments)
            ? parsed.audience.audienceSegments
            : [],
        },
        messaging: {
          defaultProductPitch: parsed?.messaging?.defaultProductPitch || '',
          defaultVideoScript: parsed?.messaging?.defaultVideoScript || '',
          keyMessages: Array.isArray(parsed?.messaging?.keyMessages)
            ? parsed.messaging.keyMessages
            : [],
          defaultHashtags: Array.isArray(parsed?.messaging?.defaultHashtags)
            ? parsed.messaging.defaultHashtags.map((t: string) =>
                t.startsWith('#') ? t : `#${t.replace(/\s+/g, '')}`
              )
            : [],
        },
        toneOfVoice: {
          brandVoice: parsed?.toneOfVoice?.brandVoice || '',
          doRules: Array.isArray(parsed?.toneOfVoice?.doRules)
            ? parsed.toneOfVoice.doRules
            : [],
          dontRules: Array.isArray(parsed?.toneOfVoice?.dontRules)
            ? parsed.toneOfVoice.dontRules
            : [],
        },
        visualIdentity: {
          visualStyleSummary: parsed?.visualIdentity?.visualStyleSummary || '',
          displayFont,
          bodyFont,
          colours,
          stickers: Array.isArray(parsed?.visualIdentity?.stickers)
            ? parsed.visualIdentity.stickers.slice(0, 4).map((s: Record<string, unknown>) => ({
                title: typeof s?.title === 'string' ? s.title : 'Brand Callout',
                headline:
                  typeof s?.headline === 'string' ? s.headline.toUpperCase() : 'NEW ARRIVAL',
                subline: typeof s?.subline === 'string' ? s.subline : '',
                bgHex: normalizeHex(s?.bgHex, '#0F172A'),
              }))
            : [],
        },
        extractedSourcesSummary:
          parsed?.extractedSourcesSummary ||
          `Synthesized from ${processedSourceNames.length || 1} source(s).`,
      },
    });
  } catch (error) {
    return handleAiError(res, error, 'build-brand-kit');
  }
});

// 12. Feed Status Monitor & HITL Publishing Routes
app.get('/api/posts', (_req: Request, res: Response) => {
  return res.json({ posts: postFeedStore });
});

app.post('/api/posts', async (req: Request, res: Response) => {
  try {
    const {
      action,
      format,
      brandName,
      fullContent,
      scheduledFor,
      channel,
      optimalWindowUsed,
      hitlApprovedBy,
      mediaCount,
      connectors,
    } = req.body;

    if (!fullContent || typeof fullContent !== 'string') {
      return res.status(400).json({ error: 'Post content cannot be empty.' });
    }

    if ((action === 'publish' || action === 'schedule') && !hitlApprovedBy) {
      return res.status(400).json({
        error: 'Human-in-the-Loop approval confirmation is required before publishing or scheduling.',
      });
    }

    const id = `post_${Date.now()}`;
    const summary = fullContent.replace(/\s+/g, ' ').trim().slice(0, 110);
    let status: ServerPostRecord['status'] = 'Draft';
    let externalRef: string | undefined;
    let errorMessage: string | undefined;

    if (action === 'draft') {
      status = 'Draft';
    } else if (action === 'schedule') {
      status = 'Scheduled';
    } else if (action === 'publish') {
      // Attempt Meta Graph API v20.0 dispatch if user provided valid Page ID & Token in Connectors
      const pageId = String(connectors?.metaPageId || '').trim();
      const accessToken = String(connectors?.metaAccessToken || '').trim();

      if (pageId && accessToken && /^[a-zA-Z0-9._-]+$/.test(pageId)) {
        try {
          const graphRes = await fetch(`https://graph.facebook.com/v20.0/${pageId}/feed`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              message: fullContent,
              access_token: accessToken,
            }),
          });
          const graphText = await graphRes.text();
          let graphJson: { id?: string; error?: { message?: string } } = {};
          try {
            graphJson = graphText ? (JSON.parse(graphText) as { id?: string; error?: { message?: string } }) : {};
          } catch {
            graphJson = {};
          }
          if (!graphRes.ok || graphJson.error) {
            status = 'Failed';
            errorMessage = graphJson.error?.message || `Meta Graph API returned ${graphRes.status}`;
          } else {
            status = 'Published';
            externalRef = graphJson.id;
          }
        } catch (err) {
          status = 'Failed';
          errorMessage = (err as Error).message;
        }
      } else {
        // Published to local staging / preview feed when external Meta credentials aren't connected
        status = 'Published';
        externalRef = `local_preview_${Date.now()}`;
      }
    }

    // Optional Slack Webhook notification (strictly allowlisted to hooks.slack.com)
    const slackUrl = String(connectors?.slackWebhookUrl || '').trim();
    if (slackUrl && (status === 'Published' || status === 'Scheduled')) {
      try {
        const parsedSlack = new URL(slackUrl);
        if (parsedSlack.protocol === 'https:' && parsedSlack.hostname === 'hooks.slack.com') {
          await fetch(parsedSlack.toString(), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: `[${status}] ${brandName} (${format}) — "${summary}" (Approved by ${hitlApprovedBy})`,
            }),
          });
        }
      } catch {
        // Non-blocking notification
      }
    }

    const record: ServerPostRecord = {
      id,
      format: format || 'text',
      brandName: brandName || 'Brand',
      contentSummary: summary,
      fullContent,
      status,
      scheduledFor: scheduledFor || new Date().toISOString(),
      createdAt: new Date().toISOString(),
      channel: channel || 'Facebook Page',
      optimalWindowUsed: Boolean(optimalWindowUsed),
      hitlApprovedBy: hitlApprovedBy || undefined,
      mediaCount: Number(mediaCount || 0),
      externalRef,
      errorMessage,
    };

    postFeedStore.unshift(record);
    return res.json({ post: record, posts: postFeedStore });
  } catch (error) {
    return res.status(500).json({ error: (error as Error).message });
  }
});

// Health endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
