import React, { useEffect, useState } from 'react';
import {
  Brain,
  Film,
  ImagePlus,
  LayoutGrid,
  Loader2,
  Mic,
  Music,
  ScanSearch,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  CORE_POST_CONTENT_FORMATS,
  POST_CONTENT_FORMAT_STRATEGY_NOTE,
  POST_FORMAT_META,
} from '../data/defaults';
import {
  POST_CONTENT_CATEGORIES,
  renderCategoryTemplateText,
} from '../data/postCategories';
import {
  AgentConfig,
  BrandProfile,
  GeneratedFormatPackItem,
  MediaAnalysisResult,
  MediaAsset,
  PostDraft,
  PostFormat,
} from '../types/marketing';
import {
  analyzeMediaAsset,
  createOrEditImage,
  generateHighQualityImage,
  generateLyriaMusic,
  generateMultiFormatPosts,
  generateOrAnimateVideo,
  generateVoiceoverTts,
} from '../services/agentApi';
import { useLanguage } from '../i18n/LanguageContext';

interface CreativeStudioModalProps {
  brandProfile: BrandProfile;
  agentConfig: AgentConfig;
  draft: PostDraft;
  accentHex: string;
  onApplyGeneratedFormat: (item: GeneratedFormatPackItem, pitch: string, script: string) => void;
  onAttachMedia: (asset: MediaAsset, switchToFormat?: PostFormat) => void;
  onAttachAudio: (kind: 'voiceover' | 'soundtrack', url: string, title?: string) => void;
  onMediaAnalyzed: (analysis: MediaAnalysisResult) => void;
  onJumpToComposer: () => void;
  onNotify: (msg: string, type?: 'info' | 'error' | 'success') => void;
}

type StudioTab = 'formats' | 'images' | 'video' | 'audio' | 'analyze';

async function assetToBase64(url: string): Promise<{ base64: string; mimeType: string }> {
  if (url.startsWith('data:')) {
    const header = url.split(',')[0] || '';
    const mimeMatch = header.match(/data:([^;]+)/);
    return { base64: url, mimeType: mimeMatch?.[1] || 'image/jpeg' };
  }
  const resp = await fetch(url);
  const blob = await resp.blob();
  const base64 = await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(blob);
  });
  return { base64, mimeType: blob.type || 'image/jpeg' };
}

