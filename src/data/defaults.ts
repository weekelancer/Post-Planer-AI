import {
  AgentConfig,
  BrandProfile,
  ConnectorSettings,
  CorePostFormatGuide,
  CustomizationSettings,
  PostDraft,
  PostFormat,
} from '../types/marketing';

export const BRAND_AVATAR_DEFAULT = '/src/assets/images/techtitans_avatar.jpg';
export const PRODUCT_HERO_DEFAULT = '/src/assets/images/techtitans_elitebook_845.jpg';
export const PRODUCT_REEL_DEFAULT = '/src/assets/images/techtitans_collection.jpg';
export const PRODUCT_FLATLAY_DEFAULT = '/src/assets/images/techtitans_elitebook_840.jpg';

export const DEFAULT_BRAND_PROFILE: BrandProfile = {
  facebookPageUrl: 'https://www.facebook.com/techTitans24/',
  brandName: 'techTitans',
  pageHandle: '@techTitans24',
  avatarUrl: BRAND_AVATAR_DEFAULT,
  verified: false,
  industry: 'Laptops, CCTV & IT Accessories Retail',
  brandVoice: 'Trustworthy, solution-driven, friendly tech specialist',
  targetAudience: 'Students, professionals, offices & businesses in Rangpur looking for reliable laptops and IT solutions',
  websiteUrl: 'https://www.facebook.com/techTitans24/',
  defaultHashtags: ['#techTitans', '#LaptopShop', '#BrandNewLaptop', '#ITAccessories', '#Rangpur'],
  defaultProductPitch:
    'Dubai-imported brand-new & reconditioned business laptops (HP EliteBook 845 G8 Ryzen 7, 840 G7 i5), CCTV cameras, smart gadgets, networking & IT accessories — Samabay Computer Market, Shop 20 & 22, Station Road, Rangpur. Call/WhatsApp: +880 1717-340640.',
  defaultVideoScript:
    'Looking for a reliable Dubai-imported business laptop or complete IT setup in Rangpur? Visit techTitans at Samabay Computer Market, Shop 20 & 22 — from HP EliteBook Ryzen 7 workstations to CCTV and networking gear, quality and trust come first.',
};

export const DEFAULT_AGENT_CONFIG: AgentConfig = {
  identityName: 'PulseCraft Strategist',
  systemPrompt:
    'Write crisp, human-sounding Facebook copy tailored to mobile thumb-stopping hooks. Prioritize specificity over hype.',
  creativityLevel: 65,
  skills: {
    toneShift: true,
    hashtagGenerator: true,
    safetyGuardrails: true,
    searchGrounding: true,
    highThinkingMode: false,
  },
};

export const DEFAULT_CONNECTORS: ConnectorSettings = {
  metaGraphVersion: 'v20.0',
  metaPageId: '',
  metaAccessToken: '',
  openAiKey: '',
  anthropicKey: '',
  webhookUrl: '',
  webhookVerifyToken: '',
  slackWebhookUrl: '',
};

export const DEFAULT_CUSTOMIZATION: CustomizationSettings = {
  density: 'comfortable',
  accent: 'facebook',
  typography: 'jakarta',
  theme: 'system',
  language: 'bn',
};

export interface BackgroundStyleOption {
  id: string;
  label: string;
  cssClass: string;
  textColorClass: string;
}

export const BACKGROUND_STYLES: BackgroundStyleOption[] = [
  {
    id: 'none',
    label: 'Plain',
    cssClass: 'bg-transparent',
    textColorClass: 'text-slate-900 dark:text-slate-100',
  },
  {
    id: 'ocean',
    label: 'Oceanic',
    cssClass: 'bg-gradient-to-br from-blue-600 via-blue-500 to-cyan-500',
    textColorClass: 'text-white',
  },
  {
    id: 'sunset',
    label: 'Coral Dusk',
    cssClass: 'bg-gradient-to-br from-rose-500 via-orange-500 to-amber-500',
    textColorClass: 'text-white',
  },
  {
    id: 'sage',
    label: 'Emerald Tech',
    cssClass: 'bg-gradient-to-br from-emerald-700 via-teal-600 to-emerald-500',
    textColorClass: 'text-white',
  },
  {
    id: 'obsidian',
    label: 'Obsidian',
    cssClass: 'bg-gradient-to-br from-slate-900 via-slate-800 to-zinc-900',
    textColorClass: 'text-white',
  },
  {
    id: 'plum',
    label: 'Velvet Plum',
    cssClass: 'bg-gradient-to-br from-indigo-700 via-violet-700 to-fuchsia-600',
    textColorClass: 'text-white',
  },
];

export const FEELING_ACTIVITY_OPTIONS = [
  'feeling excited',
  'celebrating a customer handover',
  'feeling grateful',
  'unboxing fresh stock',
  'feeling inspired',
  'testing a new laptop batch',
  'hosting a live Q&A',
  'showcasing IT gear',
];

