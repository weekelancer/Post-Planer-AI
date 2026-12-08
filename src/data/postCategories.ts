import { PostContentCategory } from '../types/marketing';

const TECHTITANS_FOOTER = `━━━━━━━━━━━━━━━━━━
📍 সমবায় কম্পিউটার মার্কেট, শপ নং ২০ & ২২, ২য় তলা (লিফট-২), সমবায় ব্যাংক শপিং কমপ্লেক্স, স্টেশন রোড, রংপুর।
☎️ ০১৭১৭৩৪০৬৪০ (কল অথবা হোয়াটসঅ্যাপ)`;

export const POST_CONTENT_CATEGORIES: PostContentCategory[] = [
  {
    id: 'product-showcase',
    order: 1,
    title: 'Product Showcase Posts',
    shortLabel: 'Product Showcase',
    bnTitle: 'প্রোডাক্ট শোকেস ও এক্সেসরিজ পোস্ট',
    cluster: 'sales',
    priority: 'Highest',
    isTopFiveRecommended: true,
    purpose: 'পণ্যের পরিচিতি দেওয়া এবং সরাসরি বিক্রয় বাড়ানো (নতুন/রি-কন্ডিশন ল্যাপটপ, ডেক্সটপ, সিসিটিভি, গ্যাজেট ও নেটওয়ার্কিং)।',
    contentTypes: [
      'Brand New Laptop Showcase',
      'Reconditioned Laptop Showcase',
      'Desktop Computer Showcase',
      'CCTV Camera Showcase',
      'Gadget & Accessories Showcase',
      'Networking Equipment Showcase',
      'Office Equipment Showcase',
    ],
    requiredElements: [
      'Product Name & Model',
      'Processor, RAM, SSD, Display',
      'Product Condition',
      'Price',
      'Warranty (যদি প্রযোজ্য হয়)',
      'Contact Information',
    ],
    recommendedFormat: 'photo',
    defaultFields: [
      { key: 'model', label: 'Product Name & Model', defaultValue: 'HP EliteBook 845 G8' },
      { key: 'specs', label: 'Processor / RAM / SSD / Display', defaultValue: 'AMD Ryzen 7 · 16GB RAM · 512GB SSD · 14" FHD IPS' },
      { key: 'condition', label: 'Condition', defaultValue: 'Dubai Imported (Mint Reconditioned)' },
      { key: 'price', label: 'Price', defaultValue: '৳ ৪২,৫০০ (বিশেষ মূল্যে)' },
      { key: 'warranty', label: 'Warranty', defaultValue: '১৫ দিনের রিপ্লেসমেন্ট + ১ বছরের সার্ভিস ওয়ারেন্টি' },
    ],
    variants: [
      {
        id: 'laptop-showcase',
        label: 'Laptop Showcase (Brand New / Reconditioned)',
        format: 'photo',
        feelingActivity: 'showcasing IT gear',
        hashtags: ['#techTitans', '#LaptopShop', '#ForeignUsedLaptop', '#BrandNewLaptop', '#Rangpur'],
        bodyTemplate: `🔥 প্রফেশনাল পারফরম্যান্স ও স্টাইলিশ ডিজাইনে {{model}} এখন স্টকে!

💻 মডেল: {{model}}
⚡ কনফিগারেশন: {{specs}}
✨ কন্ডিশন: {{condition}}
💰 মূল্য: {{price}}
🛡️ ওয়ারেন্টি: {{warranty}}

✔️ অফিস, ফ্রিল্যান্সিং ও ইউনিভার্সিটির কাজের জন্য সেরা পছন্দ। আজই শোরুমে এসে হাতে দেখে নিশ্চিত হয়ে নিন।

${TECHTITANS_FOOTER}`,
        pitchTemplate:
          '{{model}} ({{specs}}) — {{condition}}, priced at {{price}} with {{warranty}}. Available at techTitans, Samabay Computer Market, Rangpur.',
        scriptTemplate:
          'Looking for {{model}}? With {{specs}} and {{warranty}}, this {{condition}} laptop is ready at techTitans, Rangpur for {{price}}.',
      },
      {
        id: 'gadget-accessories-showcase',
        label: 'Gadget & Accessories Showcase',
        format: 'carousel',
        feelingActivity: 'unboxing fresh stock',
        hashtags: ['#techTitans', '#Gadgets', '#ITAccessories', '#LaptopAccessories', '#Rangpur'],
        bodyTemplate: `🎧 আপনার ল্যাপটপ বা ডেস্কটপের অভিজ্ঞতা আরও স্মার্ট করতে techTitans-এ পাচ্ছেন অরিজিনাল গ্যাজেট ও এক্সেসরিজ!

🔌 প্রোডাক্ট: {{model}}
⚙️ ফিচার: {{specs}}
✨ কন্ডিশন: {{condition}}
💰 মূল্য: {{price}}
🛡️ ওয়ারেন্টি: {{warranty}}

🔹 ওয়্যারলেস মাউস ও মেকানিক্যাল কিবোর্ড
🔹 স্টুডিও হেডফোন ও ওয়েবক্যাম
🔹 ডুয়াল-ব্যান্ড রাউটার, SSD, ও টাইপ-সি হাব

${TECHTITANS_FOOTER}`,
        pitchTemplate:
          'Original gadgets and IT accessories including {{model}} ({{specs}}) at {{price}} with {{warranty}} from techTitans.',
        scriptTemplate:
          'Upgrade your daily setup with {{model}} at techTitans! Original quality, {{warranty}}, and available today for {{price}}.',
      },
    ],
  },
  {
    id: 'new-arrival',
    order: 2,
    title: 'New Arrival Posts',
    shortLabel: 'New Arrival',
    bnTitle: 'নতুন পণ্য আগমন (New Stock)',
    cluster: 'sales',
    priority: 'Top 5 Priority',
    isTopFiveRecommended: true,
    purpose: 'নতুন পণ্য আসার খবর জানিয়ে নিয়মিত ক্রেতাদের আগ্রহ ও শোরুম ভিজিট তৈরি করা।',
    contentTypes: [
      'নতুন ল্যাপটপ কালেকশন',
      'নতুন Gadget Arrival',
      'নতুন CCTV Collection',
      'নতুন IT Accessories',
      'নতুন ব্র্যান্ড বা মডেল সংযোজন',
    ],
    requiredElements: [
      'Headline Highlight',
      'Key Models / Categories',
      'Stock Availability',
      'Contact & Location',
    ],
    recommendedFormat: 'carousel',
    defaultFields: [
      { key: 'headline', label: 'Arrival Headline', defaultValue: 'techTitans-এ চলে এসেছে নতুন Laptop Collection!' },
      { key: 'highlights', label: 'Featured Arrivals', defaultValue: 'HP EliteBook 845 G8 (Ryzen 7), Dell Latitude 7420 (i7 11th Gen), Lenovo ThinkPad T14' },
      { key: 'origin', label: 'Stock Source & Condition', defaultValue: 'দুবাই থেকে সরাসরি ইম্পোর্টেড ফ্রেশ গ্রেড-A স্টক' },
    ],
    variants: [
      {
        id: 'new-laptop-collection',
        label: 'New Laptop & IT Collection',
        format: 'carousel',
        feelingActivity: 'unboxing fresh stock',
        hashtags: ['#techTitans', '#NewArrival', '#LaptopCollection', '#DubaiImported', '#Rangpur'],
        bodyTemplate: `✨ {{headline}}

🔥 {{origin}} এখন আমাদের শোরুমে!
💻 স্টকে যুক্ত হয়েছে: {{highlights}}

✅ প্রতিটি ল্যাপটপে পাচ্ছেন:
🔹 ব্র্যান্ড নিউ ও ফ্রেশ রি-কন্ডিশন অপশন
🔹 পূর্ণাঙ্গ হার্ডওয়্যার ও ব্যাটারি হেলথ চেক
🔹 সাশ্রয়ী মূল্য ও নির্ভরযোগ্য ওয়ারেন্টি সাপোর্ট

⏳ সীমিত স্টক—আপনার পছন্দের মডেলটি বুক করতে আজই ইনবক্স বা কল করুন!

${TECHTITANS_FOOTER}`,
        pitchTemplate:
          '{{headline}} Fresh arrival featuring {{highlights}} ({{origin}}) now available in limited stock at techTitans.',
        scriptTemplate:
          '{{headline}} Check out our fresh shipment of {{highlights}} at Samabay Computer Market, Rangpur before top units sell out!',
      },
    ],
  },
  {
    id: 'customer-success-stories',
    order: 3,
    title: 'Customer Success Stories',
    shortLabel: 'Delivery Story',
    bnTitle: 'ক্রেতার সাফল্য ও ডেলিভারি স্টোরি',
    cluster: 'trust',
    priority: 'Top 5 Priority',
    isTopFiveRecommended: true,
    purpose: 'বাস্তব ক্রেতাদের অভিজ্ঞতা ও ডেলিভারি মুহূর্ত তুলে ধরে স্থানীয় ক্রেতাদের আস্থা তৈরি করা।',
    contentTypes: [
      'Customer Product Handover',
      'Customer Purchase Moments',
      'District-wise Customer Stories',
      'Returning Customer Stories',
      'Corporate & Institutional Deliveries',
    ],
    requiredElements: [
      'Customer Name / Role (with permission)',
      'District / Area',
      'Purchased Model',
      'Thank You Note & Contact',
    ],
    guidelineNote: 'ক্রেতার ছবি ও পরিচয় প্রকাশের আগে অবশ্যই ক্রেতার অনুমতি নিতে হবে।',
    recommendedFormat: 'photo',
    defaultFields: [
      { key: 'customer', label: 'Customer Name / Profession', defaultValue: 'শাহীন স্যার (কম্পিউটার অপারেটর, বেগম রোকেয়া বিশ্ববিদ্যালয়)' },
      { key: 'district', label: 'Area / District', defaultValue: 'রংপুর সদর' },
      { key: 'model', label: 'Delivered Product', defaultValue: 'HP EliteBook 840 G7 (Core i5 10th Gen, 8GB RAM, 256GB SSD)' },
    ],
    variants: [
      {
        id: 'customer-handover',
        label: 'Showroom Product Handover',
        format: 'photo',
        feelingActivity: 'celebrating a customer handover',
        hashtags: ['#techTitans', '#CustomerStory', '#TrustedShop', '#Rangpur', '#YourTrustedDestination'],
        bodyTemplate: `❤️ আস্থা ও ভালোবাসার আরেকটি সুন্দর মুহূর্ত — techTitans!

🎉 {{district}} থেকে {{customer}} আজ techTitans-এর প্রতি আস্থা রেখে সংগ্রহ করে নিলেন তাঁর পছন্দের {{model}}।

🙏 আমাদের প্রতি বিশ্বাস রাখার জন্য আন্তরিক ধন্যবাদ। প্রতিটি বিক্রয় আমাদের কাছে একটি নতুন সম্পর্কের শুরু।

✔️ আপনিও নিশ্চিন্তে আপনার কাজের উপযোগী ল্যাপটপ নিতে আজই ভিজিট করুন আমাদের শোরুমে।

${TECHTITANS_FOOTER}`,
        pitchTemplate:
          'Customer handover story: {{customer}} from {{district}} chose {{model}} at techTitans for trusted quality and after-sales care.',
        scriptTemplate:
          'Another happy handover at techTitans! {{customer}} from {{district}} picked up the {{model}} today. Thank you for trusting us!',
      },
      {
        id: 'district-delivery-story',
        label: 'District-wise / Out-of-Rangpur Delivery',
        format: 'photo',
        feelingActivity: 'feeling grateful',
        hashtags: ['#techTitans', '#NationwideTrust', '#LaptopDelivery', '#Rangpur'],
        bodyTemplate: `🚚 রংপুরের বাইরে থেকেও techTitans-এর প্রতি আস্থা রেখে নিজের পছন্দের ল্যাপটপটি সংগ্রহ করলেন আমাদের সম্মানিত একজন ক্রেতা!

👤 ক্রেতা: {{customer}} ({{district}})
💻 মডেল: {{model}}

☑️ নিখুঁত কোয়ালিটি চেক, ভিডিও ভেরিফিকেশন ও নিরাপদ প্যাকেজিংয়ে আমরা পৌঁছে দিচ্ছি আপনার হাতে সেরা পণ্য।

${TECHTITANS_FOOTER}`,
        pitchTemplate:
          'Out-of-district customer trust story: {{customer}} in {{district}} received {{model}} from techTitans with full video verification.',
        scriptTemplate:
          'Trust knows no distance—{{customer}} from {{district}} ordered the {{model}} from techTitans with full live inspection!',
      },
    ],
  },
  {
    id: 'product-comparison',
    order: 4,
    title: 'Product Comparison Posts',
    shortLabel: 'Comparison',
    bnTitle: 'প্রোডাক্ট কম্পারিজন পোস্ট',
    cluster: 'education',
    priority: 'Standard',
    isTopFiveRecommended: false,
    purpose: 'দুটি ল্যাপটপ বা কনফিগারেশনের প্রসেসর, পারফরম্যান্স, মূল্য ও ব্যবহারভিত্তিক তুলনা দিয়ে ক্রেতাকে সঠিক পণ্য বেছে নিতে সাহায্য করা।',
    contentTypes: [
      'Core i5 vs Core i7',
      '8GB RAM vs 16GB RAM',
      'SSD vs HDD',
      'Brand New vs Reconditioned Laptop',
      'Business Laptop vs Gaming Laptop',
      'Different Laptop Model Comparison',
    ],
    requiredElements: [
      'Option A vs Option B Specs',
      'Use-Case Recommendation',
      'Price / Value Difference',
      'Audience Poll or Inquiry CTA',
    ],
    recommendedFormat: 'poll',
    defaultFields: [
      { key: 'optionA', label: 'Option A', defaultValue: 'Intel Core i5 (10th/11th Gen) + 8GB RAM' },
      { key: 'optionB', label: 'Option B', defaultValue: 'AMD Ryzen 7 / Core i7 + 16GB RAM' },
      { key: 'bestForA', label: 'Best For Option A', defaultValue: 'অফিস, ক্লাস, ব্রাউজিং ও স্টুডেন্ট বাজেট' },
      { key: 'bestForB', label: 'Best For Option B', defaultValue: 'ভিডিও এডিটিং, কোডিং, মাল্টিটাস্কিং ও ফ্রিল্যান্সিং' },
    ],
    variants: [
      {
        id: 'specs-comparison',
        label: 'CPU / RAM / Model Comparison + Poll',
        format: 'poll',
        feelingActivity: 'testing a new laptop batch',
        hashtags: ['#techTitans', '#LaptopComparison', '#TechGuide', '#LaptopBuyingGuide', '#Rangpur'],
        bodyTemplate: `⚖️ কোনটি আপনার কাজের জন্য সেরা? — সঠিক সিদ্ধান্ত নিন techTitans-এর সাথে!

🔹 অপশন ১: {{optionA}}
👉 উপযোগী: {{bestForA}}

🔸 অপশন ২: {{optionB}}
👉 উপযোগী: {{bestForB}}

💡 টিপস: শুধু দাম নয়, আপনার প্রতিদিনের সফটওয়্যার ও কাজের ধরন অনুযায়ী প্রসেসর ও RAM বেছে নেওয়াই বুদ্ধিমানের কাজ।

👇 আপনার প্রয়োজন অনুযায়ী কোনটি বেছে নেবেন? কমেন্ট বা ভোটে জানান!

${TECHTITANS_FOOTER}`,
        pitchTemplate:
          'Side-by-side comparison between {{optionA}} ({{bestForA}}) and {{optionB}} ({{bestForB}}) to help buyers choose confidently at techTitans.',
        scriptTemplate:
          'Confused between {{optionA}} and {{optionB}}? Choose {{optionA}} for {{bestForA}}, or step up to {{optionB}} for {{bestForB}}!',
        pollQuestion: 'আপনার কাজের জন্য কোন কনফিগারেশনটি বেশি পছন্দ?',
        pollOptions: ['{{optionA}}', '{{optionB}}', 'বাজেট অনুযায়ী পরামর্শ চাই'],
      },
    ],
  },
  {
    id: 'educational-tech-tips',
    order: 5,
    title: 'Educational & Technology Tips',
    shortLabel: 'Tech Tips',
    bnTitle: 'টেক টিপস ও কেনার গাইড',
    cluster: 'education',
    priority: 'Top 5 Priority',
    isTopFiveRecommended: true,
    purpose: 'প্রযুক্তি বিষয়ে জ্ঞান শেয়ার করে ব্র্যান্ডের বিশ্বাসযোগ্যতা ও ক্রেতাদের আস্থা বাড়ানো।',
    contentTypes: [
      'Laptop Buying Guide',
      'Laptop Maintenance Tips',
      'Computer Performance Tips',
      'Windows Tips & Tricks',
      'Battery Care Tips',
      'SSD Upgrade Benefits',
      'CCTV Buying Guide',
      'Networking Tips',
    ],
    requiredElements: [
      'Clear Actionable Hook',
      '3-5 Numbered Checklist Points',
      'Helpful Brand CTA',
    ],
    recommendedFormat: 'text',
    defaultFields: [
      { key: 'topic', label: 'Tip Headline', defaultValue: 'ল্যাপটপ কেনার আগে যে ৫টি বিষয় অবশ্যই দেখে নেবেন!' },
      { key: 'tipsList', label: 'Key Tips Summary', defaultValue: '১. প্রসেসরের জেনারেশন\n২. SSD ও RAM আপগ্রেড সুবিধা\n৩. ব্যাটারি ব্যাকআপ ও সাইকেল কাউন্ট\n৪. ডিসপ্লে ও কিবোর্ড টেস্ট\n৫. বিশ্বস্ত শোরুম ও ওয়ারেন্টি সাপোর্ট' },
    ],
    variants: [
      {
        id: 'buying-guide-tips',
        label: '5-Point Buying & Maintenance Guide',
        format: 'carousel',
        feelingActivity: 'feeling inspired',
        hashtags: ['#techTitans', '#TechTips', '#LaptopBuyingGuide', '#SSDUpgarde', '#Rangpur'],
        bodyTemplate: `💡 {{topic}}

নতুন হোক বা রি-কন্ডিশন—ল্যাপটপ কেনার সময় সঠিক সিদ্ধান্ত নিতে নিচের বিষয়গুলো যাচাই করে নিন:

{{tipsList}}

📌 পোস্টটি সেভ করে রাখুন, ল্যাপটপ কেনার সময় কাজে লাগবে! যেকোনো টেকনিক্যাল পরামর্শের জন্য আমাদের মেসেজ করতে পারেন।

${TECHTITANS_FOOTER}`,
        pitchTemplate:
          'Educational guide: "{{topic}}" covering processor generation, SSD/RAM upgradability, battery health, display test, and trusted warranty.',
        scriptTemplate:
          '{{topic}} Here are 5 quick checks before buying any laptop: processor gen, SSD & RAM slots, battery health, display & ports, and real warranty!',
      },
    ],
  },
  {
    id: 'promotional-offers',
    order: 6,
    title: 'Promotional & Offer Posts',
    shortLabel: 'Offers & Deals',
    bnTitle: 'অফার ও ক্যাম্পেইন পোস্ট',
    cluster: 'sales',
    priority: 'Standard',
    isTopFiveRecommended: false,
    purpose: 'বিক্রয় বৃদ্ধি এবং মৌসুমি বা উৎসবভিত্তিক ক্যাম্পেইনে ক্রেতাদের আকৃষ্ট করা।',
    contentTypes: [
      'Seasonal Offers (Great Winter Festival)',
      'Festival Campaigns (Eid Technology Offers)',
      'New Year Deals',
      'Back to School Offers',
      'Special Discounts & Bundle Offers',
      'Gift with Purchase',
      'Limited-Time & Free Delivery Campaigns',
    ],
    requiredElements: [
      'Campaign Name',
      'Discount / Gift Details',
      'Applicable Products',
      'Offer Validity & Terms',
    ],
    guidelineNote: 'প্রতিটি অফারের শর্ত, মেয়াদ ও প্রযোজ্য পণ্য পরিষ্কারভাবে উল্লেখ করতে হবে।',
    recommendedFormat: 'photo',
    defaultFields: [
      { key: 'campaign', label: 'Campaign Name', defaultValue: 'Great Winter Tech Festival — স্পেশাল ডিসকাউন্ট!' },
      { key: 'offerDetails', label: 'Discount / Gift Details', defaultValue: 'প্রতিটি ল্যাপটপের সাথে পাচ্ছেন ফ্রি ল্যাপটপ ব্যাগ, ওয়্যারলেস মাউস এবং ২,০০০ টাকা পর্যন্ত ছাড়!' },
      { key: 'applicable', label: 'Applicable Products', defaultValue: 'সকল HP, Dell ও Lenovo বিজনেস সিরিজের ল্যাপটপে প্রযোজ্য' },
      { key: 'validity', label: 'Validity & Terms', defaultValue: 'সীমিত সময়ের জন্য (স্টক থাকা সাপেক্ষে প্রযোজ্য)' },
    ],
    variants: [
      {
        id: 'seasonal-campaign',
        label: 'Festival / Seasonal Offer Campaign',
        format: 'photo',
        feelingActivity: 'feeling excited',
        hashtags: ['#techTitans', '#TechOffer', '#LaptopDeal', '#WinterOffer', '#Rangpur'],
        bodyTemplate: `🎉 {{campaign}}

🎁 অফারের বিস্তারিত:
{{offerDetails}}

📌 প্রযোজ্য পণ্য: {{applicable}}
⏳ মেয়াদ ও শর্ত: {{validity}}

⚡ আজই শোরুমে আসুন অথবা আপনার পছন্দের মডেলটি কনফার্ম করতে কল/হোয়াটসঅ্যাপ করুন।

${TECHTITANS_FOOTER}`,
        pitchTemplate:
          '{{campaign}}: {{offerDetails}} Applicable on {{applicable}}. Terms: {{validity}}.',
        scriptTemplate:
          'Don’t miss {{campaign}} at techTitans! {{offerDetails}} Valid on {{applicable}} — {{validity}}.',
      },
    ],
  },
  {
    id: 'brand-awareness-trust',
    order: 7,
    title: 'Brand Awareness & Trust Building',
    shortLabel: 'Brand & Store',
    bnTitle: 'ব্র্যান্ড পরিচিতি, স্টোর ও টিম',
    cluster: 'trust',
    priority: 'Standard',
    isTopFiveRecommended: false,
    purpose: 'techTitans-এর নিজস্ব পরিচিতি, দোকানের পরিবেশ, টিম, মিশন ও ব্র্যান্ড ইমেজ শক্তিশালী করা।',
    contentTypes: [
      'About techTitans & Brand Story',
      'Store Introduction & Product Display',
      'Our Mission & Vision',
      'Why Choose techTitans?',
      'Our Product Categories',
      'Behind the Scenes & Team Introduction',
    ],
    requiredElements: [
      'Core Brand Promise',
      'Product Categories Overview',
      'Real Store / Display Photo Note',
      'Contact & Address',
    ],
    guidelineNote: 'বিশেষভাবে দোকানের বাস্তব ছবি, সাইনবোর্ড এবং পণ্যের ডিসপ্লে ব্যবহার করা উচিত।',
    recommendedFormat: 'photo',
    defaultFields: [
      { key: 'headline', label: 'Brand Headline', defaultValue: 'techTitans — রংপুরে নির্ভরযোগ্য টেকনোলজি ও IT সলিউশনের বিশ্বস্ত ঠিকানা' },
      { key: 'story', label: 'Brand Story / Values', defaultValue: 'সঠিক দামে আসল পণ্য, স্বচ্ছ পরীক্ষা-নিরীক্ষা এবং বিক্রয়-পরবর্তী আন্তরিক সেবার প্রতিশ্রুতি নিয়েই আমাদের পথচলা।' },
    ],
    variants: [
      {
        id: 'store-identity',
        label: 'Store Identity & Why Choose Us',
        format: 'photo',
        feelingActivity: 'feeling grateful',
        hashtags: ['#techTitans', '#YourTrustedDestination', '#ITSolutions', '#Rangpur'],
        bodyTemplate: `💙 {{headline}}

{{story}}

কেন techTitans-কে বেছে নেবেন?
☑️ সরাসরি দুবাই-ইম্পোর্টেড মানসম্মত ল্যাপটপ
☑️ অভিজ্ঞ টিমের মাধ্যমে সম্পূর্ণ হার্ডওয়্যার চেক
☑️ স্বচ্ছ দাম ও নির্ভরযোগ্য বিক্রয়-পরবর্তী সেবা
☑️ ল্যাপটপ, CCTV, গ্যাজেট ও নেটওয়ার্কিং—সব এক ছাদের নিচে

🏪 দোকানে এসে সরাসরি পণ্য দেখে যাচাই করে নেওয়ার আমন্ত্রণ রইলো!

${TECHTITANS_FOOTER}`,
        pitchTemplate:
          '{{headline}}. {{story}} Full lineup of laptops, CCTV, gadgets, and networking solutions in Rangpur.',
        scriptTemplate:
          'Welcome to techTitans at Samabay Computer Market! Real hardware checks, honest pricing, and trusted after-sales care under one roof.',
      },
      {
        id: 'behind-the-scenes',
        label: 'Brand Trust & Behind the Scenes',
        format: 'reels',
        feelingActivity: 'testing a new laptop batch',
        hashtags: ['#techTitans', '#BehindTheScenes', '#QualityCheck', '#LaptopShop', '#Rangpur'],
        bodyTemplate: `🔍 প্রতিটি ল্যাপটপ আপনার হাতে দেওয়ার আগে আমাদের টিম যা যা চেক করে — Behind the Scenes @ techTitans!

{{story}}

✔️ ডিসপ্লে ব্রাইটনেস ও ডেড-পিক্সেল টেস্ট
✔️ ব্যাটারি হেলথ ও চার্জিং ব্যাকআপ চেক
✔️ SSD স্পিড, RAM, কিবোর্ড ও পোর্ট ইনস্পেকশন

কারণ আপনার সন্তুষ্টিই আমাদের সবচেয়ে বড় অর্জন 💙

${TECHTITANS_FOOTER}`,
        pitchTemplate:
          'Behind the scenes at techTitans: every laptop passes display, battery health, SSD, keyboard, and port inspection before display.',
        scriptTemplate:
          'Ever wonder how we inspect each laptop at techTitans? Watch our team test battery health, SSD speed, keyboard, and display step by step!',
      },
    ],
  },
  {
    id: 'cctv-networking-solutions',
    order: 8,
    title: 'CCTV & Networking Solutions',
    shortLabel: 'CCTV & Network',
    bnTitle: 'সিসিটিভি ও নেটওয়ার্কিং সমাধান',
    cluster: 'sales',
    priority: 'Standard',
    isTopFiveRecommended: false,
    purpose: 'বাসা, অফিস ও দোকানের নিরাপত্তার জন্য CCTV এবং নিরবচ্ছিন্ন ইন্টারনেটের জন্য Networking পণ্যের প্রতি ক্রেতাগোষ্ঠীর আগ্রহ তৈরি করা।',
    contentTypes: [
      'CCTV Camera Showcase',
      'IP Camera vs Analog Camera',
      'Home Security Solutions',
      'Office Surveillance Solutions',
      'Router & Networking Products',
      'Network Accessories',
      'CCTV Installation Projects',
    ],
    requiredElements: [
      'Camera / Router Type',
      'Resolution / Coverage Specs',
      'Home vs Office Application',
      'Package / Contact Info',
    ],
    recommendedFormat: 'carousel',
    defaultFields: [
      { key: 'solutionTitle', label: 'Solution / Package Title', defaultValue: 'আপনার বাসা, অফিস বা দোকানের নিরাপত্তায় ফুল-HD CCTV ও স্মার্ট নেটওয়ার্কিং প্যাক!' },
      { key: 'specs', label: 'Camera & Network Specs', defaultValue: '2MP/4MP নাইট-ভিশন IP ও HD ক্যামেরা, মোবাইল লাইভ ভিউ, ডুয়াল-ব্যান্ড ওয়াই-ফাই রাউটার ও ক্যাবল এক্সেসরিজ' },
    ],
    variants: [
      {
        id: 'cctv-security',
        label: 'CCTV Security & Networking Package',
        format: 'carousel',
        feelingActivity: 'showcasing IT gear',
        hashtags: ['#techTitans', '#CCTVCamera', '#HomeSecurity', '#Networking', '#Rangpur'],
        bodyTemplate: `📹 {{solutionTitle}}

🛡️ বিশ্বস্ত নিরাপত্তা ও হাই-স্পিড কানেক্টিভিটির জন্য পাচ্ছেন:
🔹 {{specs}}
🔹 দূরে থেকেও মোবাইলে লাইভ মনিটরিং সুবিধা
🔹 বাসা, দোকান, ফার্মেসি, শোরুম ও অফিসের জন্য উপযোগী প্যাকেজ

💬 আপনার জায়গা অনুযায়ী কয়টি ক্যামেরা বা কেমন রাউটার লাগবে জানতে আজই মেসেজ বা কল করুন!

${TECHTITANS_FOOTER}`,
        pitchTemplate:
          '{{solutionTitle}} Featuring {{specs}} with mobile remote viewing for homes, shops, and offices in Rangpur.',
        scriptTemplate:
          'Protect your home, shop, or office with HD night-vision CCTV and high-speed networking solutions from techTitans, Rangpur.',
      },
    ],
  },
  {
    id: 'customer-reviews',
    order: 9,
    title: 'Customer Reviews & Testimonials',
    shortLabel: 'Reviews',
    bnTitle: 'ক্রেতার রিভিউ ও মতামত',
    cluster: 'trust',
    priority: 'Standard',
    isTopFiveRecommended: false,
    purpose: 'ক্রেতাদের প্রকৃত মতামত ও সন্তুষ্টির রিভিউ তুলে ধরে নতুন ক্রেতাদের আস্থা নিশ্চিত করা।',
    contentTypes: [
      'Customer Feedback',
      'Written Reviews',
      'Video Testimonials',
      'Repeat Customer Feedback',
      'Customer Experience Stories',
    ],
    requiredElements: [
      'Verified Customer Quote',
      'Product Purchased',
      'Rating / Experience',
      'Approval Check',
    ],
    guidelineNote: 'শুধু প্রকৃত ও অনুমোদিত রিভিউ প্রকাশ করতে হবে।',
    recommendedFormat: 'photo',
    defaultFields: [
      { key: 'reviewer', label: 'Verified Customer', defaultValue: 'তানভীর আহমেদ · রংপুর' },
      { key: 'quote', label: 'Customer Review Quote', defaultValue: '“দুবাই ইম্পোর্টেড HP EliteBook 845 G8 নিয়েছি techTitans থেকে—কন্ডিশন একদম নতুনের মতো আর ব্যাটারি ব্যাকআপ দারুণ!”' },
      { key: 'product', label: 'Product Bought', defaultValue: 'HP EliteBook 845 G8' },
    ],
    variants: [
      {
        id: 'verified-review',
        label: 'Verified Written / Video Review',
        format: 'photo',
        feelingActivity: 'feeling grateful',
        hashtags: ['#techTitans', '#CustomerReview', '#VerifiedBuyer', '#HappyCustomer', '#Rangpur'],
        bodyTemplate: `⭐⭐⭐⭐⭐ প্রকৃত ক্রেতার মতামত — techTitans

💬 {{quote}}
— {{reviewer}} (ক্রয়কৃত পণ্য: {{product}})

💙 প্রতিটি সন্তুষ্ট ক্রেতার এই বিশ্বাসই আমাদের আসল অনুপ্রেরণা। আমাদের শোরুম থেকে পণ্য নেওয়ার পর আপনার অভিজ্ঞতাও কমেন্টে শেয়ার করতে পারেন!

${TECHTITANS_FOOTER}`,
        pitchTemplate:
          'Verified buyer review from {{reviewer}} on {{product}}: {{quote}}',
        scriptTemplate:
          'Hear what {{reviewer}} says about the {{product}} from techTitans: {{quote}} Real customers, real satisfaction.',
      },
    ],
  },
  {
    id: 'unboxing-product-demo',
    order: 10,
    title: 'Product Unboxing & Demonstration',
    shortLabel: 'Unboxing Reels',
    bnTitle: 'আনবক্সিং ও লাইভ প্রোডাক্ট ডেমো',
    cluster: 'education',
    priority: 'Top 5 Priority',
    isTopFiveRecommended: true,
    purpose: 'পণ্যের বাস্তব ব্যবহার, কিবোর্ড-ডিসপ্লে টেস্ট, ফিচার ও কার্যকারিতা সরাসরি ভিডিও/Reels-এ দেখানো।',
    contentTypes: [
      'Laptop Unboxing',
      'Product Feature Demonstration',
      'Laptop Keyboard & Display Test',
      'Gadget Demonstration',
      'CCTV Camera Features',
      'Product Condition Inspection',
    ],
    requiredElements: [
      '3-Second Hook',
      'Hands-On Test Highlights',
      'Reels / Video Format Focus',
    ],
    guidelineNote: 'এই ক্যাটাগরির জন্য Facebook Reels বিশেষভাবে কার্যকর হতে পারে।',
    recommendedFormat: 'reels',
    defaultFields: [
      { key: 'product', label: 'Product Being Demoed', defaultValue: 'HP EliteBook 845 G8 Ryzen 7' },
      { key: 'tests', label: 'Live Demo Checks', defaultValue: 'অ্যালুমিনিয়াম বডি ফিনিশ, ব্যাকলিট কিবোর্ড টেস্ট, FHD ডিসপ্লে কালার ও NVMe SSD বুট স্পিড' },
    ],
    variants: [
      {
        id: 'unboxing-reel',
        label: 'Hands-On Unboxing & Feature Demo (Reels)',
        format: 'reels',
        feelingActivity: 'unboxing fresh stock',
        hashtags: ['#techTitans', '#LaptopDemo', '#UnboxingReels', '#TechReels', '#Rangpur'],
        bodyTemplate: `🎬 হাতে ধরে দেখুন {{product}}-এর আসল পারফরম্যান্স!

আজকের ডেমোতে আমরা সরাসরি পরীক্ষা করে দেখিয়েছি:
⚡ {{tests}}

👀 কেনার আগে রিয়েল কন্ডিশন ও স্পিড নিজে দেখে সিদ্ধান্ত নিন। আপনার কোন মডেলের ভিডিও রিভিউ চাই তা কমেন্টে লিখুন!

${TECHTITANS_FOOTER}`,
        pitchTemplate:
          'Hands-on Reels demonstration of {{product}} showing {{tests}} live in the techTitans showroom.',
        scriptTemplate:
          'Watch {{product}} pass our live showroom demo—{{tests}} in under 15 seconds at techTitans!',
      },
    ],
  },
  {
    id: 'faq-customer-query',
    order: 11,
    title: 'FAQ & Customer Query Posts',
    shortLabel: 'FAQ & Support',
    bnTitle: 'সাধারণ প্রশ্নোত্তর ও আফটার-সেলস সাপোর্ট',
    cluster: 'education',
    priority: 'Standard',
    isTopFiveRecommended: false,
    purpose: 'ক্রেতাদের সাধারণ প্রশ্নের উত্তর দিয়ে কেনাকাটার দ্বিধা দূর করা এবং ওয়ারেন্টি ও বিক্রয়-পরবর্তী সেবা স্পষ্ট করা।',
    contentTypes: [
      'Reconditioned Laptop কী?',
      'কোন কাজের জন্য কত RAM প্রয়োজন?',
      'Laptop কেনার সময় কী কী পরীক্ষা করবেন?',
      'SSD Upgrade করা যায় কি?',
      'কোন Laptop শিক্ষার্থীদের জন্য উপযুক্ত?',
      'CCTV কেনার আগে কী জানা প্রয়োজন?',
      'After Sales Support & Warranty Policy',
    ],
    requiredElements: [
      'Clear Question',
      'Direct Honest Answer',
      'After-Sales / Warranty Assurance',
    ],
    recommendedFormat: 'text',
    defaultFields: [
      { key: 'question', label: 'Customer Question (FAQ)', defaultValue: 'Reconditioned (Foreign Used) ল্যাপটপ কী এবং কেনা কি নিরাপদ?' },
      { key: 'answer', label: 'Clear Answer', defaultValue: 'বিদেশি কর্পোরেট অফিসে অল্প সময় ব্যবহৃত বিজনেস-ক্লাস ল্যাপটপগুলোই হলো Foreign Used/Reconditioned ল্যাপটপ। এগুলোর বিল্ড কোয়ালিটি খুব মজবুত হয় এবং techTitans-এ ফুল হার্ডওয়্যার চেক ও ওয়ারেন্টি সহকারে পাওয়া যায়।' },
    ],
    variants: [
      {
        id: 'faq-post',
        label: 'FAQ Answer Post',
        format: 'text',
        feelingActivity: 'hosting a live Q&A',
        hashtags: ['#techTitans', '#TechFAQ', '#ReconditionedLaptop', '#LaptopTips', '#Rangpur'],
        bodyTemplate: `❓ প্রশ্ন: {{question}}

✅ উত্তর:
{{answer}}

💬 আপনার মনেও ল্যাপটপ, SSD আপগ্রেড বা CCTV নিয়ে কোনো প্রশ্ন থাকলে কমেন্টে লিখুন—আমাদের টিম উত্তর দেবে!

${TECHTITANS_FOOTER}`,
        pitchTemplate:
          'FAQ for tech buyers: "{{question}}" answered clearly by techTitans specialists.',
        scriptTemplate:
          '{{question}} Here is the honest answer from techTitans: {{answer}}',
      },
      {
        id: 'after-sales-support',
        label: 'After Sales Support & Warranty Care',
        format: 'photo',
        feelingActivity: 'feeling grateful',
        hashtags: ['#techTitans', '#AfterSalesSupport', '#WarrantyCare', '#TrustedTechShop', '#Rangpur'],
        bodyTemplate: `🛠️ বিক্রয়ের পরেও পাশে থাকে techTitans — আমাদের After-Sales Support ও Warranty সেবা!

ল্যাপটপ বা আইটি পণ্য কেনার পর সবচেয়ে জরুরি হলো নির্ভরযোগ্য সার্ভিস সাপোর্ট। তাই techTitans-এ পাচ্ছেন:
✔️ স্বচ্ছ রিপ্লেসমেন্ট ও সার্ভিস ওয়ারেন্টি
✔️ সফটওয়্যার সেটআপ, ড্রাইভার ও পারফরম্যান্স অপটিমাইজেশন সহায়তা
✔️ প্রয়োজনে RAM/SSD আপগ্রেড ও টেকনিক্যাল কনসালটেশন

যেকোনো সহায়তায় সরাসরি শোরুমে আসুন বা হোয়াটসঅ্যাপ করুন 👇

${TECHTITANS_FOOTER}`,
        pitchTemplate:
          'After-sales support & warranty promise at techTitans: transparent warranty coverage, software setup, and RAM/SSD upgrade assistance.',
        scriptTemplate:
          'Buying a laptop is just the beginning—at techTitans, our warranty and after-sales tech support stay with you long after purchase!',
      },
    ],
  },
  {
    id: 'store-activity-updates',
    order: 12,
    title: 'Store Activity & Business Updates',
    shortLabel: 'Store Updates',
    bnTitle: 'শোরুম অ্যাক্টিভিটি ও বিজনেস আপডেট',
    cluster: 'operations',
    priority: 'Standard',
    isTopFiveRecommended: false,
    purpose: 'দোকানের দৈনন্দিন কার্যক্রম, নতুন স্টক রিস্টকিং, মাইলফলক ও খোলা-বন্ধের সময়সূচি জানিয়ে ব্র্যান্ডকে সক্রিয় রাখা।',
    contentTypes: [
      'Store Activity',
      'New Stock Update',
      'Product Restocking',
      'Store Decoration',
      'Business Milestones',
      'Special Announcements',
      'Holiday & Opening Updates',
    ],
    requiredElements: [
      'Update / Announcement Type',
      'Date / Schedule Details',
      'Store Address & Contact',
    ],
    recommendedFormat: 'stories',
    defaultFields: [
      { key: 'updateTitle', label: 'Announcement / Update', defaultValue: 'নতুন স্টক রিস্টকিং ও শোরুম আপডেট — techTitans!' },
      { key: 'details', label: 'Schedule / Update Details', defaultValue: 'সকাল ১০টা থেকে রাত ৯টা পর্যন্ত শোরুম খোলা রয়েছে। জনপ্রিয় HP ও Dell বিজনেস মডেলের নতুন রিস্টক এখন ডিসপ্লেতে!' },
    ],
    variants: [
      {
        id: 'store-update',
        label: 'Restock / Store Schedule Update',
        format: 'photo',
        feelingActivity: 'feeling excited',
        hashtags: ['#techTitans', '#StoreUpdate', '#RestockAlert', '#SamabayMarket', '#Rangpur'],
        bodyTemplate: `📢 {{updateTitle}}

📌 বিস্তারিত:
{{details}}

আগাম বুকিং বা যেকোনো তথ্যের জন্য কল/হোয়াটসঅ্যাপ করুন অথবা সরাসরি চলে আসুন আমাদের শোরুমে।

${TECHTITANS_FOOTER}`,
        pitchTemplate:
          '{{updateTitle}} — {{details}} Visit techTitans at Samabay Computer Market, Shop 20 & 22, Rangpur.',
        scriptTemplate:
          'Quick update from techTitans! {{details}} Visit Shop 20 & 22 at Samabay Computer Market today.',
      },
    ],
  },
];

export function renderCategoryTemplateText(
  template: string,
  values: Record<string, string>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => values[key] ?? '');
}
