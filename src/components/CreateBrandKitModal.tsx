import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  FileText,
  ImagePlus,
  Loader2,
  MessageSquare,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { analyzeFacebookPage, buildBrandKitWithAi } from '../services/agentApi';
import { BRAND_AVATAR_DEFAULT, PRODUCT_HERO_DEFAULT } from '../data/defaults';
import { useLanguage } from '../i18n/LanguageContext';
import {
  BrandDocumentUploadInput,
  BrandImageUploadInput,
  BrandKit,
  GeneratedBrandKitDraft,
} from '../types/marketing';

interface CreateBrandKitModalProps {
  isOpen: boolean;
  accentHex: string;
  metaAccessToken?: string;
  onClose: () => void;
  onSaveBrandKit: (newKit: BrandKit) => void;
  onNotify: (msg: string, type?: 'info' | 'error' | 'success') => void;
}

type ReviewTab = 'overview' | 'audience' | 'messaging' | 'tone' | 'visual';

const MAX_DOCS = 6;
const MAX_IMAGES = 6;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function detectDocBadge(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'PDF';
  if (lower.endsWith('.docx')) return 'DOCX';
  if (lower.endsWith('.doc')) return 'DOC';
  if (lower.endsWith('.md')) return 'MD';
  if (lower.endsWith('.csv')) return 'CSV';
  return 'TXT';
}

function isSupportedDocument(file: File): boolean {
  const lower = file.name.toLowerCase();
  return (
    lower.endsWith('.pdf') ||
    lower.endsWith('.doc') ||
    lower.endsWith('.docx') ||
    lower.endsWith('.txt') ||
    lower.endsWith('.md') ||
    lower.endsWith('.csv') ||
    file.type === 'application/pdf' ||
    file.type === 'application/msword' ||
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    file.type.startsWith('text/')
  );
}