export const POST_FORMAT_META: Array<{
  id: PostFormat;
  label: string;
  shortDesc: string;
}> = [
  { id: 'text', label: 'Text', shortDesc: 'Status or color card' },
  { id: 'photo', label: 'Photo', shortDesc: '1 to 4+ media grid' },
  { id: 'video', label: 'Video', shortDesc: '16:9 Feed video' },
  { id: 'reels', label: 'Reels', shortDesc: '9:16 Vertical short' },
  { id: 'live', label: 'Live', shortDesc: 'Broadcast rundown' },
  { id: 'stories', label: 'Stories', shortDesc: '9:16 Story frame' },
  { id: 'link', label: 'Link', shortDesc: 'OG card + CTA' },
  { id: 'carousel', label: 'Carousel', shortDesc: 'Swipeable cards' },
  { id: 'poll', label: 'Poll', shortDesc: 'Interactive vote' },
];

export const POST_CONTENT_FORMAT_STRATEGY_NOTE = {
  titleBn: 'পাঁচটি প্রধান ফরম্যাট',
  titleEn: '5 Core Post Content Formats',
  rationaleBn:
    'শুধু পণ্যের ছবি ও দাম পোস্ট করলে পেজটি অনেকটা সাধারণ অনলাইন দোকানের মতো দেখাবে। কিন্তু পণ্য, শিক্ষা, বাস্তব ক্রেতার অভিজ্ঞতা এবং ব্র্যান্ডের নিজস্ব গল্প একসঙ্গে তুলে ধরলে techTitans-এর আলাদা পরিচিতি তৈরি হবে।',
  rationaleEn:
    'Posting only product photos and prices makes a page feel like a generic online shop. Combining products, buyer education, real customer handovers, and your brand story establishes techTitans as a trusted authority.',
};

export const CORE_POST_CONTENT_FORMATS: CorePostFormatGuide[] = [
  {
    id: 'photo',
    title: 'Static Image Post',
    bnTitle: 'স্ট্যাটিক ইমেজ পোস্ট',
    descriptionBn: 'পণ্যের ছবি, দাম, স্পেসিফিকেশন ও অফার তুলে ধরার জন্য।',
    bestForTags: ['Product Photo', 'Price & Specs', 'Special Offers', 'Handover Snapshot'],
    linkedCategoryIds: [
      'product-showcase',
      'promotional-offer',
      'customer-reviews',
      'store-activity',
    ],
    contentMixPillar: 'পণ্য ও অফার (Products & Offers)',
  },
  {
    id: 'carousel',
    title: 'Carousel Post',
    bnTitle: 'ক্যারোসেল পোস্ট',
    descriptionBn: 'একাধিক পণ্য, তুলনা ও ধাপে ধাপে তথ্য উপস্থাপনের জন্য।',
    bestForTags: ['Multi-Product', 'Model Comparison', 'Step-by-Step Tips', 'CCTV Packages'],
    linkedCategoryIds: [
      'new-arrival',
      'product-comparison',
      'educational-tips',
      'cctv-networking',
    ],
    contentMixPillar: 'শিক্ষা ও তুলনা (Education & Comparison)',
  },
  {
    id: 'reels',
    title: 'Facebook Reels',
    bnTitle: 'ফেসবুক রিলস',
    descriptionBn: 'Unboxing, Demonstration, Store Tour ও Customer Handover-এর জন্য।',
    bestForTags: ['Unboxing', 'Live Demo', 'Store Tour', 'Customer Handover'],
    linkedCategoryIds: [
      'product-unboxing-demo',
      'customer-success-stories',
      'brand-awareness-trust',
    ],
    contentMixPillar: 'বাস্তব অভিজ্ঞতা ও গল্প (Experience & Brand Story)',
  },
  {
    id: 'stories',
    title: 'Facebook Stories',
    bnTitle: 'ফেসবুক স্টোরিজ',
    descriptionBn: 'Daily Updates, New Arrivals, Offers ও Poll-এর জন্য।',
    bestForTags: ['Daily Updates', 'New Arrivals', 'Flash Offers', 'Quick Poll'],
    linkedCategoryIds: [
      'new-arrival',
      'promotional-offer',
      'store-activity',
      'product-comparison',
    ],
    contentMixPillar: 'দৈনিক আপডেট (Daily Pulse)',
  },
  {
    id: 'video',
    title: 'Video Content',
    bnTitle: 'ভিডিও কনটেন্ট',
    descriptionBn: 'Product Review, Customer Feedback ও প্রযুক্তি বিষয়ক আলোচনা।',
    bestForTags: ['Product Review', 'Customer Feedback', 'Tech Discussion', 'FAQ Walkthrough'],
    linkedCategoryIds: [
      'product-unboxing-demo',
      'customer-reviews',
      'faq-customer-query',
      'educational-tips',
    ],
    contentMixPillar: 'রিভিউ ও প্রযুক্তি আলোচনা (Reviews & Tech Talks)',
  },
];

