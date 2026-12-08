import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Layers,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { CORE_POST_CONTENT_FORMATS } from '../data/defaults';
import {
  POST_CONTENT_CATEGORIES,
  renderCategoryTemplateText,
} from '../data/postCategories';
import {
  PostCategoryCluster,
  PostCategoryTemplateVariant,
  PostContentCategory,
} from '../types/marketing';
import { useLanguage } from '../i18n/LanguageContext';

export interface ApplyCategoryTemplatePayload {
  category: PostContentCategory;
  variant: PostCategoryTemplateVariant;
  renderedBody: string;
  renderedPitch: string;
  renderedScript: string;
  renderedPollQuestion?: string;
  renderedPollOptions?: string[];
}

interface PostCategoriesModalProps {
  isOpen: boolean;
  initialCategoryId?: string;
  accentHex: string;
  onClose: () => void;
  onApplyToComposer: (payload: ApplyCategoryTemplatePayload) => void;
  onSendToStudio: (payload: ApplyCategoryTemplatePayload) => void;
}

type CategoryFilter = 'all' | 'top5' | PostCategoryCluster;

export const PostCategoriesModal: React.FC<PostCategoriesModalProps> = ({
  isOpen,
  initialCategoryId,
  accentHex,
  onClose,
  onApplyToComposer,
  onSendToStudio,
}) => {
  const { isBn, t, formatLabel } = useLanguage();
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [selectedId, setSelectedId] = useState<string>(
    initialCategoryId || POST_CONTENT_CATEGORIES[0].id
  );
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    POST_CONTENT_CATEGORIES[0].variants[0].id
  );
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});

  const selectedCategory = useMemo(
    () =>
      POST_CONTENT_CATEGORIES.find((c) => c.id === selectedId) ||
      POST_CONTENT_CATEGORIES[0],
    [selectedId]
  );

  // Sync when modal opens or selected category changes
  useEffect(() => {
    if (initialCategoryId && POST_CONTENT_CATEGORIES.some((c) => c.id === initialCategoryId)) {
      setSelectedId(initialCategoryId);
    }
  }, [initialCategoryId, isOpen]);

  useEffect(() => {
    const defaults: Record<string, string> = {};
    for (const f of selectedCategory.defaultFields) {
      defaults[f.key] = f.defaultValue;
    }
    setFieldValues(defaults);
    setSelectedVariantId(selectedCategory.variants[0]?.id || '');
  }, [selectedCategory]);

  const filteredCategories = useMemo(() => {
    if (filter === 'all') return POST_CONTENT_CATEGORIES;
    if (filter === 'top5') return POST_CONTENT_CATEGORIES.filter((c) => c.isTopFiveRecommended);
    return POST_CONTENT_CATEGORIES.filter((c) => c.cluster === filter);
  }, [filter]);

  const activeVariant = useMemo(
    () =>
      selectedCategory.variants.find((v) => v.id === selectedVariantId) ||
      selectedCategory.variants[0],
    [selectedCategory, selectedVariantId]
  );

  const renderedBody = useMemo(() => {
    const body = renderCategoryTemplateText(activeVariant.bodyTemplate, fieldValues);
    const missingTags = activeVariant.hashtags.filter((tag) => !body.includes(tag));
    return missingTags.length > 0 ? `${body}\n\n${missingTags.join(' ')}` : body;
  }, [activeVariant, fieldValues]);

  const renderedPitch = useMemo(
    () => renderCategoryTemplateText(activeVariant.pitchTemplate, fieldValues),
    [activeVariant, fieldValues]
  );

  const renderedScript = useMemo(
    () => renderCategoryTemplateText(activeVariant.scriptTemplate, fieldValues),
    [activeVariant, fieldValues]
  );

  if (!isOpen) return null;

  const buildPayload = (): ApplyCategoryTemplatePayload => ({
    category: selectedCategory,
    variant: activeVariant,
    renderedBody,
    renderedPitch,
    renderedScript,
    renderedPollQuestion: activeVariant.pollQuestion
      ? renderCategoryTemplateText(activeVariant.pollQuestion, fieldValues)
      : undefined,
    renderedPollOptions: activeVariant.pollOptions?.map((opt) =>
      renderCategoryTemplateText(opt, fieldValues)
    ),
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Post Content Categories and Templates"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-3 sm:p-5"
    >
      <div className="w-full max-w-5xl max-h-[92vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Layers className="w-5 h-5 shrink-0" style={{ color: accentHex }} />
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                {t.catModalTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {t.catModalSub}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            aria-label={t.cancelBtn}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="px-5 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center gap-2 overflow-x-auto shrink-0">
          {(
            [
              { id: 'all', label: t.filterAll12 },
              { id: 'top5', label: t.filterTop5 },
              { id: 'sales', label: t.filterSales },
              { id: 'trust', label: t.filterTrust },
              { id: 'education', label: t.filterEducation },
              { id: 'operations', label: t.filterOperations },
            ] as const
          ).map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                style={active ? { backgroundColor: accentHex } : undefined}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        {/* 2-Column Content Area */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left: Category List */}
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 overflow-y-auto max-h-56 lg:max-h-none p-3 space-y-2 bg-slate-50/40 dark:bg-slate-950/30">
            {filteredCategories.map((cat) => {
              const isSelected = cat.id === selectedCategory.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedId(cat.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30 shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                  style={isSelected ? { borderColor: accentHex } : undefined}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                          #{cat.order}
                        </span>
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {isBn ? cat.bnTitle : cat.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {isBn ? cat.title : cat.bnTitle}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      {cat.priority === 'Highest' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                          <Star className="w-2.5 h-2.5 fill-current" />
                          {t.highestPriorityBadge}
                        </span>
                      ) : cat.isTopFiveRecommended ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                          {t.top5Badge}
                        </span>
                      ) : null}
                      <span className="text-[10px] font-semibold text-slate-400">
                        {formatLabel(cat.recommendedFormat).label}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Category Details & Interactive Post Template Builder */}
          <div className="lg:col-span-7 overflow-y-auto p-5 space-y-5">
            {/* Category Purpose & Content Types */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {t.categoryOrderPrefix}{selectedCategory.order} · {t.recommendedFormatShort}{' '}
                    {formatLabel(activeVariant.format).label}
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    {isBn ? selectedCategory.bnTitle : selectedCategory.title}
                  </h3>
                </div>
                {selectedCategory.variants.length > 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedCategory.variants.map((variant) => (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => setSelectedVariantId(variant.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer border ${
                          activeVariant.id === variant.id
                            ? 'text-white border-transparent'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950'
                        }`}
                        style={
                          activeVariant.id === variant.id
                            ? { backgroundColor: accentHex }
                            : undefined
                        }
                      >
                        {variant.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <strong className="text-slate-900 dark:text-slate-100">{t.purposeLabel} </strong>
                {selectedCategory.purpose}
                {(() => {
                  const coreFmt = CORE_POST_CONTENT_FORMATS.find(
                    (f) => f.id === activeVariant.format
                  );
                  if (!coreFmt) return null;
                  return (
                    <span className="block mt-1.5 pt-1.5 border-t border-slate-200/80 dark:border-slate-800 text-[11px]">
                      <strong className="text-slate-900 dark:text-slate-100">
                        {t.recommendedFormatLabel} ({isBn ? coreFmt.bnTitle : coreFmt.title}):
                      </strong>{' '}
                      {coreFmt.descriptionBn}
                    </span>
                  );
                })()}
              </p>

              {/* Content Types & Required Elements */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <p className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    {t.contentSubtopicsHeading}
                  </p>
                  <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                    {selectedCategory.contentTypes.map((ct, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-blue-600 dark:text-blue-400">•</span>
                        <span>{ct}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <p className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    {t.requiredElementsHeading}
                  </p>
                  <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                    {selectedCategory.requiredElements.map((req, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{req}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {selectedCategory.guidelineNote && (
                <div className="p-3 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{selectedCategory.guidelineNote}</span>
                </div>
              )}
            </div>

            {/* Editable Template Variables */}
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4" style={{ color: accentHex }} />
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  {t.customizeFieldsHeading}
                </h4>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {selectedCategory.defaultFields.map((field) => {
                  const val = fieldValues[field.key] ?? '';
                  const isLong = field.defaultValue.length > 65 || field.defaultValue.includes('\n');
                  return (
                    <div
                      key={field.key}
                      className={`space-y-1 ${isLong ? 'sm:col-span-2' : ''}`}
                    >
                      <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        {field.label}
                      </label>
                      {isLong ? (
                        <textarea
                          rows={3}
                          value={val}
                          onChange={(e) =>
                            setFieldValues((p) => ({ ...p, [field.key]: e.target.value }))
                          }
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                        />
                      ) : (
                        <input
                          type="text"
                          value={val}
                          onChange={(e) =>
                            setFieldValues((p) => ({ ...p, [field.key]: e.target.value }))
                          }
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Live Rendered Post Template Preview */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {t.liveTemplatePreviewHeading}
                </span>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {renderedBody.length} {t.charsLabel}
                </span>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200">
                {renderedBody}
              </pre>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] text-slate-500 hidden sm:block">
            {t.catModalFooterHint}
          </p>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => onSendToStudio(buildPayload())}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" style={{ color: accentHex }} />
              <span>{t.sendToStudio9Btn}</span>
            </button>
            <button
              type="button"
              onClick={() => onApplyToComposer(buildPayload())}
              style={{ backgroundColor: accentHex }}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
            >
              {t.useTemplateComposerBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