export const CreateBrandKitModal: React.FC<CreateBrandKitModalProps> = ({
  isOpen,
  accentHex,
  metaAccessToken,
  onClose,
  onSaveBrandKit,
  onNotify,
}) => {
  const { isBn, t } = useLanguage();
  const [step, setStep] = useState<'inputs' | 'review'>('inputs');
  const [reviewTab, setReviewTab] = useState<ReviewTab>('overview');

  // Step 1 inputs
  const [brandNameHint, setBrandNameHint] = useState('');
  const [facebookPageUrl, setFacebookPageUrl] = useState('');
  const [additionalDetails, setAdditionalDetails] = useState('');
  const [documents, setDocuments] = useState<BrandDocumentUploadInput[]>([]);
  const [images, setImages] = useState<BrandImageUploadInput[]>([]);
  const [generating, setGenerating] = useState(false);

  // Step 2 editable AI output
  const [draftKit, setDraftKit] = useState<GeneratedBrandKitDraft | null>(null);
  const [newValueInput, setNewValueInput] = useState('');
  const [newSegmentInput, setNewSegmentInput] = useState('');
  const [newMessageInput, setNewMessageInput] = useState('');
  const [newDoRule, setNewDoRule] = useState('');
  const [newDontRule, setNewDontRule] = useState('');

  const docInputRef = useRef<HTMLInputElement | null>(null);
  const imgInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleDocumentFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const nextDocs: BrandDocumentUploadInput[] = [];

    for (const file of Array.from(files)) {
      if (documents.length + nextDocs.length >= MAX_DOCS) {
        onNotify(
          isBn
            ? `প্রতিটি ব্র্যান্ড কিটে সর্বোচ্চ ${MAX_DOCS}টি ডকুমেন্ট যুক্ত করা যায়।`
            : `Maximum ${MAX_DOCS} documents can be attached per Brand Kit.`,
          'error'
        );
        break;
      }
      if (!isSupportedDocument(file)) {
        onNotify(
          isBn
            ? `"${file.name}" ফাইল ফরম্যাট সমর্থিত নয়। অনুমোদিত: PDF, DOC, DOCX, TXT, MD, CSV।`
            : `Unsupported document "${file.name}". Allowed: PDF, DOC, DOCX, TXT, MD, CSV.`,
          'error'
        );
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        onNotify(
          isBn ? `"${file.name}" ফাইলের আকার ১০ MB সীমার বেশি।` : `"${file.name}" exceeds the 10 MB limit.`,
          'error'
        );
        continue;
      }

      const lower = file.name.toLowerCase();
      const isPlainText =
        lower.endsWith('.txt') ||
        lower.endsWith('.md') ||
        lower.endsWith('.csv') ||
        file.type.startsWith('text/');

      if (isPlainText) {
        const textContent = await file.text();
        nextDocs.push({
          id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: file.type || 'text/plain',
          sizeBytes: file.size,
          textContent,
        });
      } else {
        const base64Data = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.readAsDataURL(file);
        });
        nextDocs.push({
          id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          base64Data,
        });
      }
    }

    if (nextDocs.length > 0) {
      setDocuments((prev) => [...prev, ...nextDocs]);
      onNotify(
        isBn ? `${nextDocs.length}টি ডকুমেন্ট যুক্ত করা হয়েছে।` : `Attached ${nextDocs.length} document(s).`,
        'success'
      );
    }
  };

  const handleImageFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const nextImgs: BrandImageUploadInput[] = [];

    for (const file of Array.from(files)) {
      if (images.length + nextImgs.length >= MAX_IMAGES) {
        onNotify(
          isBn
            ? `প্রতিটি ব্র্যান্ড কিটে সর্বোচ্চ ${MAX_IMAGES}টি ছবি যুক্ত করা যায়।`
            : `Maximum ${MAX_IMAGES} images can be attached per Brand Kit.`,
          'error'
        );
        break;
      }
      if (!file.type.startsWith('image/')) {
        onNotify(
          isBn ? `"${file.name}" একটি বৈধ ছবি ফাইল নয়।` : `"${file.name}" is not a supported image file.`,
          'error'
        );
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        onNotify(
          isBn ? `"${file.name}" ফাইলের আকার ১০ MB সীমার বেশি।` : `"${file.name}" exceeds the 10 MB limit.`,
          'error'
        );
        continue;
      }

      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });

      const lower = file.name.toLowerCase();
      const guessedRole: BrandImageUploadInput['role'] =
        lower.includes('logo') || lower.includes('icon') || lower.includes('mark')
          ? 'logo'
          : lower.includes('mood') || lower.includes('ref') || lower.includes('style')
            ? 'reference'
            : 'product';

      nextImgs.push({
        id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        mimeType: file.type || 'image/jpeg',
        sizeBytes: file.size,
        role: guessedRole,
        dataUrl,
      });
    }

    if (nextImgs.length > 0) {
      setImages((prev) => [...prev, ...nextImgs]);
      onNotify(
        isBn ? `${nextImgs.length}টি ভিজ্যুয়াল অ্যাসেট যুক্ত হয়েছে।` : `Attached ${nextImgs.length} visual asset(s).`,
        'success'
      );
    }
  };

  const handleGenerateWithAgent = async () => {
    const hasDocsOrImgsOrText =
      documents.length > 0 ||
      images.length > 0 ||
      additionalDetails.trim().length > 0 ||
      brandNameHint.trim().length > 0;

    if (!hasDocsOrImgsOrText && !facebookPageUrl.trim()) {
      onNotify(
        isBn
          ? 'অন্তত একটি ডকুমেন্ট বা ছবি আপলোড করুন, ব্র্যান্ডের বিবরণ লিখুন অথবা ফেসবুক পেজ লিংক দিন।'
          : 'Upload at least one document or image, write brand details, or paste a Facebook Page URL.',
        'error'
      );
      return;
    }

    setGenerating(true);
    try {
      let enrichedNotes = additionalDetails.trim();
      let imagesForAi = images;

      if (facebookPageUrl.trim()) {
        try {
          const { profile } = await analyzeFacebookPage(
            facebookPageUrl.trim(),
            metaAccessToken
          );
          const fbSummary = [
            profile.brandName ? `Facebook Page Name: ${profile.brandName}` : '',
            profile.industry ? `Facebook Category: ${profile.industry}` : '',
            profile.websiteUrl ? `Website: ${profile.websiteUrl}` : '',
            profile.defaultProductPitch ? `Page Bio/Pitch: ${profile.defaultProductPitch}` : '',
            profile.targetAudience ? `Audience: ${profile.targetAudience}` : '',
          ]
            .filter(Boolean)
            .join('\n');

          if (fbSummary) {
            enrichedNotes = `${enrichedNotes}\n\n[Retrieved from Facebook Page]\n${fbSummary}`.trim();
          }
          if (profile.avatarUrl && !imagesForAi.some((i) => i.role === 'logo')) {
            const fbLogo: BrandImageUploadInput = {
              id: `img_fb_logo_${Date.now()}`,
              name: `${profile.brandName || 'Facebook'} Avatar`,
              mimeType: 'image/jpeg',
              sizeBytes: 0,
              role: 'logo',
              dataUrl: profile.avatarUrl,
            };
            imagesForAi = [fbLogo, ...imagesForAi];
            setImages(imagesForAi);
          }
        } catch (fbErr) {
          if (!hasDocsOrImgsOrText) {
            throw fbErr;
          }
        }
      }

      const { generatedKit } = await buildBrandKitWithAi({
        brandNameHint: brandNameHint.trim() || undefined,
        facebookPageUrl: facebookPageUrl.trim() || undefined,
        additionalDetails: enrichedNotes || undefined,
        documents,
        images: imagesForAi,
      });

      setDraftKit(generatedKit);
      setStep('review');
      setReviewTab('overview');
      onNotify(
        isBn
          ? 'এআই ব্র্যান্ড এজেন্ট আপনার সাজানো ব্র্যান্ড কিট তৈরি করেছে। সেভ করার আগে নিচে পর্যালোচনা ও সম্পাদনা করুন।'
          : 'AI Brand Agent generated your structured Brand Kit. Review and edit below before saving.',
        'success'
      );
    } catch (err) {
      onNotify((err as Error).message, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleOpenManualReview = () => {
    const fallbackName = brandNameHint.trim() || 'New Brand Kit';
    const slug = fallbackName.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'newbrand';
    setDraftKit({
      brandOverview: {
        brandName: fallbackName,
        pageHandle: `@${slug}`,
        industry: 'Retail & Digital Commerce',
        websiteUrl: facebookPageUrl.trim(),
        missionStatement: additionalDetails.trim(),
        brandValues: ['Quality First', 'Transparent Pricing', 'Customer Trust'],
        storeAddress: '',
        contactPhone: '',
      },
      audience: {
        targetAudience: 'Digital-first customers seeking reliable products and support.',
        audienceSegments: ['Local Shoppers', 'Online Buyers'],
      },
      messaging: {
        defaultProductPitch: additionalDetails.trim() || `${fallbackName} delivers trusted products and attentive service.`,
        defaultVideoScript: `Discover ${fallbackName} — quality products, honest advice, and dependable after-sales care.`,
        keyMessages: ['Verified Quality', 'Trusted Service'],
        defaultHashtags: [`#${slug}`, '#BrandLaunch'],
      },
      toneOfVoice: {
        brandVoice: 'Clear, approachable, trustworthy',
        doRules: ['Lead with clear benefits and verified specs.'],
        dontRules: ['Avoid vague or unverified claims.'],
      },
      visualIdentity: {
        visualStyleSummary: 'Clean high-contrast layout with crisp typography and authentic product photography.',
        displayFont: 'Plus Jakarta Sans',
        bodyFont: 'DM Sans',
        colours: [
          { name: 'Primary Ink', hex: '#0F172A', role: 'Primary' },
          { name: 'Brand Accent', hex: '#1877F2', role: 'Accent' },
          { name: 'Clean Paper', hex: '#F8FAFC', role: 'Surface' },
        ],
        stickers: [
          {
            title: 'Featured Highlight',
            headline: 'NEW ARRIVAL',
            subline: fallbackName,
            bgHex: '#0F172A',
          },
        ],
      },
      extractedSourcesSummary: 'Manual setup template initialized.',
    });
    setStep('review');
    setReviewTab('overview');
  };

  const handleConfirmAndSave = () => {
    if (!draftKit) return;
    const logoImgs = images.filter((i) => i.role === 'logo');
    const graphicImgs = images.filter((i) => i.role !== 'logo');
    const primaryAvatar = logoImgs[0]?.dataUrl || graphicImgs[0]?.dataUrl || BRAND_AVATAR_DEFAULT;

    const newKit: BrandKit = {
      id: `kit_${Date.now()}`,
      profile: {
        facebookPageUrl: facebookPageUrl.trim(),
        brandName: draftKit.brandOverview.brandName.trim() || 'New Brand Kit',
        pageHandle: draftKit.brandOverview.pageHandle.trim() || '@brand',
        avatarUrl: primaryAvatar,
        verified: false,
        industry: draftKit.brandOverview.industry.trim(),
        brandVoice: draftKit.toneOfVoice.brandVoice.trim(),
        targetAudience: draftKit.audience.targetAudience.trim(),
        websiteUrl: draftKit.brandOverview.websiteUrl.trim(),
        defaultHashtags: draftKit.messaging.defaultHashtags,
        defaultProductPitch: draftKit.messaging.defaultProductPitch.trim(),
        defaultVideoScript: draftKit.messaging.defaultVideoScript.trim(),
      },
      guidelines: {
        missionStatement: draftKit.brandOverview.missionStatement.trim(),
        storeAddress: draftKit.brandOverview.storeAddress.trim(),
        contactPhone: draftKit.brandOverview.contactPhone.trim(),
        doRules: draftKit.toneOfVoice.doRules,
        dontRules: draftKit.toneOfVoice.dontRules,
        brandValues: draftKit.brandOverview.brandValues,
        audienceSegments: draftKit.audience.audienceSegments,
        keyMessages: draftKit.messaging.keyMessages,
        visualStyleSummary: draftKit.visualIdentity.visualStyleSummary.trim(),
      },
      logos: [
        ...(logoImgs.length > 0
          ? logoImgs.map((l, idx) => ({
              id: `logo_${Date.now()}_${idx}`,
              label: l.name.replace(/\.[^.]+$/, ''),
              variant: 'primary' as const,
              imageUrl: l.dataUrl,
              wordmark: draftKit.brandOverview.brandName,
              usageNote: 'Uploaded brand logo mark.',
            }))
          : [
              {
                id: `logo_default_${Date.now()}`,
                label: `${draftKit.brandOverview.brandName} Primary`,
                variant: 'primary' as const,
                imageUrl: primaryAvatar,
                wordmark: draftKit.brandOverview.brandName,
                usageNote: 'Primary Page avatar and header mark.',
              },
            ]),
        {
          id: `logo_wordmark_${Date.now()}`,
          label: `${draftKit.brandOverview.brandName} Dark Wordmark`,
          variant: 'dark',
          wordmark: draftKit.brandOverview.brandName,
          usageNote: 'Dark lockup for Reels end-cards and overlays.',
        },
      ],
      colours: draftKit.visualIdentity.colours.map((c, idx) => ({
        id: `col_${Date.now()}_${idx}`,
        name: c.name,
        hex: c.hex,
        role: c.role,
      })),
      fonts: [
        {
          id: `font_disp_${Date.now()}`,
          role: 'Display',
          family: draftKit.visualIdentity.displayFont,
          typographyPreset:
            draftKit.visualIdentity.displayFont === 'Outfit'
              ? 'outfit'
              : draftKit.visualIdentity.displayFont === 'DM Sans'
                ? 'dm_sans'
                : 'jakarta',
          weights: 'SemiBold 600 · Bold 700',
          sampleLine: draftKit.messaging.keyMessages[0] || draftKit.brandOverview.brandName,
        },
        {
          id: `font_body_${Date.now()}`,
          role: 'Body',
          family: draftKit.visualIdentity.bodyFont,
          typographyPreset:
            draftKit.visualIdentity.bodyFont === 'Plus Jakarta Sans' ? 'jakarta' : 'dm_sans',
          weights: 'Regular 400 · Medium 500',
          sampleLine: draftKit.brandOverview.missionStatement.slice(0, 80) || 'Brand body copy.',
        },
      ],
      stickers: draftKit.visualIdentity.stickers.map((s, idx) => ({
        id: `stk_${Date.now()}_${idx}`,
        title: s.title,
        headline: s.headline,
        subline: s.subline,
        bgHex: s.bgHex,
        textHex: '#FFFFFF',
        targetFormat: 'stories',
      })),
      graphics:
        graphicImgs.length > 0
          ? graphicImgs.map((g, idx) => ({
              id: `gfx_${Date.now()}_${idx}`,
              title: g.name.replace(/\.[^.]+$/, ''),
              categoryLabel: g.role === 'product' ? 'Product Photo' : 'Visual Reference',
              aspectRatio: '4:3',
              imageUrl: g.dataUrl,
              captionHint: draftKit.messaging.defaultProductPitch,
            }))
          : [
              {
                id: `gfx_fallback_${Date.now()}`,
                title: `${draftKit.brandOverview.brandName} Showcase Visual`,
                categoryLabel: 'Starter Asset',
                aspectRatio: '4:3',
                imageUrl: primaryAvatar || PRODUCT_HERO_DEFAULT,
                captionHint: draftKit.messaging.defaultProductPitch,
              },
            ],
    };

    onSaveBrandKit(newKit);
    // Reset modal cleanly for next use
    setStep('inputs');
    setBrandNameHint('');
    setFacebookPageUrl('');
    setAdditionalDetails('');
    setDocuments([]);
    setImages([]);
    setDraftKit(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create New Brand Kit with AI Agent"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-5"
    >
      <div className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Sparkles className="w-5 h-5 shrink-0" style={{ color: accentHex }} />
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                {step === 'inputs'
                  ? t.cbkStep1Title
                  : `${t.cbkStep2TitlePrefix} ${draftKit?.brandOverview.brandName || (isBn ? 'খসড়া' : 'Draft')}`}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {step === 'inputs'
                  ? t.cbkStep1Sub
                  : draftKit?.extractedSourcesSummary || (isBn ? 'সব অংশ দেখে প্রয়োজনে এডিট করে সেভ করুন।' : 'Review all generated sections, edit any field, then save.')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            aria-label={t.cancelBtn}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* STEP 1: DOCUMENT UPLOAD + IMAGE UPLOAD + ADDITIONAL TEXT */}
        {step === 'inputs' && (
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {/* Optional Quick Identifiers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t.cbkBrandNameOpt}
                </label>
                <input
                  type="text"
                  value={brandNameHint}
                  onChange={(e) => setBrandNameHint(e.target.value)}
                  placeholder="e.g. techTitans Gaming Studio"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t.cbkFbUrlOpt}
                </label>
                <input
                  type="url"
                  value={facebookPageUrl}
                  onChange={(e) => setFacebookPageUrl(e.target.value)}
                  placeholder="https://www.facebook.com/yourbrand/"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Dual Upload Grids */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Brand Documents Upload */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-slate-50/50 dark:bg-slate-950/40">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4" style={{ color: accentHex }} />
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {t.cbkDocsHeading}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {documents.length}/{MAX_DOCS} {t.cbkFilesUnit}
                  </span>
                </div>

                <input
                  ref={docInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx,.txt,.md,.csv,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                  onChange={(e) => {
                    handleDocumentFiles(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />

                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDocumentFiles(e.dataTransfer.files);
                  }}
                  className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 text-center space-y-2"
                >
                  <Upload className="w-5 h-5 mx-auto text-slate-400" />
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {t.cbkDropDocs}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {t.cbkSupportsDocs}
                  </p>
                  <button
                    type="button"
                    onClick={() => docInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    {t.cbkBrowseDocs}
                  </button>
                </div>

                {documents.length > 0 && (
                  <ul className="space-y-1.5 max-h-40 overflow-y-auto">
                    {documents.map((doc) => (
                      <li
                        key={doc.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <span className="font-mono text-[10px] font-bold text-slate-500 shrink-0">
                            {detectDocBadge(doc.name)}
                          </span>
                          <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                            {doc.name}
                          </span>
                          <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                            {formatBytes(doc.sizeBytes)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setDocuments((prev) => prev.filter((d) => d.id !== doc.id))
                          }
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                          aria-label={`Remove ${doc.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Brand Images & Visual References Upload */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-slate-50/50 dark:bg-slate-950/40">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ImagePlus className="w-4 h-4" style={{ color: accentHex }} />
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {t.cbkImgsHeading}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {images.length}/{MAX_IMAGES} {t.cbkImagesUnit}
                  </span>
                </div>

                <input
                  ref={imgInputRef}
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={(e) => {
                    handleImageFiles(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />

                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleImageFiles(e.dataTransfer.files);
                  }}
                  className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 text-center space-y-2"
                >
                  <ImagePlus className="w-5 h-5 mx-auto text-slate-400" />
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {t.cbkDropImgs}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {t.cbkSupportsImgs}
                  </p>
                  <button
                    type="button"
                    onClick={() => imgInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    {t.cbkBrowseImgs}
                  </button>
                </div>

                {images.length > 0 && (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {images.map((img) => (
                      <div
                        key={img.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <img
                            src={img.dataUrl}
                            alt={img.name}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-md object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                          <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                            {img.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <select
                            value={img.role}
                            onChange={(e) =>
                              setImages((prev) =>
                                prev.map((item) =>
                                  item.id === img.id
                                    ? { ...item, role: e.target.value as BrandImageUploadInput['role'] }
                                    : item
                                )
                              )
                            }
                            className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-[11px] font-medium"
                          >
                            <option value="logo">{t.cbkRoleLogo}</option>
                            <option value="product">{t.cbkRoleProduct}</option>
                            <option value="reference">{t.cbkRoleRef}</option>
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              setImages((prev) => prev.filter((item) => item.id !== img.id))
                            }
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            aria-label={`${t.removeAssetTitle} ${img.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Written Additional Brand Details */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="additional-brand-details"
                  className="text-xs font-bold text-slate-800 dark:text-slate-200"
                >
                  {t.cbkAdditionalLabel}
                </label>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {additionalDetails.length} {t.charsLabel}
                </span>
              </div>
              <textarea
                id="additional-brand-details"
                rows={5}
                value={additionalDetails}
                onChange={(e) => setAdditionalDetails(e.target.value)}
                placeholder={t.cbkAdditionalPlaceholder}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-3 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        )}

        {/* STEP 2: REVIEW & EDIT STRUCTURED GENERATED BRAND KIT */}
        {step === 'review' && draftKit && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Section Tabs */}
            <div className="px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center gap-1.5 overflow-x-auto shrink-0">
              {(
                [
                  { id: 'overview', label: t.cbkTabOverview, Icon: BookOpen },
                  { id: 'audience', label: t.cbkTabAudience, Icon: Users },
                  { id: 'messaging', label: t.cbkTabMessaging, Icon: MessageSquare },
                  { id: 'tone', label: t.cbkTabTone, Icon: FileText },
                  { id: 'visual', label: t.cbkTabVisual, Icon: Palette },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = reviewTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setReviewTab(id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'text-white shadow-sm'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    style={active ? { backgroundColor: accentHex } : undefined}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Editable Section Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {reviewTab === 'overview' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t.cbkBrandNameLabel}
                      </label>
                      <input
                        type="text"
                        value={draftKit.brandOverview.brandName}
                        onChange={(e) =>
                          setDraftKit({
                            ...draftKit,
                            brandOverview: {
                              ...draftKit.brandOverview,
                              brandName: e.target.value,
                            },
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t.cbkPageHandleLabel}
                      </label>
                      <input
                        type="text"
                        value={draftKit.brandOverview.pageHandle}
                        onChange={(e) =>
                          setDraftKit({
                            ...draftKit,
                            brandOverview: {
                              ...draftKit.brandOverview,
                              pageHandle: e.target.value,
                            },
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t.cbkIndustryLabel}
                      </label>
                      <input
                        type="text"
                        value={draftKit.brandOverview.industry}
                        onChange={(e) =>
                          setDraftKit({
                            ...draftKit,
                            brandOverview: {
                              ...draftKit.brandOverview,
                              industry: e.target.value,
                            },
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t.cbkWebsiteLabel}
                      </label>
                      <input
                        type="text"
                        value={draftKit.brandOverview.websiteUrl}
                        onChange={(e) =>
                          setDraftKit({
                            ...draftKit,
                            brandOverview: {
                              ...draftKit.brandOverview,
                              websiteUrl: e.target.value,
                            },
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t.storeAddressLabel}
                      </label>
                      <input
                        type="text"
                        value={draftKit.brandOverview.storeAddress}
                        onChange={(e) =>
                          setDraftKit({
                            ...draftKit,
                            brandOverview: {
                              ...draftKit.brandOverview,
                              storeAddress: e.target.value,
                            },
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t.contactPhoneLabel}
                      </label>
                      <input
                        type="text"
                        value={draftKit.brandOverview.contactPhone}
                        onChange={(e) =>
                          setDraftKit({
                            ...draftKit,
                            brandOverview: {
                              ...draftKit.brandOverview,
                              contactPhone: e.target.value,
                            },
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {t.cbkMissionLabel}
                    </label>
                    <textarea
                      rows={3}
                      value={draftKit.brandOverview.missionStatement}
                      onChange={(e) =>
                        setDraftKit({
                          ...draftKit,
                          brandOverview: {
                            ...draftKit.brandOverview,
                            missionStatement: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {t.cbkValuesLabel}
                    </label>
                    <div className="space-y-1.5">
                      {draftKit.brandOverview.brandValues.map((val, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={val}
                            onChange={(e) =>
                              setDraftKit({
                                ...draftKit,
                                brandOverview: {
                                  ...draftKit.brandOverview,
                                  brandValues: draftKit.brandOverview.brandValues.map((v, i) =>
                                    i === idx ? e.target.value : v
                                  ),
                                },
                              })
                            }
                            className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setDraftKit({
                                ...draftKit,
                                brandOverview: {
                                  ...draftKit.brandOverview,
                                  brandValues: draftKit.brandOverview.brandValues.filter(
                                    (_, i) => i !== idx
                                  ),
                                },
                              })
                            }
                            className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newValueInput}
                          onChange={(e) => setNewValueInput(e.target.value)}
                          placeholder={isBn ? 'ব্র্যান্ড মূল্যবোধ যোগ করুন...' : 'Add brand value...'}
                          className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newValueInput.trim()) return;
                            setDraftKit({
                              ...draftKit,
                              brandOverview: {
                                ...draftKit.brandOverview,
                                brandValues: [
                                  ...draftKit.brandOverview.brandValues,
                                  newValueInput.trim(),
                                ],
                              },
                            });
                            setNewValueInput('');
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

              {reviewTab === 'audience' && (
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {t.cbkSummaryAudienceLabel}
                    </label>
                    <textarea
                      rows={3}
                      value={draftKit.audience.targetAudience}
                      onChange={(e) =>
                        setDraftKit({
                          ...draftKit,
                          audience: { ...draftKit.audience, targetAudience: e.target.value },
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {t.cbkAudienceSegLabel}
                    </label>
                    <div className="space-y-1.5">
                      {draftKit.audience.audienceSegments.map((seg, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={seg}
                            onChange={(e) =>
                              setDraftKit({
                                ...draftKit,
                                audience: {
                                  ...draftKit.audience,
                                  audienceSegments: draftKit.audience.audienceSegments.map(
                                    (s, i) => (i === idx ? e.target.value : s)
                                  ),
                                },
                              })
                            }
                            className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setDraftKit({
                                ...draftKit,
                                audience: {
                                  ...draftKit.audience,
                                  audienceSegments: draftKit.audience.audienceSegments.filter(
                                    (_, i) => i !== idx
                                  ),
                                },
                              })
                            }
                            className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newSegmentInput}
                          onChange={(e) => setNewSegmentInput(e.target.value)}
                          placeholder={isBn ? 'গ্রাহক শ্রেণি যোগ করুন...' : 'Add audience segment...'}
                          className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newSegmentInput.trim()) return;
                            setDraftKit({
                              ...draftKit,
                              audience: {
                                ...draftKit.audience,
                                audienceSegments: [
                                  ...draftKit.audience.audienceSegments,
                                  newSegmentInput.trim(),
                                ],
                              },
                            });
                            setNewSegmentInput('');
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

              {reviewTab === 'messaging' && (
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {t.defaultPitchLabel}
                    </label>
                    <textarea
                      rows={3}
                      value={draftKit.messaging.defaultProductPitch}
                      onChange={(e) =>
                        setDraftKit({
                          ...draftKit,
                          messaging: {
                            ...draftKit.messaging,
                            defaultProductPitch: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {t.defaultScriptLabel}
                    </label>
                    <textarea
                      rows={3}
                      value={draftKit.messaging.defaultVideoScript}
                      onChange={(e) =>
                        setDraftKit({
                          ...draftKit,
                          messaging: {
                            ...draftKit.messaging,
                            defaultVideoScript: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {t.cbkHashtagsLabel}
                    </label>
                    <input
                      type="text"
                      value={draftKit.messaging.defaultHashtags.join(', ')}
                      onChange={(e) =>
                        setDraftKit({
                          ...draftKit,
                          messaging: {
                            ...draftKit.messaging,
                            defaultHashtags: e.target.value
                              .split(/[,\s]+/)
                              .map((t) => t.trim())
                              .filter(Boolean)
                              .map((t) => (t.startsWith('#') ? t : `#${t}`)),
                          },
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {t.cbkKeyMsgLabel}
                    </label>
                    <div className="space-y-1.5">
                      {draftKit.messaging.keyMessages.map((msg, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={msg}
                            onChange={(e) =>
                              setDraftKit({
                                ...draftKit,
                                messaging: {
                                  ...draftKit.messaging,
                                  keyMessages: draftKit.messaging.keyMessages.map((m, i) =>
                                    i === idx ? e.target.value : m
                                  ),
                                },
                              })
                            }
                            className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setDraftKit({
                                ...draftKit,
                                messaging: {
                                  ...draftKit.messaging,
                                  keyMessages: draftKit.messaging.keyMessages.filter(
                                    (_, i) => i !== idx
                                  ),
                                },
                              })
                            }
                            className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newMessageInput}
                          onChange={(e) => setNewMessageInput(e.target.value)}
                          placeholder={isBn ? 'মূল বার্তা যোগ করুন...' : 'Add key message...'}
                          className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newMessageInput.trim()) return;
                            setDraftKit({
                              ...draftKit,
                              messaging: {
                                ...draftKit.messaging,
                                keyMessages: [
                                  ...draftKit.messaging.keyMessages,
                                  newMessageInput.trim(),
                                ],
                              },
                            });
                            setNewMessageInput('');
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

              {reviewTab === 'tone' && (
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {t.cbkToneGuideLabel}
                    </label>
                    <input
                      type="text"
                      value={draftKit.toneOfVoice.brandVoice}
                      onChange={(e) =>
                        setDraftKit({
                          ...draftKit,
                          toneOfVoice: { ...draftKit.toneOfVoice, brandVoice: e.target.value },
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                      <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                        {t.cbkCommDosLabel}
                      </p>
                      <div className="space-y-1.5">
                        {draftKit.toneOfVoice.doRules.map((rule, idx) => (
                          <div key={idx} className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={rule}
                              onChange={(e) =>
                                setDraftKit({
                                  ...draftKit,
                                  toneOfVoice: {
                                    ...draftKit.toneOfVoice,
                                    doRules: draftKit.toneOfVoice.doRules.map((r, i) =>
                                      i === idx ? e.target.value : r
                                    ),
                                  },
                                })
                              }
                              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setDraftKit({
                                  ...draftKit,
                                  toneOfVoice: {
                                    ...draftKit.toneOfVoice,
                                    doRules: draftKit.toneOfVoice.doRules.filter(
                                      (_, i) => i !== idx
                                    ),
                                  },
                                })
                              }
                              className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={newDoRule}
                          onChange={(e) => setNewDoRule(e.target.value)}
                          placeholder={t.addDoPlaceholder}
                          className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newDoRule.trim()) return;
                            setDraftKit({
                              ...draftKit,
                              toneOfVoice: {
                                ...draftKit.toneOfVoice,
                                doRules: [...draftKit.toneOfVoice.doRules, newDoRule.trim()],
                              },
                            });
                            setNewDoRule('');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                        >
                          {t.addBtn}
                        </button>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                      <p className="text-xs font-bold text-rose-700 dark:text-rose-400">
                        {t.cbkCommDontsLabel}
                      </p>
                      <div className="space-y-1.5">
                        {draftKit.toneOfVoice.dontRules.map((rule, idx) => (
                          <div key={idx} className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={rule}
                              onChange={(e) =>
                                setDraftKit({
                                  ...draftKit,
                                  toneOfVoice: {
                                    ...draftKit.toneOfVoice,
                                    dontRules: draftKit.toneOfVoice.dontRules.map((r, i) =>
                                      i === idx ? e.target.value : r
                                    ),
                                  },
                                })
                              }
                              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setDraftKit({
                                  ...draftKit,
                                  toneOfVoice: {
                                    ...draftKit.toneOfVoice,
                                    dontRules: draftKit.toneOfVoice.dontRules.filter(
                                      (_, i) => i !== idx
                                    ),
                                  },
                                })
                              }
                              className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={newDontRule}
                          onChange={(e) => setNewDontRule(e.target.value)}
                          placeholder={t.addDontPlaceholder}
                          className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newDontRule.trim()) return;
                            setDraftKit({
                              ...draftKit,
                              toneOfVoice: {
                                ...draftKit.toneOfVoice,
                                dontRules: [...draftKit.toneOfVoice.dontRules, newDontRule.trim()],
                              },
                            });
                            setNewDontRule('');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                        >
                          {t.addBtn}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {reviewTab === 'visual' && (
                <div className="space-y-5">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {t.cbkVisualSummaryLabel}
                    </label>
                    <textarea
                      rows={2}
                      value={draftKit.visualIdentity.visualStyleSummary}
                      onChange={(e) =>
                        setDraftKit({
                          ...draftKit,
                          visualIdentity: {
                            ...draftKit.visualIdentity,
                            visualStyleSummary: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                    />
                  </div>

                  {/* Typography */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t.cbkDisplayFontLabel}
                      </label>
                      <select
                        value={draftKit.visualIdentity.displayFont}
                        onChange={(e) =>
                          setDraftKit({
                            ...draftKit,
                            visualIdentity: {
                              ...draftKit.visualIdentity,
                              displayFont: e.target.value as 'Plus Jakarta Sans' | 'Outfit' | 'DM Sans',
                            },
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                      >
                        <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                        <option value="Outfit">Outfit</option>
                        <option value="DM Sans">DM Sans</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t.cbkBodyFontLabel}
                      </label>
                      <select
                        value={draftKit.visualIdentity.bodyFont}
                        onChange={(e) =>
                          setDraftKit({
                            ...draftKit,
                            visualIdentity: {
                              ...draftKit.visualIdentity,
                              bodyFont: e.target.value as 'DM Sans' | 'Plus Jakarta Sans',
                            },
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                      >
                        <option value="DM Sans">DM Sans</option>
                        <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                      </select>
                    </div>
                  </div>

                  {/* Colour Palette */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t.cbkPaletteLabel}
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftKit({
                            ...draftKit,
                            visualIdentity: {
                              ...draftKit.visualIdentity,
                              colours: [
                                ...draftKit.visualIdentity.colours,
                                { name: 'New Swatch', hex: '#1877F2', role: 'Accent' },
                              ],
                            },
                          })
                        }
                        className="text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        style={{ color: accentHex }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{t.cbkAddColourLink}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {draftKit.visualIdentity.colours.map((col, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50"
                        >
                          <input
                            type="color"
                            value={col.hex}
                            onChange={(e) =>
                              setDraftKit({
                                ...draftKit,
                                visualIdentity: {
                                  ...draftKit.visualIdentity,
                                  colours: draftKit.visualIdentity.colours.map((c, i) =>
                                    i === idx ? { ...c, hex: e.target.value.toUpperCase() } : c
                                  ),
                                },
                              })
                            }
                            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0"
                          />
                          <input
                            type="text"
                            value={col.name}
                            onChange={(e) =>
                              setDraftKit({
                                ...draftKit,
                                visualIdentity: {
                                  ...draftKit.visualIdentity,
                                  colours: draftKit.visualIdentity.colours.map((c, i) =>
                                    i === idx ? { ...c, name: e.target.value } : c
                                  ),
                                },
                              })
                            }
                            className="flex-1 min-w-0 bg-transparent text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none"
                          />
                          <span className="text-[11px] font-mono text-slate-500 shrink-0 tabular-nums">
                            {col.hex}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftKit({
                                ...draftKit,
                                visualIdentity: {
                                  ...draftKit.visualIdentity,
                                  colours: draftKit.visualIdentity.colours.filter(
                                    (_, i) => i !== idx
                                  ),
                                },
                              })
                            }
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Stickers */}
                  {draftKit.visualIdentity.stickers.length > 0 && (
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t.cbkStickersLabel}
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {draftKit.visualIdentity.stickers.map((stk, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <input
                                type="text"
                                value={stk.headline}
                                onChange={(e) =>
                                  setDraftKit({
                                    ...draftKit,
                                    visualIdentity: {
                                      ...draftKit.visualIdentity,
                                      stickers: draftKit.visualIdentity.stickers.map((s, i) =>
                                        i === idx ? { ...s, headline: e.target.value } : s
                                      ),
                                    },
                                  })
                                }
                                style={{ backgroundColor: stk.bgHex }}
                                className="px-2.5 py-1 rounded-lg text-xs font-bold text-white flex-1 min-w-0"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftKit({
                                    ...draftKit,
                                    visualIdentity: {
                                      ...draftKit.visualIdentity,
                                      stickers: draftKit.visualIdentity.stickers.filter(
                                        (_, i) => i !== idx
                                      ),
                                    },
                                  })
                                }
                                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <input
                              type="text"
                              value={stk.subline}
                              onChange={(e) =>
                                setDraftKit({
                                  ...draftKit,
                                  visualIdentity: {
                                    ...draftKit.visualIdentity,
                                    stickers: draftKit.visualIdentity.stickers.map((s, i) =>
                                      i === idx ? { ...s, subline: e.target.value } : s
                                    ),
                                  },
                                })
                              }
                              className="w-full text-xs text-slate-600 dark:text-slate-300 bg-transparent focus:outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Uploaded Visual Assets Preview */}
                  {images.length > 0 && (
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t.cbkIncludedImgsLabel} ({images.length})
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {images.map((img) => (
                          <div
                            key={img.id}
                            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs"
                          >
                            <img
                              src={img.dataUrl}
                              alt={img.name}
                              referrerPolicy="no-referrer"
                              className="w-7 h-7 rounded object-cover"
                            />
                            <span className="max-w-[120px] truncate">{img.name}</span>
                            <span className="text-[10px] uppercase text-slate-400">{img.role}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-3 shrink-0">
          {step === 'inputs' ? (
            <>
              <button
                type="button"
                onClick={handleOpenManualReview}
                className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
              >
                {t.cbkSkipManual}
              </button>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="button"
                  onClick={handleGenerateWithAgent}
                  disabled={generating}
                  style={{ backgroundColor: accentHex }}
                  className="px-4 py-2 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 hover:opacity-90 cursor-pointer"
                >
                  {generating ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {generating ? t.cbkAnalyzingBtn : t.cbkGenerateBtn}
                  </span>
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setStep('inputs')}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t.cbkBackToInputs}</span>
              </button>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmAndSave}
                  style={{ backgroundColor: accentHex }}
                  className="px-4 py-2 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{t.cbkConfirmSave}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
