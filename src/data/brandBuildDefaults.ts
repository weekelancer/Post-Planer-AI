import { BrandKit } from '../types/marketing';
import {
  BRAND_AVATAR_DEFAULT,
  DEFAULT_BRAND_PROFILE,
  PRODUCT_FLATLAY_DEFAULT,
  PRODUCT_HERO_DEFAULT,
  PRODUCT_REEL_DEFAULT,
} from './defaults';

export const INITIAL_BRAND_KITS: BrandKit[] = [
  {
    id: 'kit_techtitans_main',
    profile: DEFAULT_BRAND_PROFILE,
    guidelines: {
      missionStatement:
        'Deliver verified, Dubai-imported business laptops, CCTV security systems, and reliable IT accessories in Rangpur with transparent specs, honest pricing, and trusted after-sales care.',
      storeAddress:
        'সমবায় কম্পিউটার মার্কেট, শপ নং ২০ & ২২, ২য় তলা (লিফট-২), স্টেশন রোড, রংপুর',
      contactPhone: '+880 1717-340640',
      doRules: [
        'Always include model name, processor, RAM, SSD, condition, price, warranty, and showroom address in product showcase posts.',
        'Blend product showcases with customer handovers, unboxing Reels, and tech tips rather than posting price-only catalogs.',
        'Confirm customer consent before publishing handover photos or testimonial videos.',
      ],
      dontRules: [
        'Never hide reconditioned vs. brand-new product condition or omit warranty duration.',
        'Avoid unverified performance claims or clickbait urgency phrases that trigger Meta compliance flags.',
        'Do not crop out brand contact details when sharing District-wise courier delivery updates.',
      ],
    },
    logos: [
      {
        id: 'logo_primary',
        label: 'Primary Showroom Avatar',
        variant: 'primary',
        imageUrl: BRAND_AVATAR_DEFAULT,
        wordmark: 'techTitans',
        usageNote: 'Facebook Page avatar, Story profile badge, and watermark anchor.',
      },
      {
        id: 'logo_dark_lockup',
        label: 'Dark Slate Wordmark Lockup',
        variant: 'dark',
        wordmark: 'techTitans',
        usageNote: 'Reels end-cards, video intros, and hardware spec graphics.',
      },
      {
        id: 'logo_monogram',
        label: 'Compact TT Monogram',
        variant: 'monogram',
        wordmark: 'TT',
        usageNote: 'Compact stickers, product tags, and carousel corner badges.',
      },
    ],
    colours: [
      { id: 'col_1', name: 'Deep Charcoal', hex: '#0F172A', role: 'Primary' },
      { id: 'col_2', name: 'Titan Electric Blue', hex: '#1877F2', role: 'Accent' },
      { id: 'col_3', name: 'Emerald Verified', hex: '#059669', role: 'Semantic' },
      { id: 'col_4', name: 'Signal Amber', hex: '#D97706', role: 'Semantic' },
      { id: 'col_5', name: 'Crisp Studio Paper', hex: '#F8FAFC', role: 'Surface' },
    ],
    fonts: [
      {
        id: 'font_display',
        role: 'Display',
        family: 'Plus Jakarta Sans',
        typographyPreset: 'jakarta',
        weights: 'SemiBold 600 · Bold 700',
        sampleLine: 'Dubai-Imported Business Laptops',
      },
      {
        id: 'font_body',
        role: 'Body',
        family: 'DM Sans',
        typographyPreset: 'dm_sans',
        weights: 'Regular 400 · Medium 500',
        sampleLine: 'Verified quality & after-sales warranty at Shop 20 & 22.',
      },
      {
        id: 'font_mono',
        role: 'Monospace',
        family: 'JetBrains Mono',
        weights: 'Medium 500 · Tabular Numerals',
        sampleLine: 'RYZEN 7 · 16GB RAM · 512GB SSD · ৳42,500',
      },
    ],
    stickers: [
      {
        id: 'stk_handover',
        title: 'Customer Handover Stamp',
        headline: 'HANDED OVER',
        subline: 'Verified Showroom Delivery · Rangpur',
        bgHex: '#0F172A',
        textHex: '#A3E635',
        targetFormat: 'stories',
      },
      {
        id: 'stk_dubai',
        title: 'Fresh Dubai Stock Tag',
        headline: 'FRESH DUBAI STOCK',
        subline: 'Grade-A Checked & Certified',
        bgHex: '#1877F2',
        textHex: '#FFFFFF',
        targetFormat: 'stories',
      },
      {
        id: 'stk_warranty',
        title: 'Warranty Shield',
        headline: '15-DAY REPLACE + 1 YR SERVICE',
        subline: 'Peace-of-Mind Support Guarantee',
        bgHex: '#059669',
        textHex: '#FFFFFF',
        targetFormat: 'photo',
      },
      {
        id: 'stk_offer',
        title: 'Flash Offer Callout',
        headline: 'SHOWROOM SPECIAL OFFER',
        subline: 'Call / WhatsApp +880 1717-340640',
        bgHex: '#D97706',
        textHex: '#FFFFFF',
        targetFormat: 'stories',
      },
    ],
    graphics: [
      {
        id: 'gfx_1',
        title: 'HP EliteBook 845 G8 — Ryzen 7 Showcase',
        categoryLabel: 'Product Showcase',
        aspectRatio: '4:3',
        imageUrl: PRODUCT_HERO_DEFAULT,
        captionHint:
          'HP EliteBook 845 G8 (AMD Ryzen 7 · 16GB RAM · 512GB SSD) — Dubai-imported mint condition at techTitans, Rangpur.',
      },
      {
        id: 'gfx_2',
        title: 'Showroom Laptop Collection Frame',
        categoryLabel: 'New Arrival Carousel',
        aspectRatio: '1:1',
        imageUrl: PRODUCT_REEL_DEFAULT,
        captionHint:
          'Fresh batch of HP, Dell & Lenovo executive laptops now ready for live inspection at Samabay Computer Market.',
      },
      {
        id: 'gfx_3',
        title: 'HP EliteBook 840 G7 — 10th Gen i5 Desk Shot',
        categoryLabel: 'Comparison & Review',
        aspectRatio: '4:3',
        imageUrl: PRODUCT_FLATLAY_DEFAULT,
        captionHint:
          'Lightweight aluminum chassis, 10th Gen Core i5, ideal for university & office productivity.',
      },
    ],
  },
  {
    id: 'kit_techtitans_b2b',
    profile: {
      ...DEFAULT_BRAND_PROFILE,
      brandName: 'techTitans CCTV & B2B',
      pageHandle: '@techTitans24 · Solutions',
      industry: 'CCTV Security, Office Networking & Bulk IT Supply',
      brandVoice: 'Consultative, technical, reliable B2B infrastructure partner',
      targetAudience:
        'Shops, offices, clinics, schools & warehouses across Rangpur Division needing CCTV and networking setup',
      defaultHashtags: ['#techTitans', '#CCTVRangpur', '#NetworkingSetup', '#OfficeIT', '#SecuritySolutions'],
      defaultProductPitch:
        'Complete HD/IP CCTV camera installation, dual-band Wi-Fi routers, switches, and office workstation supply across Rangpur Division with clean cabling and warranty support.',
      defaultVideoScript:
        'Securing your shop, office, or home in Rangpur? techTitans handles site inspection, IP/HD CCTV camera installation, mobile viewing setup, and ongoing technical support.',
    },
    guidelines: {
      missionStatement:
        'Provide turnkey CCTV surveillance, structured office networking, and multi-unit laptop procurement for businesses across Northern Bangladesh.',
      storeAddress:
        'সমবায় কম্পিউটার মার্কেট, শপ নং ২০ & ২২, ২য় তলা (লিফট-২), স্টেশন রোড, রংপুর',
      contactPhone: '+880 1717-340640',
      doRules: [
        'Show real daytime/night-vision clarity and clean installation details in CCTV posts.',
        'Break down package components (Camera count, DVR/NVR, HDD, Cable, Installation) clearly.',
      ],
      dontRules: [
        'Avoid vague "best quality" claims without resolution specs (e.g., 2MP/5MP ColorVu).',
        'Do not share private client security camera feed locations without explicit written permission.',
      ],
    },
    logos: [
      {
        id: 'b2b_logo_primary',
        label: 'techTitans Solutions Emblem',
        variant: 'primary',
        imageUrl: BRAND_AVATAR_DEFAULT,
        wordmark: 'techTitans B2B',
        usageNote: 'Used on corporate quotations, CCTV package posts, and B2B carousels.',
      },
    ],
    colours: [
      { id: 'b2b_col_1', name: 'Midnight Security', hex: '#0F172A', role: 'Primary' },
      { id: 'b2b_col_2', name: 'Indigo Network', hex: '#4F46E5', role: 'Accent' },
      { id: 'b2b_col_3', name: 'Emerald Link', hex: '#059669', role: 'Semantic' },
      { id: 'b2b_col_4', name: 'Cool Mist', hex: '#F1F5F9', role: 'Surface' },
    ],
    fonts: [
      {
        id: 'b2b_font_1',
        role: 'Display',
        family: 'Outfit',
        typographyPreset: 'outfit',
        weights: 'SemiBold 600 · Bold 700',
        sampleLine: '24/7 Smart CCTV & Office Networking',
      },
      {
        id: 'b2b_font_2',
        role: 'Body',
        family: 'DM Sans',
        typographyPreset: 'dm_sans',
        weights: 'Regular 400 · Medium 500',
        sampleLine: 'Complete installation with mobile remote view setup.',
      },
    ],
    stickers: [
      {
        id: 'b2b_stk_1',
        title: '4-Camera Package Stamp',
        headline: '4-CAM TURNKEY PACKAGE',
        subline: 'Installation + Mobile View Setup',
        bgHex: '#4F46E5',
        textHex: '#FFFFFF',
        targetFormat: 'carousel',
      },
    ],
    graphics: [
      {
        id: 'b2b_gfx_1',
        title: 'Office Workstation & Networking Lineup',
        categoryLabel: 'CCTV & Networking',
        aspectRatio: '1:1',
        imageUrl: PRODUCT_REEL_DEFAULT,
        captionHint: 'Turnkey office workstation and networking gear ready for deployment.',
      },
    ],
  },
];