export const INITIAL_POST_DRAFT: PostDraft = {
  id: 'draft_1',
  format: 'photo',
  categoryId: 'product-showcase',
  categoryTitle: 'Product Showcase Posts',
  content:
    'HP EliteBook 845 G8 (AMD Ryzen 7 · 16GB RAM · 512GB SSD) — Dubai-imported business laptop handed over to a happy customer! Visit techTitans at Samabay Computer Market, Shop 20 & 22, Rangpur or call +880 1717-340640. #techTitans #LaptopShop #BrandNewLaptop #Rangpur',
  backgroundStyleId: 'none',
  feelingActivity: 'celebrating a customer handover',
  checkInLocation: 'Samabay Computer Market, Station Road, Rangpur',
  privacy: 'public',
  media: [
    {
      id: 'm_1',
      type: 'image',
      url: PRODUCT_HERO_DEFAULT,
      name: 'HP EliteBook 845 G8 Handover',
      mimeType: 'image/jpeg',
      aspectRatio: '4:3',
      source: 'preset',
    },
    {
      id: 'm_2',
      type: 'image',
      url: PRODUCT_REEL_DEFAULT,
      name: 'techTitans Laptop Collection',
      mimeType: 'image/jpeg',
      aspectRatio: '1:1',
      source: 'preset',
    },
    {
      id: 'm_3',
      type: 'image',
      url: PRODUCT_FLATLAY_DEFAULT,
      name: 'HP EliteBook 840 G7 i5',
      mimeType: 'image/jpeg',
      aspectRatio: '4:3',
      source: 'preset',
    },
  ],
  carouselCards: [
    {
      id: 'c_1',
      title: 'HP EliteBook 845 G8 — Ryzen 7',
      description: '16GB RAM, 512GB SSD — Dubai-imported executive workstation.',
      ctaLabel: 'Message Shop',
      url: 'https://www.facebook.com/techTitans24/',
      imageUrl: PRODUCT_HERO_DEFAULT,
    },
    {
      id: 'c_2',
      title: 'Brand-New & Reconditioned Laptops',
      description: 'Checked, verified & backed by trusted after-sales support.',
      ctaLabel: 'See Stock',
      url: 'https://www.facebook.com/techTitans24/',
      imageUrl: PRODUCT_REEL_DEFAULT,
    },
    {
      id: 'c_3',
      title: 'HP EliteBook 840 G7 — 10th Gen i5',
      description: '8GB RAM, 256GB SSD — ideal for campus, office & business.',
      ctaLabel: 'Call Now',
      url: 'https://www.facebook.com/techTitans24/',
      imageUrl: PRODUCT_FLATLAY_DEFAULT,
    },
  ],
  poll: {
    question: 'Which Dubai-imported laptop model are you looking for next?',
    options: ['HP EliteBook 845 G8 (Ryzen 7)', 'HP EliteBook 840 G7 (i5 10th Gen)', 'Budget Student Laptop + CCTV Bundle'],
    durationDays: 7,
  },
  linkPreview: {
    url: 'https://www.facebook.com/techTitans24/',
    domain: 'FACEBOOK.COM/TECHTITANS24',
    title: 'techTitans — Your Trusted Destination for Laptops & IT Solutions',
    description: 'Dubai-imported laptops, CCTV cameras, gadgets, networking & IT accessories at Samabay Computer Market, Rangpur.',
    ctaLabel: 'Message Page',
    imageUrl: PRODUCT_HERO_DEFAULT,
  },
  liveData: {
    title: 'Live Showroom Tour: Fresh Dubai-Imported HP EliteBook Stock',
    talkingPoints: [
      'Live spec & battery health check on HP EliteBook 845 G8 Ryzen 7',
      'Comparing 10th Gen Core i5 vs Ryzen 7 for university and office work',
      'CCTV camera & networking package pricing Q&A for Rangpur shops',
    ],
    pinnedComment: 'Call or WhatsApp +880 1717-340640 or visit Shop 20 & 22 (Lift-2), Samabay Computer Market.',
    streamKeyLabel: 'Showroom Stream A',
  },
  storyData: {
    headline: 'Fresh Dubai Stock In Now.',
    stickerText: 'Tap to Message techTitans',
    ctaLabel: 'View Stock',
    ctaUrl: 'https://www.facebook.com/techTitans24/',
  },
  pitchUsed: DEFAULT_BRAND_PROFILE.defaultProductPitch,
  scriptUsed: DEFAULT_BRAND_PROFILE.defaultVideoScript,
};

export const OPTIMAL_WINDOWS = [
  { label: 'Morning Commute Peak', time: '09:00', engagementLift: '+28% Reach' },
  { label: 'Midday Scroll Window', time: '12:30', engagementLift: '+34% Engagement' },
  { label: 'Evening Wind-Down', time: '18:30', engagementLift: '+41% Shares' },
];
