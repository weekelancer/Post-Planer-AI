import React, { useState } from 'react';
import {
  AlertCircle,
  Brain,
  CheckCircle2,
  ExternalLink,
  Hash,
  Loader2,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  AgentConfig,
  BrandProfile,
  ComplianceResult,
  KeywordSuggestionResult,
  MediaAnalysisResult,
  OptimizationVariant,
  PostDraft,
} from '../types/marketing';
import {
  evaluateDraftCompliance,
  extractKeywordSuggestions,
  optimizeDraftContent,
} from '../services/agentApi';
import { useLanguage } from '../i18n/LanguageContext';

interface AgentPipelinePanelProps {
  draft: PostDraft;
  brandProfile: BrandProfile;
  agentConfig: AgentConfig;
  accentHex: string;
  compliance: ComplianceResult | null;
  latestMediaAnalysis: MediaAnalysisResult | null;
  onUpdateCompliance: (res: ComplianceResult) => void;
  onApplyText: (newText: string) => void;
  onAppendHashtag: (tag: string) => void;
  onApplyAnalysisToDraft: (analysis: MediaAnalysisResult) => void;
  onToggleHighThinking: (enabled: boolean) => void;
  onNotify: (msg: string, type?: 'info' | 'error' | 'success') => void;
}

export const AgentPipelinePanel: React.FC<AgentPipelinePanelProps> = ({
  draft,
  brandProfile,
  agentConfig,
  accentHex,
  compliance,
  latestMediaAnalysis,
  onUpdateCompliance,
  onApplyText,
  onAppendHashtag,
  onApplyAnalysisToDraft,
  onToggleHighThinking,
  onNotify,
}) => {
  const { t, formatLabel } = useLanguage();
  const [activeTab, setActiveTab] = useState<'optimizer' | 'compliance' | 'keywords'>('optimizer');
  const [optimizing, setOptimizing] = useState(false);
  const [variants, setVariants] = useState<OptimizationVariant[]>([]);
  const [scanning, setScanning] = useState(false);
  const [keywordsLoading, setKeywordsLoading] = useState(false);
  const [keywordData, setKeywordData] = useState<KeywordSuggestionResult | null>(null);
  const [useSearchGrounding, setUseSearchGrounding] = useState(
    agentConfig.skills.searchGrounding
  );

  const handleOptimize = async () => {
    if (!draft.content.trim()) {
      onNotify(t.writeDraftFirstOptimize, 'error');
      return;
    }
    setOptimizing(true);
    try {
      const res = await optimizeDraftContent({
        draftText: draft.content,
        format: draft.format,
        brandProfile,
        agentConfig,
      });
      setVariants(res.variants);
      onNotify(`${res.variants.length}${t.notifyOptimizedPrefix}`, 'success');
    } catch (err) {
      onNotify((err as Error).message, 'error');
    } finally {
      setOptimizing(false);
    }
  };

  const handleCompliance = async () => {
    if (!draft.content.trim()) {
      onNotify(t.writeDraftFirstCompliance, 'error');
      return;
    }
    setScanning(true);
    try {
      const res = await evaluateDraftCompliance({
        draftText: draft.content,
        format: draft.format,
        brandProfile,
        safetyGuardrails: agentConfig.skills.safetyGuardrails,
      });
      onUpdateCompliance(res);
      onNotify(`${t.notifyComplianceFinished} ${res.status}`, res.status === 'PASS' ? 'success' : 'info');
    } catch (err) {
      onNotify((err as Error).message, 'error');
    } finally {
      setScanning(false);
    }
  };

  const handleKeywords = async () => {
    if (!draft.content.trim()) {
      onNotify(t.writeDraftFirstKeywords, 'error');
      return;
    }
    setKeywordsLoading(true);
    try {
      const res = await extractKeywordSuggestions({
        draftText: draft.content,
        brandProfile,
        useSearchGrounding,
      });
      setKeywordData(res);
      onNotify(t.notifyKeywordsDone, 'success');
    } catch (err) {
      onNotify((err as Error).message, 'error');
    } finally {
      setKeywordsLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {t.pipelineTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {agentConfig.identityName} · {t.pipelineSubtitleSuffix}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onToggleHighThinking(!agentConfig.skills.highThinkingMode)}
          className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
            agentConfig.skills.highThinkingMode
              ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
          }`}
          title={t.highThinkingTooltip}
        >
          <Brain className="w-3.5 h-3.5" />
          <span>{t.highThinkingLabel}</span>
        </button>
      </div>

      {/* Segmented Agent Tabs */}
      <div className="p-2 bg-slate-50 dark:bg-slate-950 border-b border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-1">
        {(
          [
            { id: 'optimizer', label: t.tabOptimizer, Icon: Wand2 },
            { id: 'compliance', label: t.tabCompliance, Icon: ShieldCheck },
            { id: 'keywords', label: t.tabKeywords, Icon: Hash },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`py-2 px-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="p-4 space-y-4">
        {activeTab === 'optimizer' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {t.optimizerDesc}
              </p>
              <button
                type="button"
                onClick={handleOptimize}
                disabled={optimizing}
                style={{ backgroundColor: accentHex }}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60 flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {optimizing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{optimizing ? t.optimizingBtn : t.optimizeDraftBtn}</span>
              </button>
            </div>

            {variants.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                {t.optimizerEmpty}
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                {variants.map((v, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {v.style}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onApplyText(v.content);
                          onNotify(`"${v.style}" ${t.notifyAppliedVariation}`, 'success');
                        }}
                        className="text-xs font-semibold hover:underline cursor-pointer"
                        style={{ color: accentHex }}
                      >
                        {t.applyToDraftBtn}
                      </button>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                      {v.content}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{v.rationale}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'compliance' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {t.complianceDesc}
              </p>
              <button
                type="button"
                onClick={handleCompliance}
                disabled={scanning}
                style={{ backgroundColor: accentHex }}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60 flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {scanning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5" />
                )}
                <span>{scanning ? t.scanningBtn : t.runScanBtn}</span>
              </button>
            </div>

            {!compliance ? (
              <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                {t.complianceEmpty}
              </div>
            ) : (
              <div className="space-y-3">
                <div
                  className={`p-3 rounded-xl border flex items-start gap-2.5 ${
                    compliance.status === 'PASS'
                      ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                      : compliance.status === 'WARN'
                      ? 'border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                      : 'border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 text-red-900 dark:text-red-200'
                  }`}
                >
                  {compliance.status === 'PASS' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <div className="text-xs space-y-1">
                    <div className="font-semibold flex items-center gap-2">
                      <span>{t.statusPrefix} {compliance.status}</span>
                      <span aria-hidden="true">·</span>
                      <span>{t.sentimentPrefix} {compliance.sentiment}</span>
                    </div>
                    <p className="opacity-90 leading-relaxed">{compliance.summary}</p>
                  </div>
                </div>

                {compliance.flaggedTerms.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {t.flaggedPhrasesTitle}
                    </p>
                    {compliance.flaggedTerms.map((term, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-rose-600 dark:text-rose-400">
                            "{term.phrase}"
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              onApplyText(draft.content.replace(term.phrase, term.suggestion));
                              onNotify(t.notifyReplacedPhrase, 'success');
                            }}
                            className="text-blue-600 hover:underline font-medium cursor-pointer"
                          >
                            {t.useSuggestionPrefix} "{term.suggestion}"
                          </button>
                        </div>
                        <p className="text-slate-500 dark:text-slate-400">{term.reason}</p>
                      </div>
                    ))}
                  </div>
                )}

                {compliance.recommendations.length > 0 && (
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
                    {compliance.recommendations.map((rec, i) => (
                      <li key={i}>{rec}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'keywords' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useSearchGrounding}
                  onChange={(e) => setUseSearchGrounding(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>{t.useGoogleSearchTrends}</span>
              </label>
              <button
                type="button"
                onClick={handleKeywords}
                disabled={keywordsLoading}
                style={{ backgroundColor: accentHex }}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60 flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {keywordsLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Hash className="w-3.5 h-3.5" />
                )}
                <span>{keywordsLoading ? t.extractingBtn : t.extractTagsBtn}</span>
              </button>
            </div>

            {!keywordData ? (
              <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                {t.keywordsEmpty}
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    {t.clickHashtagInsert}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {keywordData.hashtags.map((tag, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => onAppendHashtag(tag.startsWith('#') ? tag : `#${tag}`)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-xs font-medium text-blue-600 dark:text-blue-400 cursor-pointer"
                      >
                        {tag.startsWith('#') ? tag : `#${tag}`}
                      </button>
                    ))}
                  </div>
                </div>

                {keywordData.trendingAngles.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t.trendingAnglesTitle}
                    </p>
                    {keywordData.trendingAngles.map((ang, i) => (
                      <p
                        key={i}
                        className="text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 p-2 rounded-lg"
                      >
                        {ang}
                      </p>
                    ))}
                  </div>
                )}

                {keywordData.sources.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t.groundingSourcesTitle}
                    </p>
                    <div className="space-y-1 max-h-28 overflow-y-auto">
                      {keywordData.sources.map((src, i) => (
                        <a
                          key={i}
                          href={src.uri}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 hover:underline truncate"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate">{src.title}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Latest Gemini 4 Hydrogen Media Analysis Callout (when available) */}
        {latestMediaAnalysis && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {t.latestMediaAnalysisTitle}
              </span>
              <button
                type="button"
                onClick={() => onApplyAnalysisToDraft(latestMediaAnalysis)}
                className="text-xs font-semibold hover:underline cursor-pointer"
                style={{ color: accentHex }}
              >
                {t.useRecommendedPrefix} ({formatLabel(latestMediaAnalysis.recommendedFormat).label})
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {latestMediaAnalysis.summary}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