export const CreativeStudioModal: React.FC<CreativeStudioModalProps> = ({
  brandProfile,
  agentConfig,
  draft,
  accentHex,
  onApplyGeneratedFormat,
  onAttachMedia,
  onAttachAudio,
  onMediaAnalyzed,
  onJumpToComposer,
  onNotify,
}) => {
  const { isBn, t, formatLabel } = useLanguage();
  const [tab, setTab] = useState<StudioTab>('formats');

  // Multi-format campaign generator state
  const [selectedBlueprintId, setSelectedBlueprintId] = useState<string>(
    draft.categoryId || POST_CONTENT_CATEGORIES[0].id
  );
  const [pitch, setPitch] = useState(draft.pitchUsed || brandProfile.defaultProductPitch);
  const [script, setScript] = useState(draft.scriptUsed || brandProfile.defaultVideoScript);

  useEffect(() => {
    setPitch(draft.pitchUsed || brandProfile.defaultProductPitch);
    setScript(draft.scriptUsed || brandProfile.defaultVideoScript);
  }, [draft.pitchUsed, draft.scriptUsed, brandProfile.defaultProductPitch, brandProfile.defaultVideoScript]);

  useEffect(() => {
    if (draft.categoryId) {
      setSelectedBlueprintId(draft.categoryId);
    }
  }, [draft.categoryId]);

  const handleApplyBlueprint = (categoryId: string) => {
    setSelectedBlueprintId(categoryId);
    const cat = POST_CONTENT_CATEGORIES.find((c) => c.id === categoryId);
    if (!cat) return;
    const variant = cat.variants[0];
    const defaults: Record<string, string> = {};
    for (const f of cat.defaultFields) {
      defaults[f.key] = f.defaultValue;
    }
    setPitch(renderCategoryTemplateText(variant.pitchTemplate, defaults));
    setScript(renderCategoryTemplateText(variant.scriptTemplate, defaults));
    if (!selectedFormats.includes(variant.format)) {
      setSelectedFormats((prev) => [...prev, variant.format]);
    }
    onNotify(
      isBn
        ? `"${cat.bnTitle}" ব্লুপ্রিন্টটি স্টুডিও পিচ ও স্ক্রিপ্টে লোড হয়েছে।`
        : `Loaded "${cat.title}" blueprint into Studio pitch & script.`,
      'info'
    );
  };
  const [selectedFormats, setSelectedFormats] = useState<PostFormat[]>([
    'text',
    'photo',
    'video',
    'reels',
    'live',
    'stories',
    'link',
    'carousel',
    'poll',
  ]);
  const [useHighThinking, setUseHighThinking] = useState(agentConfig.skills.highThinkingMode);
  const [generatingPack, setGeneratingPack] = useState(false);
  const [generatedPack, setGeneratedPack] = useState<GeneratedFormatPackItem[]>([]);

  // Image Studio state (gemini-3-pro-image-preview 1K/2K/4K & gemini-nano-banana-2.1)
  const [imageMode, setImageMode] = useState<'hq' | 'edit'>('hq');
  const [imagePrompt, setImagePrompt] = useState(
    'Editorial product photograph of a sleek silver HP EliteBook business laptop on a clean minimalist studio desk, crisp softbox lighting'
  );
  const [imageAspect, setImageAspect] = useState<'1:1' | '3:4' | '4:3' | '9:16' | '16:9'>('1:1');
  const [imageSize, setImageSize] = useState<'1K' | '2K' | '4K'>('1K');
  const [editSourceId, setEditSourceId] = useState<string>(draft.media[0]?.id || '');
  const [imageLoading, setImageLoading] = useState(false);
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string>('');

  // Video Studio state (gemini-omni-1.2-flash)
  const [videoMode, setVideoMode] = useState<'text' | 'animate'>('text');
  const [videoPrompt, setVideoPrompt] = useState(
    'Slow cinematic pan across a sleek aluminum business laptop opening on a modern tech showroom desk, subtle blue accent lighting.'
  );
  const [videoAspect, setVideoAspect] = useState<'16:9' | '9:16'>('9:16');
  const [videoDuration, setVideoDuration] = useState<'5s' | '10s'>('5s');
  const [animateSourceId, setAnimateSourceId] = useState<string>(draft.media[0]?.id || '');
  const [videoLoading, setVideoLoading] = useState(false);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string>('');

  // Audio Studio state (gemini-3.8-flash-tts & lyria-3-clip-preview / pro)
  const [ttsMode, setTtsMode] = useState<'single' | 'dual'>('single');
  const [ttsScript, setTtsScript] = useState(script);
  const [ttsSecondaryScript, setTtsSecondaryScript] = useState(
    'Yes! Every laptop at techTitans is checked, verified, and ready for university or office work right out of the box.'
  );
  const [ttsVoice, setTtsVoice] = useState<'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr'>('Kore');
  const [ttsVoice2, setTtsVoice2] = useState<'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr'>('Puck');
  const [ttsStyle, setTtsStyle] = useState('Warm, confident, high-clarity tech retail presenter');
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsAudioUrl, setTtsAudioUrl] = useState('');

  const [musicPrompt, setMusicPrompt] = useState(
    'Crisp modern electronic lo-fi beat with clean synth plucks for a 30-second laptop showcase Reel'
  );
  const [musicMode, setMusicMode] = useState<'clip' | 'pro'>('clip');
  const [musicUseImage, setMusicUseImage] = useState(false);
  const [musicLoading, setMusicLoading] = useState(false);
  const [musicResult, setMusicResult] = useState<{ audioDataUrl: string; lyrics: string } | null>(
    null
  );

  // Media Analyzer state (gemini-4-hydrogen)
  const [analyzeLoading, setAnalyzeLoading] = useState(false);
  const [analysisOutput, setAnalysisOutput] = useState<MediaAnalysisResult | null>(null);

  const imageAssets = draft.media.filter((m) => m.type === 'image');

  useEffect(() => {
    setTtsScript(script);
  }, [script]);

  useEffect(() => {
    const imgs = draft.media.filter((m) => m.type === 'image');
    if (editSourceId && !imgs.some((m) => m.id === editSourceId)) {
      setEditSourceId(imgs[0]?.id || '');
    }
    if (!animateSourceId || !imgs.some((m) => m.id === animateSourceId)) {
      setAnimateSourceId(imgs[0]?.id || '');
    }
  }, [draft.media, editSourceId, animateSourceId]);

  const toggleFormatSelection = (fmt: PostFormat) => {
    setSelectedFormats((prev) =>
      prev.includes(fmt) ? prev.filter((f) => f !== fmt) : [...prev, fmt]
    );
  };

  const handleGeneratePack = async () => {
    if (!pitch.trim() || selectedFormats.length === 0) {
      onNotify(
        isBn
          ? 'প্রোডাক্ট পিচ লিখুন এবং অন্তত ১টি ফরম্যাট বেছে নিন।'
          : 'Enter a product pitch and select at least one format.',
        'error'
      );
      return;
    }
    setGeneratingPack(true);
    try {
      const res = await generateMultiFormatPosts({
        brandProfile,
        pitch,
        script,
        formats: selectedFormats,
        mediaDescriptions: draft.media.map((m) => m.analysisSummary || m.name),
        agentConfig: {
          ...agentConfig,
          skills: { ...agentConfig.skills, highThinkingMode: useHighThinking },
        },
      });
      setGeneratedPack(res.items);
      onNotify(
        isBn
          ? `${res.items.length}টি ফেসবুক পোস্ট ফরম্যাট তৈরি হয়েছে (${res.modelUsed})।`
          : `Generated ${res.items.length} Facebook post formats via ${res.modelUsed}.`,
        'success'
      );
    } catch (err) {
      onNotify((err as Error).message, 'error');
    } finally {
      setGeneratingPack(false);
    }
  };

  const handleGenerateImage = async () => {
    if (!imagePrompt.trim()) return;
    setImageLoading(true);
    try {
      if (imageMode === 'hq') {
        const res = await generateHighQualityImage({
          prompt: imagePrompt,
          aspectRatio: imageAspect,
          imageSize,
        });
        setGeneratedImageUrl(res.imageUrl);
        onNotify(`Generated ${imageSize} high-quality image.`, 'success');
      } else {
        const srcAsset = imageAssets.find((a) => a.id === editSourceId);
        let payloadBase64: string | undefined;
        let payloadMime: string | undefined;
        if (srcAsset) {
          const converted = await assetToBase64(srcAsset.url);
          payloadBase64 = converted.base64;
          payloadMime = converted.mimeType;
        }
        const res = await createOrEditImage({
          prompt: imagePrompt,
          base64Image: payloadBase64,
          mimeType: payloadMime,
          aspectRatio: imageAspect,
        });
        setGeneratedImageUrl(res.imageUrl);
        onNotify('Created/edited image with Gemini Nano Banana 2.1.', 'success');
      }
    } catch (err) {
      onNotify((err as Error).message, 'error');
    } finally {
      setImageLoading(false);
    }
  };

  const handleGenerateVideo = async () => {
    if (!videoPrompt.trim()) return;
    setVideoLoading(true);
    try {
      let imageBase64: string | undefined;
      let imageMimeType: string | undefined;
      if (videoMode === 'animate') {
        const srcAsset = imageAssets.find((a) => a.id === animateSourceId) || imageAssets[0];
        if (!srcAsset) {
          throw new Error('Attach or upload a product image first to animate it.');
        }
        const converted = await assetToBase64(srcAsset.url);
        imageBase64 = converted.base64;
        imageMimeType = converted.mimeType;
      }

      const res = await generateOrAnimateVideo({
        prompt: videoPrompt,
        aspectRatio: videoAspect,
        duration: videoDuration,
        imageBase64,
        imageMimeType,
      });
      setGeneratedVideoUrl(res.videoUrl);
      onNotify(`Video generated (${res.aspectRatio}, ${res.duration}).`, 'success');
    } catch (err) {
      onNotify((err as Error).message, 'error');
    } finally {
      setVideoLoading(false);
    }
  };

  const handleGenerateTts = async () => {
    if (!ttsScript.trim()) return;
    setTtsLoading(true);
    try {
      const res = await generateVoiceoverTts({
        script: ttsScript,
        mode: ttsMode,
        voiceName: ttsVoice,
        secondaryVoiceName: ttsVoice2,
        stylePrompt: ttsStyle,
        secondaryScript: ttsSecondaryScript,
      });
      setTtsAudioUrl(res.audioDataUrl);
      onNotify('Voiceover audio generated with Gemini 3.8 Flash TTS.', 'success');
    } catch (err) {
      onNotify((err as Error).message, 'error');
    } finally {
      setTtsLoading(false);
    }
  };

  const handleGenerateMusic = async () => {
    if (!musicPrompt.trim()) return;
    setMusicLoading(true);
    try {
      let imageBase64: string | undefined;
      let imageMimeType: string | undefined;
      if (musicUseImage && imageAssets[0]) {
        const converted = await assetToBase64(imageAssets[0].url);
        imageBase64 = converted.base64;
        imageMimeType = converted.mimeType;
      }
      const res = await generateLyriaMusic({
        prompt: musicPrompt,
        modelMode: musicMode,
        imageBase64,
        imageMimeType,
      });
      setMusicResult({ audioDataUrl: res.audioDataUrl, lyrics: res.lyrics });
      onNotify(`Generated soundtrack with ${res.modelUsed}.`, 'success');
    } catch (err) {
      onNotify((err as Error).message, 'error');
    } finally {
      setMusicLoading(false);
    }
  };

  const handleUploadAndAnalyze = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      onNotify(
        'Media file exceeds the 20 MB inline analysis limit. Please select a smaller image or shorter video clip.',
        'error'
      );
      e.target.value = '';
      return;
    }
    setAnalyzeLoading(true);
    try {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });
      const mediaKind = file.type.startsWith('video/') ? 'video' : 'image';
      const result = await analyzeMediaAsset({
        mediaBase64: dataUrl,
        mimeType: file.type || (mediaKind === 'video' ? 'video/mp4' : 'image/jpeg'),
        mediaKind,
      });
      setAnalysisOutput(result);
      onMediaAnalyzed(result);
      setPitch(result.suggestedPitch);
      setScript(result.suggestedScript);
      onAttachMedia({
        id: `m_${Date.now()}`,
        type: mediaKind,
        url: dataUrl,
        name: file.name,
        mimeType: file.type,
        source: 'upload',
        analysisSummary: result.summary,
      });
      onNotify('Gemini 4 Hydrogen extracted pitch & script from uploaded media.', 'success');
    } catch (err) {
      onNotify((err as Error).message, 'error');
    } finally {
      setAnalyzeLoading(false);
      e.target.value = '';
    }
  };

  const handleAnalyzeExisting = async (asset: MediaAsset) => {
    setAnalyzeLoading(true);
    try {
      const converted = await assetToBase64(asset.url);
      const result = await analyzeMediaAsset({
        mediaBase64: converted.base64,
        mimeType: asset.mimeType || converted.mimeType,
        mediaKind: asset.type,
      });
      setAnalysisOutput(result);
      onMediaAnalyzed(result);
      setPitch(result.suggestedPitch);
      setScript(result.suggestedScript);
      onNotify(`Analyzed "${asset.name}" with Gemini 4 Hydrogen.`, 'success');
    } catch (err) {
      onNotify((err as Error).message, 'error');
    } finally {
      setAnalyzeLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
            {t.studioHeading}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t.studioSubheading}
          </p>
        </div>

        {/* Studio Sub-Navigation */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'formats', label: t.studioTabFormats, Icon: Sparkles },
              { id: 'images', label: t.studioTabImages, Icon: ImagePlus },
              { id: 'video', label: t.studioTabVideo, Icon: Film },
              { id: 'audio', label: t.studioTabAudio, Icon: Music },
              { id: 'analyze', label: t.studioTabAnalyze, Icon: ScanSearch },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: Multi-Format Campaign Pack Generator */}
      {tab === 'formats' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="category-blueprint-select"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
                >
                  <LayoutGrid className="w-3.5 h-3.5" style={{ color: accentHex }} />
                  <span>{t.categoryBlueprintLabel}</span>
                </label>
                <span className="text-[11px] text-slate-400">{t.presets12Badge}</span>
              </div>
              <select
                id="category-blueprint-select"
                value={selectedBlueprintId}
                onChange={(e) => handleApplyBlueprint(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <optgroup label={t.top5RecommendedGroup}>
                  {POST_CONTENT_CATEGORIES.filter((c) => c.isTopFiveRecommended).map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.order}. {isBn ? cat.bnTitle : cat.shortLabel}
                    </option>
                  ))}
                </optgroup>
                <optgroup label={t.moreCategoriesGroup}>
                  {POST_CONTENT_CATEGORIES.filter((c) => !c.isTopFiveRecommended).map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.order}. {isBn ? cat.bnTitle : cat.shortLabel}
                    </option>
                  ))}
                </optgroup>
              </select>
              {(() => {
                const activeBlueprint = POST_CONTENT_CATEGORIES.find(
                  (c) => c.id === selectedBlueprintId
                );
                return activeBlueprint ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {isBn ? activeBlueprint.bnTitle : activeBlueprint.title} ·{' '}
                    {isBn ? activeBlueprint.title : activeBlueprint.bnTitle}
                  </p>
                ) : null;
              })()}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.shortProductPitch}
              </label>
              <textarea
                rows={3}
                value={pitch}
                onChange={(e) => setPitch(e.target.value)}
                placeholder={t.pitchPlaceholder}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.videoReelsScript}
              </label>
              <textarea
                rows={3}
                value={script}
                onChange={(e) => setScript(e.target.value)}
                placeholder={t.scriptPlaceholder}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t.targetFormatsLabel} ({selectedFormats.length})
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedFormats(CORE_POST_CONTENT_FORMATS.map((f) => f.id))
                    }
                    className="text-xs font-semibold hover:underline cursor-pointer"
                    style={{ color: accentHex }}
                  >
                    {t.fiveCoreMixBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedFormats(
                        selectedFormats.length === POST_FORMAT_META.length
                          ? ['photo', 'reels']
                          : POST_FORMAT_META.map((f) => f.id)
                      )
                    }
                    className="text-xs text-blue-600 hover:underline cursor-pointer"
                  >
                    {selectedFormats.length === POST_FORMAT_META.length ? t.minimalBtn : t.selectAllBtn}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {POST_FORMAT_META.map((fmt) => {
                  const active = selectedFormats.includes(fmt.id);
                  const coreInfo = CORE_POST_CONTENT_FORMATS.find((c) => c.id === fmt.id);
                  const locFmt = formatLabel(fmt.id);
                  return (
                    <button
                      key={fmt.id}
                      type="button"
                      title={
                        coreInfo
                          ? `${isBn ? coreInfo.bnTitle : coreInfo.title}: ${coreInfo.descriptionBn}`
                          : locFmt.shortDesc
                      }
                      onClick={() => toggleFormatSelection(fmt.id)}
                      className={`px-2.5 py-2 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                        active
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <span>{locFmt.label}</span>
                      {coreInfo && (
                        <span className="block text-[10px] font-normal opacity-75 truncate">
                          {isBn
                            ? coreInfo.bnTitle
                            : coreInfo.title.replace(' Post', '').replace('Facebook ', '')}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 space-y-2">
                <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200">
                  {POST_CONTENT_FORMAT_STRATEGY_NOTE.titleBn} ({t.coreContentMixLabel})
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  {POST_CONTENT_FORMAT_STRATEGY_NOTE.rationaleBn}
                </p>
                <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                  {CORE_POST_CONTENT_FORMATS.map((cf) => (
                    <li key={cf.id}>
                      <strong className="text-slate-800 dark:text-slate-200">
                        {isBn ? cf.bnTitle : cf.title}:
                      </strong>{' '}
                      {cf.descriptionBn}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 cursor-pointer">
              <div className="flex items-center gap-2.5">
                <Brain className="w-4 h-4 text-blue-600" />
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {t.deepStrategyTitle}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {t.deepStrategySub}
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={useHighThinking}
                onChange={(e) => setUseHighThinking(e.target.checked)}
                className="w-4 h-4 rounded"
              />
            </label>

            <button
              type="button"
              onClick={handleGeneratePack}
              disabled={generatingPack}
              style={{ backgroundColor: accentHex }}
              className="w-full h-11 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {generatingPack ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>{generatingPack ? t.generatingPackBtn : t.generatePostFormatsBtn}</span>
            </button>
          </div>

          <div className="lg:col-span-7 space-y-3">
            {generatedPack.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
                <Sparkles className="w-7 h-7 mx-auto text-slate-400" />
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {t.noPackYetTitle}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  {t.noPackYetDesc}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {generatedPack.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-bold tracking-wide text-slate-900 dark:text-slate-100">
                          {formatLabel(item.format).label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                          {item.hook}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onApplyGeneratedFormat(item, pitch, script);
                          onJumpToComposer();
                        }}
                        style={{ backgroundColor: accentHex }}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white hover:opacity-90 cursor-pointer shrink-0"
                      >
                        {t.loadInComposerBtn}
                      </button>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                      {item.content}
                    </p>
                    {item.hashtags?.length > 0 && (
                      <p className="text-xs text-blue-600 dark:text-blue-400">
                        {item.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ')}
                      </p>
                    )}
                    {item.pollQuestion && (
                      <p className="text-xs text-slate-500">
                        {formatLabel('poll').label}: {item.pollQuestion} ({item.pollOptions?.join(' / ')})
                      </p>
                    )}
                    {item.liveTitle && (
                      <p className="text-xs text-slate-500">
                        {formatLabel('live').label}: {item.liveTitle}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Image Generation (1K/2K/4K) & Image Editing */}
      {tab === 'images' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => setImageMode('hq')}
                className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  imageMode === 'hq'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                {t.hqResTab}
              </button>
              <button
                type="button"
                onClick={() => setImageMode('edit')}
                className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  imageMode === 'edit'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                {t.createEditPhotoTab}
              </button>
            </div>

            {imageMode === 'edit' && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t.sourceProductImgLabel}
                </label>
                <select
                  value={editSourceId}
                  onChange={(e) => setEditSourceId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  <option value="">{t.noneCreateFromText}</option>
                  {imageAssets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {imageMode === 'hq' ? t.imgGenPromptLabel : t.imgEditInstructionLabel}
              </label>
              <textarea
                rows={4}
                value={imagePrompt}
                onChange={(e) => setImagePrompt(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t.aspectRatioLabel}
                </label>
                <select
                  value={imageAspect}
                  onChange={(e) =>
                    setImageAspect(e.target.value as '1:1' | '3:4' | '4:3' | '9:16' | '16:9')
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  <option value="1:1">1:1 Square</option>
                  <option value="4:3">4:3 Feed Photo</option>
                  <option value="3:4">3:4 Portrait</option>
                  <option value="16:9">16:9 Link / Banner</option>
                  <option value="9:16">9:16 Story / Reel Cover</option>
                </select>
              </div>

              {imageMode === 'hq' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.resolutionSizeLabel}
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['1K', '2K', '4K'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setImageSize(sz)}
                        className={`py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                          imageSize === sz
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleGenerateImage}
              disabled={imageLoading}
              style={{ backgroundColor: accentHex }}
              className="w-full h-11 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {imageLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Wand2 className="w-4 h-4" />
              )}
              <span>
                {imageLoading
                  ? t.renderingImageBtn
                  : imageMode === 'hq'
                  ? `${t.generateBtnPrefix} (${imageSize})`
                  : t.createEditImageBtn}
              </span>
            </button>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col items-center justify-center min-h-[340px] space-y-4">
            {generatedImageUrl ? (
              <>
                <img
                  src={generatedImageUrl}
                  alt="Generated product visual"
                  referrerPolicy="no-referrer"
                  className="max-h-[360px] rounded-xl object-contain border border-slate-200 dark:border-slate-800"
                />
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onAttachMedia(
                        {
                          id: `ai_img_${Date.now()}`,
                          type: 'image',
                          url: generatedImageUrl,
                          name: `AI Visual (${imageMode === 'hq' ? imageSize : 'Edited'})`,
                          mimeType: 'image/png',
                          aspectRatio: imageAspect,
                          source: 'ai_image',
                        },
                        'photo'
                      );
                      onJumpToComposer();
                    }}
                    style={{ backgroundColor: accentHex }}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                  >
                    {t.attachToFbPostBtn}
                  </button>
                </div>
              </>
            ) : (
              <div className="text-center space-y-2 text-slate-400">
                <ImagePlus className="w-8 h-8 mx-auto" />
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  {t.studioImgEmptyTitle}
                </p>
                <p className="text-xs max-w-sm">
                  {t.studioImgEmptyDesc}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Video Generation & Image Animation (gemini-omni-1.2-flash) */}
      {tab === 'video' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => setVideoMode('text')}
                className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  videoMode === 'text'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                {t.textToVideoTab}
              </button>
              <button
                type="button"
                onClick={() => setVideoMode('animate')}
                className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  videoMode === 'animate'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                {t.animatePhotoTab}
              </button>
            </div>

            {videoMode === 'animate' && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t.selectPhotoAnimateLabel}
                </label>
                <select
                  value={animateSourceId}
                  onChange={(e) => setAnimateSourceId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  {imageAssets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.motionScenePromptLabel}
              </label>
              <textarea
                rows={4}
                value={videoPrompt}
                onChange={(e) => setVideoPrompt(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t.aspectRatioLabel}
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setVideoAspect('9:16')}
                    className={`py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                      videoAspect === '9:16'
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    9:16 {formatLabel('reels').label}
                  </button>
                  <button
                    type="button"
                    onClick={() => setVideoAspect('16:9')}
                    className={`py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                      videoAspect === '16:9'
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    16:9 {formatLabel('video').label}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t.clipDurationLabel}
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['5s', '10s'] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setVideoDuration(d)}
                      className={`py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                        videoDuration === d
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGenerateVideo}
              disabled={videoLoading}
              style={{ backgroundColor: accentHex }}
              className="w-full h-11 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {videoLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Film className="w-4 h-4" />
              )}
              <span>
                {videoLoading
                  ? t.renderingVideoBtn
                  : videoMode === 'animate'
                  ? t.animatePhotoBtn
                  : t.generateVideoBtn}
              </span>
            </button>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col items-center justify-center min-h-[340px] space-y-4">
            {generatedVideoUrl ? (
              <>
                <video
                  src={generatedVideoUrl}
                  controls
                  playsInline
                  className="max-h-[380px] rounded-xl border border-slate-200 dark:border-slate-800"
                />
                <button
                  type="button"
                  onClick={() => {
                    onAttachMedia(
                      {
                        id: `ai_vid_${Date.now()}`,
                        type: 'video',
                        url: generatedVideoUrl,
                        name: `Omni Flash ${videoAspect}`,
                        mimeType: 'video/mp4',
                        aspectRatio: videoAspect,
                        source: 'ai_video',
                      },
                      videoAspect === '9:16' ? 'reels' : 'video'
                    );
                    onJumpToComposer();
                  }}
                  style={{ backgroundColor: accentHex }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                >
                  {videoAspect === '9:16' ? t.attachToReelsBtn : t.attachToFeedVideoBtn}
                </button>
              </>
            ) : (
              <div className="text-center space-y-2 text-slate-400">
                <Film className="w-8 h-8 mx-auto" />
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  {t.studioVidEmptyTitle}
                </p>
                <p className="text-xs max-w-sm">
                  {t.studioVidEmptyDesc}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Voiceover TTS (gemini-3.8-flash-tts) & Music (Lyria) */}
      {tab === 'audio' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* TTS Voiceover Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {t.scriptVoiceoverTitle}
                </h3>
                <p className="text-xs text-slate-500">
                  {t.scriptVoiceoverSub}
                </p>
              </div>
              <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 text-xs">
                <button
                  type="button"
                  onClick={() => setTtsMode('single')}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    ttsMode === 'single'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                      : 'text-slate-500'
                  }`}
                >
                  {t.singleVoiceBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setTtsMode('dual')}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    ttsMode === 'dual'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                      : 'text-slate-500'
                  }`}
                >
                  {t.dualHostBtn}
                </button>
              </div>
            </div>

            <textarea
              rows={3}
              value={ttsScript}
              onChange={(e) => setTtsScript(e.target.value)}
              placeholder={t.primarySpeakerPlaceholder}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />

            {ttsMode === 'dual' && (
              <textarea
                rows={2}
                value={ttsSecondaryScript}
                onChange={(e) => setTtsSecondaryScript(e.target.value)}
                placeholder={t.coHostPlaceholder}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t.primaryVoiceLabel}
                </label>
                <select
                  value={ttsVoice}
                  onChange={(e) =>
                    setTtsVoice(e.target.value as 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr')
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                >
                  {['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'].map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              {ttsMode === 'dual' ? (
                <div>
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    {t.secondVoiceLabel}
                  </label>
                  <select
                    value={ttsVoice2}
                    onChange={(e) =>
                      setTtsVoice2(
                        e.target.value as 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr'
                      )
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                  >
                    {['Puck', 'Kore', 'Charon', 'Fenrir', 'Zephyr'].map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    {t.voiceStyleLabel}
                  </label>
                  <input
                    type="text"
                    value={ttsStyle}
                    onChange={(e) => setTtsStyle(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleGenerateTts}
              disabled={ttsLoading}
              style={{ backgroundColor: accentHex }}
              className="w-full h-10 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {ttsLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mic className="w-4 h-4" />}
              <span>{ttsLoading ? t.synthesizingWavBtn : t.convertSpeechBtn}</span>
            </button>

            {ttsAudioUrl && (
              <div className="pt-2 space-y-2">
                <audio src={ttsAudioUrl} controls className="w-full h-10" />
                <button
                  type="button"
                  onClick={() => onAttachAudio('voiceover', ttsAudioUrl, t.ttsVoiceoverLabel)}
                  className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  {t.attachVoiceoverBtn}
                </button>
              </div>
            )}
          </div>

          {/* Lyria Music Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {t.lyriaTitle}
                </h3>
                <p className="text-xs text-slate-500">
                  {t.lyriaSub}
                </p>
              </div>
              <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 text-xs">
                <button
                  type="button"
                  onClick={() => setMusicMode('clip')}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    musicMode === 'clip'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                      : 'text-slate-500'
                  }`}
                >
                  {t.clip30sBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setMusicMode('pro')}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    musicMode === 'pro'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                      : 'text-slate-500'
                  }`}
                >
                  {t.proTrackBtn}
                </button>
              </div>
            </div>

            <textarea
              rows={3}
              value={musicPrompt}
              onChange={(e) => setMusicPrompt(e.target.value)}
              placeholder={t.musicPromptPlaceholder}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />

            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={musicUseImage}
                onChange={(e) => setMusicUseImage(e.target.checked)}
                disabled={imageAssets.length === 0}
              />
              <span>{t.inspireFromPhotoLabel}</span>
            </label>

            <button
              type="button"
              onClick={handleGenerateMusic}
              disabled={musicLoading}
              style={{ backgroundColor: accentHex }}
              className="w-full h-10 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {musicLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Music className="w-4 h-4" />
              )}
              <span>{musicLoading ? t.composingSoundtrackBtn : t.generateSoundtrackBtn}</span>
            </button>

            {musicResult && (
              <div className="pt-2 space-y-2">
                <audio src={musicResult.audioDataUrl} controls className="w-full h-10" />
                {musicResult.lyrics && (
                  <p className="text-[11px] text-slate-500 line-clamp-3">{musicResult.lyrics}</p>
                )}
                <button
                  type="button"
                  onClick={() =>
                    onAttachAudio(
                      'soundtrack',
                      musicResult.audioDataUrl,
                      musicPrompt.slice(0, 42)
                    )
                  }
                  className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  {t.attachSoundtrackBtn}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: Multimodal Image & Video Analyzer (gemini-4-hydrogen) */}
      {tab === 'analyze' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t.analyzeMediaHeading}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.analyzeMediaSub}
            </p>

            <label className="flex flex-col items-center justify-center gap-2 p-6 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-blue-500 cursor-pointer text-center">
              {analyzeLoading ? (
                <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
              ) : (
                <Upload className="w-6 h-6 text-slate-400" />
              )}
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {analyzeLoading ? t.analyzingBtn : t.uploadAnalyzeLabel}
              </span>
              <input
                type="file"
                accept="image/*,video/*"
                onChange={handleUploadAndAnalyze}
                className="hidden"
              />
            </label>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.orAnalyzeAttachedLabel}
              </p>
              <div className="space-y-1.5">
                {draft.media.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs"
                  >
                    <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                      {m.name} ({m.type})
                    </span>
                    <button
                      type="button"
                      onClick={() => handleAnalyzeExisting(m)}
                      disabled={analyzeLoading}
                      className="text-blue-600 hover:underline font-semibold cursor-pointer shrink-0"
                    >
                      {t.analyzeActionBtn}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            {!analysisOutput ? (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center text-slate-400 space-y-2">
                <ScanSearch className="w-8 h-8" />
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  {t.analyzeEmptyTitle}
                </p>
                <p className="text-xs max-w-sm">
                  {t.analyzeEmptyDesc}
                </p>
              </div>
            ) : (
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">
                    {t.recommendedFormatPrefix} {formatLabel(analysisOutput.recommendedFormat).label}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('formats');
                    }}
                    style={{ backgroundColor: accentHex }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
                  >
                    {t.usePitchScriptInPackBtn}
                  </button>
                </div>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  {analysisOutput.summary}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                      {t.visualHooksHeading}
                    </p>
                    <ul className="text-xs text-slate-600 dark:text-slate-400 list-disc pl-4 space-y-1">
                      {analysisOutput.visualHooks.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                      {t.keyHighlightsHeading}
                    </p>
                    <ul className="text-xs text-slate-600 dark:text-slate-400 list-disc pl-4 space-y-1">
                      {analysisOutput.keyHighlights.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
