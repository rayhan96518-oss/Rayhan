import type {
  BannerPlacement,
  EnquiryStatus,
  FacingDirection,
  Flat,
  FlatAvailability,
  Language,
  Project,
  ProjectStatus,
} from '../types/database';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toLocaleDigits(value: string | number, lang: Language): string {
  const str = String(value);
  if (lang === 'en') return str;
  return str.replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

export function formatBDT(amount: number, lang: Language): string {
  if (amount >= 10000000) {
    const crore = (amount / 10000000).toFixed(2).replace(/\.00$/, '');
    return lang === 'bn'
      ? `৳ ${toLocaleDigits(crore, 'bn')} কোটি`
      : `৳ ${crore} Crore`;
  }
  if (amount >= 100000) {
    const lakh = (amount / 100000).toFixed(2).replace(/\.00$/, '');
    return lang === 'bn'
      ? `৳ ${toLocaleDigits(lakh, 'bn')} লক্ষ`
      : `৳ ${lakh} Lakh`;
  }
  const formatted = amount.toLocaleString('en-IN');
  return `৳ ${toLocaleDigits(formatted, lang)}`;
}

export function formatNumber(num: number, lang: Language): string {
  return toLocaleDigits(num.toLocaleString('en-IN'), lang);
}

export function buildWhatsAppUrl(phoneOrWa: string, message: string): string {
  const cleanDigits = phoneOrWa.replace(/[^\d]/g, '');
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${cleanDigits}?text=${encoded}`;
}

export function getFlatWhatsAppMessage(
  flat: Flat,
  project: Project | undefined,
  lang: Language,
  pageUrl: string,
): string {
  const projectName = project ? (lang === 'bn' ? project.name_bn : project.name_en) : '';
  const flatTitle = lang === 'bn' ? flat.title_bn : flat.title_en;
  const priceText = formatBDT(
    flat.is_special_offer && flat.offer_price ? flat.offer_price : flat.price,
    lang,
  );

  if (lang === 'bn') {
    return `আসসালামু আলাইকুম, আমি এই ফ্ল্যাটটি সম্পর্কে আগ্রহী:\nপ্রজেক্ট: ${projectName}\nফ্ল্যাট: ${flat.flat_number} (${flatTitle})\nআয়তন: ${toLocaleDigits(flat.size_sqft, 'bn')} বর্গফুট\nমূল্য: ${priceText}\nলিংক: ${pageUrl}\nঅনুগ্রহ করে বিস্তারিত তথ্য দিন।`;
  }

  return `Hello, I am interested in this flat:\nProject: ${projectName}\nFlat: ${flat.flat_number} (${flatTitle})\nSize: ${flat.size_sqft} sq ft\nPrice: ${priceText}\nURL: ${pageUrl}\nPlease provide more details.`;
}

export function translateProjectStatus(status: ProjectStatus, lang: Language): string {
  const map: Record<ProjectStatus, { bn: string; en: string }> = {
    ready: { bn: 'হস্তান্তর প্রস্তুত (রেডি)', en: 'Ready to Move' },
    ongoing: { bn: 'চলমান প্রকল্প', en: 'Ongoing' },
    upcoming: { bn: 'আসন্ন প্রকল্প', en: 'Upcoming' },
  };
  return map[status]?.[lang] || status;
}

export function translateAvailability(status: FlatAvailability, lang: Language): string {
  const map: Record<FlatAvailability, { bn: string; en: string }> = {
    available: { bn: 'বিক্রয়ের জন্য উপলব্ধ', en: 'Available' },
    hold: { bn: 'বুকিং প্রক্রিয়াধীন (হোল্ড)', en: 'On Hold' },
    sold: { bn: 'বিক্রয় সম্পন্ন (সোল্ড)', en: 'Sold' },
  };
  return map[status]?.[lang] || status;
}

export function translateFacing(facing: FacingDirection, lang: Language): string {
  const map: Record<FacingDirection, { bn: string; en: string }> = {
    North: { bn: 'উত্তরমুখী', en: 'North' },
    South: { bn: 'দক্ষিণমুখী', en: 'South' },
    East: { bn: 'পূর্বমুখী', en: 'East' },
    West: { bn: 'পশ্চিমমুখী', en: 'West' },
    'North-East': { bn: 'উত্তর-পূর্বমুখী', en: 'North-East' },
    'North-West': { bn: 'উত্তর-পশ্চিমমুখী', en: 'North-West' },
    'South-East': { bn: 'দক্ষিণ-পূর্বমুখী', en: 'South-East' },
    'South-West': { bn: 'দক্ষিণ-পশ্চিমমুখী', en: 'South-West' },
  };
  return map[facing]?.[lang] || facing;
}

export function translateEnquiryStatus(status: EnquiryStatus, lang: Language): string {
  const map: Record<EnquiryStatus, { bn: string; en: string }> = {
    new: { bn: 'নতুন', en: 'New' },
    contacted: { bn: 'যোগাযোগ করা হয়েছে', en: 'Contacted' },
    visit_scheduled: { bn: 'ভিজিট নির্ধারিত', en: 'Visit Scheduled' },
    negotiating: { bn: 'আলোচনা চলমান', en: 'Negotiating' },
    closed: { bn: 'সম্পন্ন', en: 'Closed' },
    archived: { bn: 'আর্কাইভ', en: 'Archived' },
  };
  return map[status]?.[lang] || status;
}

export function translatePlacement(placement: BannerPlacement, lang: Language): string {
  const map: Record<BannerPlacement, { bn: string; en: string }> = {
    hero_banner: { bn: 'হোমপেজ হিরো ব্যানার', en: 'Homepage Hero Banner' },
    homepage_middle: { bn: 'হোমপেজ মধ্যবর্তী ব্যানার', en: 'Homepage Middle Banner' },
    project_listing: { bn: 'প্রজেক্ট লিস্টিং পেজ', en: 'Project Listing Page' },
    flat_listing: { bn: 'ফ্ল্যাট লিস্টিং পেজ', en: 'Flat Listing Page' },
    flat_details: { bn: 'ফ্ল্যাট বিস্তারিত পেজ', en: 'Flat Details Page' },
    sidebar_ad: { bn: 'সাইডবার বিজ্ঞাপন', en: 'Sidebar Advertisement' },
    footer_ad: { bn: 'ফুটার বিজ্ঞাপন', en: 'Footer Advertisement' },
  };
  return map[placement]?.[lang] || placement;
}

export const translations = {
  bn: {
    nav: {
      home: 'হোম',
      projects: 'প্রজেক্টসমূহ',
      flats: 'উপলব্ধ ফ্ল্যাট',
      about: 'আমাদের সম্পর্কে',
      contact: 'যোগাযোগ',
      admin: 'অ্যাডমিন প্যানেল',
      enquire: 'যোগাযোগ করুন',
    },
    sampleNotice:
      'নমুনা প্রিভিউ মোড: সুপাবেস (Supabase) এনভায়রনমেন্ট ভেরিয়েবল সেট না করা পর্যন্ত নিচের তালিকাগুলো কেবল প্রদর্শনী নমুনা ডেটা হিসেবে দেখানো হচ্ছে।',
    sampleBadge: 'নমুনা তালিকা',
    hero: {
      ctaPrimary: 'উপলব্ধ ফ্ল্যাট দেখুন',
      ctaSecondary: 'প্রজেক্ট অন্বেষণ করুন',
      searchTitle: 'আপনার পছন্দের ফ্ল্যাট খুঁজুন',
      areaPlaceholder: 'এলাকা (যেমন: গুলশান, ধানমন্ডি, উত্তরা)',
      budgetPlaceholder: 'সর্বোচ্চ বাজেট (টাকা)',
      bedsPlaceholder: 'বেডরুম সংখ্যা',
      anyBeds: 'যেকোনো বেডরুম',
      searchBtn: 'ফ্ল্যাট খুঁজুন',
    },
    sections: {
      featuredProjects: 'নির্বাচিত আবাসিক প্রজেক্ট',
      featuredProjectsSub: 'দেশের স্বনামধন্য ডেভেলপারদের নির্মিত আধুনিক আবাসিক ভবনসমূহ',
      viewAllProjects: 'সকল প্রজেক্ট দেখুন',
      featuredFlats: 'বিশেষভাবে নির্বাচিত উপলব্ধ ফ্ল্যাট',
      featuredFlatsSub: 'সরাসরি মালিক ও ডেভেলপারের কাছ থেকে যাচাইকৃত অ্যাপার্টমেন্ট',
      viewAllFlats: 'সকল ফ্ল্যাট দেখুন',
      recentFlats: 'সাম্প্রতিক যুক্ত ফ্ল্যাটসমূহ',
      specialOffers: 'বিশেষ অফার ও মূল্যছাড়',
      specialOffersSub: 'সীমিত সময়ের জন্য নির্বাচিত ফ্ল্যাটে আকর্ষণীয় মূল্য সুবিধা',
      whyChooseTitle: 'কেন ড্রিম প্রপার্টিজ বিডি বেছে নেবেন?',
      whyChooseSub:
        'আমরা ভবন নির্মাণকারী নই; আমরা ক্রেতা ও বিশ্বস্ত ডেভেলপারদের মধ্যে স্বচ্ছ, নিরাপদ ও পেশাদার সেতুবন্ধন তৈরি করি।',
      howWeWorkTitle: 'আমাদের কাজের প্রক্রিয়া',
      partnersTitle: 'আমাদের ডেভেলপার ও প্রজেক্ট পার্টনার',
      enquiryTitle: 'ফ্ল্যাট ভিজিট বা পরামর্শের জন্য অনুরোধ করুন',
      enquirySub: 'আমাদের প্রপার্টি অ্যাডভাইজাররা শীঘ্রই আপনার সাথে যোগাযোগ করবেন।',
    },
    whyItems: [
      {
        title: '০১. শতভাগ যাচাইকৃত তালিকা',
        desc: 'প্রতিটি ফ্ল্যাটের কাগজপত্র, ডেভেলপারের সুনাম ও প্রাপ্যতা সরাসরি যাচাই করে প্রকাশ করা হয়।',
      },
      {
        title: '০২. নির্মাতা নয়, নিরপেক্ষ পরামর্শদাতা',
        desc: 'আমরা নিজস্ব ভবন নির্মাণ না করায় আপনার বাজেট ও প্রয়োজন অনুযায়ী নিরপেক্ষভাবে সেরা প্রজেক্টটি বেছে নিতে সাহায্য করি।',
      },
      {
        title: '০৩. স্বচ্ছ মূল্য ও সরাসরি লেনদেন',
        desc: 'কোনো গোপন চার্জ ছাড়াই ডেভেলপার বা ভবন মালিকের সাথে সরাসরি সরেজমিন পরিদর্শন ও মূল্য আলোচনার সুযোগ।',
      },
      {
        title: '০৪. ব্যাংক লোন ও রেজিস্ট্রেশন সহায়তা',
        desc: 'প্রপার্টি পরিদর্শন থেকে শুরু করে হোম লোন ও হস্তান্তর প্রক্রিয়ায় পূর্ণাঙ্গ দিকনির্দেশনা।',
      },
    ],
    howItems: [
      {
        step: '০১',
        title: 'অনলাইনে খুঁজুন ও তুলনা করুন',
        desc: 'লোকেশন, বর্গফুট, বাজেট ও ফ্লোর প্ল্যান দেখে আপনার উপযোগী ফ্ল্যাট নির্বাচন করুন।',
      },
      {
        step: '০২',
        title: 'সরাসরি সাইট ভিজিট',
        desc: 'হোয়াটসঅ্যাপ বা ফোনে অ্যাপয়েন্টমেন্ট নিয়ে আমাদের প্রতিনিধির সাথে ফ্ল্যাট পরিদর্শন করুন।',
      },
      {
        step: '০৩',
        title: 'যাচাই ও নিরাপদ বুকিং',
        desc: 'কাগজপত্র যাচাই শেষে সরাসরি ডেভেলপার বা মালিকের সাথে চুক্তি ও মালিকানা সম্পন্ন করুন।',
      },
    ],
    labels: {
      location: 'অবস্থান',
      developer: 'ডেভেলপার',
      floors: 'মোট তলা',
      units: 'মোট ইউনিট',
      availableFlats: 'উপলব্ধ ফ্ল্যাট',
      sqft: 'বর্গফুট',
      perSqft: 'প্রতি বর্গফুট',
      bedrooms: 'বেডরুম',
      bathrooms: 'বাথরুম',
      balconies: 'বারান্দা',
      floor: 'তলা',
      facing: 'দিক',
      parking: 'পার্কিং',
      parkingYes: 'সুবিধা রয়েছে',
      parkingNo: 'নেই',
      flatNo: 'ফ্ল্যাট নং',
      handover: 'হস্তান্তর সময়',
      status: 'অবস্থা',
      viewDetails: 'বিস্তারিত দেখুন',
      whatsappInquiry: 'হোয়াটসঅ্যাপে জিজ্ঞাসা করুন',
      callNow: 'এখনই কল করুন',
      shareProperty: 'শেয়ার করুন',
      copiedLink: 'লিংক কপি হয়েছে',
      floorPlan: 'ফ্লোর প্ল্যান',
      facilities: 'সুবিধাসমূহ',
      nearby: 'নিকটবর্তী গুরুত্বপূর্ণ স্থান',
      similarFlats: 'অনুরূপ উপলব্ধ ফ্ল্যাট',
      gallery: 'ফটো গ্যালারি',
      allPhotos: 'সকল ছবি',
      openFullscreen: 'বড় করে দেখুন',
      openMap: 'গুগল ম্যাপে দেখুন',
      specialOffer: 'বিশেষ অফার',
      regularPrice: 'পূর্বের মূল্য',
      offerPrice: 'অফার মূল্য',
      noResults: 'আপনার ফিল্টারের সাথে মিলে এমন কোনো ফ্ল্যাট পাওয়া যায়নি।',
      resetFilters: 'ফিল্টার রিসেট করুন',
      loading: 'তথ্য লোড হচ্ছে...',
      prev: 'পূর্ববর্তী',
      next: 'পরবর্তী',
    },
    filters: {
      searchArea: 'এলাকা বা প্রজেক্ট খুঁজুন',
      minBudget: 'ন্যূনতম বাজেট (৳)',
      maxBudget: 'সর্বোচ্চ বাজেট (৳)',
      bedrooms: 'বেডরুম',
      bathrooms: 'বাথরুম',
      minSqft: 'ন্যূনতম বর্গফুট',
      maxSqft: 'সর্বোচ্চ বর্গফুট',
      project: 'প্রজেক্ট',
      allProjects: 'সকল প্রজেক্ট',
      floor: 'তলা',
      facing: 'দিক',
      allFacing: 'সকল দিক',
      availability: 'অবস্থা',
      onlyAvailable: 'শুধু উপলব্ধ',
      any: 'যেকোনো',
      offerOnly: 'শুধু বিশেষ অফার',
    },
    enquiryForm: {
      name: 'আপনার নাম',
      phone: 'মোবাইল নম্বর',
      email: 'ইমেইল (ঐচ্ছিক)',
      project: 'আগ্রহী প্রজেক্ট (ঐচ্ছিক)',
      flat: 'আগ্রহী ফ্ল্যাট (ঐচ্ছিক)',
      message: 'আপনার বার্তা বা প্রশ্ন',
      submit: 'অনুরোধ পাঠান',
      submitting: 'পাঠানো হচ্ছে...',
      success: 'ধন্যবাদ! আপনার অনুরোধ সফলভাবে সংরক্ষিত হয়েছে। আমাদের সেলস টিম শীঘ্রই যোগাযোগ করবে।',
      error: 'অনুরোধ পাঠানো যায়নি। অনুগ্রহ করে সঠিক তথ্য দিয়ে আবার চেষ্টা করুন।',
    },
    about: {
      title: 'ড্রিম প্রপার্টিজ বিডি সম্পর্কে',
      subtitle: 'বাংলাদেশের ক্রেতাদের জন্য নির্ভরযোগ্য রিয়েল এস্টেট মার্কেটিং ও ফ্ল্যাট বিক্রয় সেবা',
      p1: 'ড্রিম প্রপার্টিজ বিডি সরাসরি কোনো ভবন নির্মাণকারী প্রতিষ্ঠান নয়। আমরা দেশের স্বনামধন্য রিয়েল এস্টেট ডেভেলপার এবং ব্যক্তিগত ভবন মালিকদের নির্মিত মানসম্মত ও যাচাইকৃত অ্যাপার্টমেন্ট ক্রেতাদের কাছে পেশাদারভাবে উপস্থাপন ও বিক্রয়ে সহায়তা করি।',
      p2: 'ফেসবুক, ডিজিটাল মার্কেটিং এবং সরাসরি পরামর্শের মাধ্যমে ক্রেতারা যেন সঠিক লোকেশন, বাজেট ও নির্ভরযোগ্য ডেভেলপারের কাছ থেকে নিশ্চিন্তে ফ্ল্যাট কিনতে পারেন—সেটাই আমাদের মূল লক্ষ্য।',
      valuesTitle: 'আমাদের প্রতিশ্রুতি',
    },
    contact: {
      title: 'আমাদের সাথে যোগাযোগ করুন',
      subtitle: 'ফ্ল্যাট পরিদর্শন, মূল্য আলোচনা বা প্রজেক্ট সংক্রান্ত যেকোনো তথ্যের জন্য সরাসরি কথা বলুন।',
      office: 'অফিস ঠিকানা',
      phone: 'ফোন নম্বর',
      whatsapp: 'হোয়াটসঅ্যাপ',
      email: 'ইমেইল',
      social: 'সোশ্যাল মিডিয়া',
    },
    footer: {
      quickLinks: 'গুরুত্বপূর্ণ লিংক',
      contactInfo: 'যোগাযোগের তথ্য',
      disclaimerTitle: 'ব্যবসায়িক ঘোষণা',
      rights: 'সর্বস্বত্ব সংরক্ষিত।',
    },
    admin: {
      title: 'ড্রিম প্রপার্টিজ বিডি অ্যাডমিন',
      overview: 'ড্যাশবোর্ড',
      projects: 'প্রজেক্টসমূহ',
      flats: 'ফ্ল্যাট ম্যানেজমেন্ট',
      banners: 'ব্যানার ও বিজ্ঞাপন',
      enquiries: 'ক্রেতা অনুসন্ধান',
      users: 'অ্যাডমিন অ্যাকাউন্ট',
      logs: 'অ্যাক্টিভিটি লগ',
      settings: 'সেটিংস ও নিরাপত্তা',
      backToSite: 'ওয়েবসাইটে ফিরুন',
      signOut: 'লগ আউট',
      signInTitle: 'অ্যাডমিন লগইন',
      signInSubtitle: 'কেবল অনুমোদিত অ্যাডমিনিস্ট্রেটরদের জন্য সুরক্ষিত প্রবেশাধিকার।',
      emailLabel: 'ইমেইল ঠিকানা',
      passwordLabel: 'পাসওয়ার্ড',
      signInBtn: 'নিরাপদে লগইন করুন',
      mfaTitle: 'দুই-ধাপের যাচাইকরণ (TOTP MFA)',
      mfaPrompt: 'আপনার অথেনটিকেটর অ্যাপ থেকে ৬-অঙ্কের কোড দিন',
      mfaVerifyBtn: 'কোড যাচাই করুন',
      mfaEnrollBtn: 'TOTP ২এফএ সেটআপ করুন',
      superAdminBadge: 'সুপার অ্যাডমিন',
      normalAdminBadge: 'সাধারণ অ্যাডমিন',
      save: 'সংরক্ষণ করুন',
      cancel: 'বাতিল',
      delete: 'মুছে ফেলুন',
      edit: 'সম্পাদনা',
      addNew: 'নতুন যোগ করুন',
      confirmDeleteTitle: 'নিশ্চিতকরণ প্রয়োজন',
      confirmDeleteMsg: 'আপনি কি নিশ্চিতভাবে এটি স্থায়ীভাবে মুছে ফেলতে চান? এই কাজটি পূর্বাবস্থায় ফেরানো যাবে না।',
    },
  },
  en: {
    nav: {
      home: 'Home',
      projects: 'Projects',
      flats: 'Available Flats',
      about: 'About Us',
      contact: 'Contact',
      admin: 'Admin Dashboard',
      enquire: 'Enquire Now',
    },
    sampleNotice:
      'Sample Preview Mode: Until Supabase credentials are configured, the listings below are clearly marked sample records for preview.',
    sampleBadge: 'Sample Listing',
    hero: {
      ctaPrimary: 'Browse Available Flats',
      ctaSecondary: 'Explore Projects',
      searchTitle: 'Search Verified Flats Across Bangladesh',
      areaPlaceholder: 'Area or location (e.g. Gulshan, Dhanmondi, Uttara)',
      budgetPlaceholder: 'Max Budget (BDT)',
      bedsPlaceholder: 'Bedrooms',
      anyBeds: 'Any Bedrooms',
      searchBtn: 'Search Flats',
    },
    sections: {
      featuredProjects: 'Featured Residential Projects',
      featuredProjectsSub: 'Curated developments built by independent property developers and owners',
      viewAllProjects: 'View All Projects',
      featuredFlats: 'Featured Available Flats',
      featuredFlatsSub: 'Verified apartments ready for private inspection and direct purchase',
      viewAllFlats: 'View All Flats',
      recentFlats: 'Recently Added Properties',
      specialOffers: 'Special Offers & Seasonal Pricing',
      specialOffersSub: 'Limited-time promotional pricing on selected apartments',
      whyChooseTitle: 'Why Choose Dream Properties BD',
      whyChooseSub:
        'We do not construct buildings; we represent and market verified flats from reputable developers so buyers make confident decisions.',
      howWeWorkTitle: 'How We Work',
      partnersTitle: 'Developer & Project Partners',
      enquiryTitle: 'Request a Private Viewing or Consultation',
      enquirySub: 'Speak directly with our property advisory team for availability and floor plans.',
    },
    whyItems: [
      {
        title: '01. Verified Property Listings',
        desc: 'Every flat listing is reviewed for accurate dimensions, developer credentials, and real-time availability.',
      },
      {
        title: '02. Independent Marketing Advisory',
        desc: 'Because we do not build apartments ourselves, we help you compare multiple developers objectively.',
      },
      {
        title: '03. Transparent Pricing & Direct Deals',
        desc: 'Arrange site visits and negotiate directly with the developer or property owner with zero hidden fees.',
      },
      {
        title: '04. Financing & Handover Guidance',
        desc: 'Dedicated assistance from initial property shortlisting through home loan coordination and handover.',
      },
    ],
    howItems: [
      {
        step: '01',
        title: 'Discover & Shortlist Online',
        desc: 'Filter apartments by neighborhood, square footage, budget, floor level, and floor plan.',
      },
      {
        step: '02',
        title: 'Schedule a Physical Tour',
        desc: 'Book a guided inspection via WhatsApp or phone at a time convenient for your family.',
      },
      {
        step: '03',
        title: 'Verify & Secure Your Flat',
        desc: 'Review documentation and finalize booking directly with the developer or building owner.',
      },
    ],
    labels: {
      location: 'Location',
      developer: 'Developer',
      floors: 'Total Floors',
      units: 'Total Units',
      availableFlats: 'Available Flats',
      sqft: 'Sq Ft',
      perSqft: 'Per Sq Ft',
      bedrooms: 'Bedrooms',
      bathrooms: 'Bathrooms',
      balconies: 'Balconies',
      floor: 'Floor',
      facing: 'Facing',
      parking: 'Parking',
      parkingYes: 'Available',
      parkingNo: 'Not Included',
      flatNo: 'Flat No.',
      handover: 'Handover',
      status: 'Status',
      viewDetails: 'View Details',
      whatsappInquiry: 'WhatsApp Inquiry',
      callNow: 'Call Now',
      shareProperty: 'Share Property',
      copiedLink: 'Link Copied',
      floorPlan: 'Floor Plan',
      facilities: 'Facilities & Amenities',
      nearby: 'Nearby Landmarks',
      similarFlats: 'Similar Available Flats',
      gallery: 'Photo Gallery',
      allPhotos: 'All Photos',
      openFullscreen: 'View Fullscreen',
      openMap: 'Open in Google Maps',
      specialOffer: 'Special Offer',
      regularPrice: 'Regular Price',
      offerPrice: 'Offer Price',
      noResults: 'No properties matched your selected filters.',
      resetFilters: 'Reset Filters',
      loading: 'Loading listings...',
      prev: 'Previous',
      next: 'Next',
    },
    filters: {
      searchArea: 'Search location or project',
      minBudget: 'Min Budget (BDT)',
      maxBudget: 'Max Budget (BDT)',
      bedrooms: 'Bedrooms',
      bathrooms: 'Bathrooms',
      minSqft: 'Min Sq Ft',
      maxSqft: 'Max Sq Ft',
      project: 'Project',
      allProjects: 'All Projects',
      floor: 'Floor',
      facing: 'Facing',
      allFacing: 'All Directions',
      availability: 'Status',
      onlyAvailable: 'Available Only',
      any: 'Any',
      offerOnly: 'Special Offers Only',
    },
    enquiryForm: {
      name: 'Your Full Name',
      phone: 'Phone / WhatsApp Number',
      email: 'Email Address (Optional)',
      project: 'Interested Project (Optional)',
      flat: 'Interested Flat (Optional)',
      message: 'Your Message or Preferred Viewing Time',
      submit: 'Submit Enquiry',
      submitting: 'Sending...',
      success: 'Thank you! Your enquiry has been recorded and our sales advisor will contact you shortly.',
      error: 'Unable to submit enquiry. Please check your details and try again.',
    },
    about: {
      title: 'About Dream Properties BD',
      subtitle: 'Dedicated Real Estate Marketing & Apartment Sales Advisory for Bangladesh',
      p1: 'Dream Properties BD does not construct buildings. We operate as a specialized real estate marketing and property sales partner that connects homebuyers with verified apartments developed by trusted builders and private property owners.',
      p2: 'Whether you discovered a residence through our video tours or social media campaigns, our role is to provide clear property specifications, transparent pricing, and guided physical visits.',
      valuesTitle: 'Our Commitments',
    },
    contact: {
      title: 'Contact Sales & Advisory',
      subtitle: 'Reach out by phone, WhatsApp, or visit our Banani office to arrange a flat inspection.',
      office: 'Office Address',
      phone: 'Direct Phone',
      whatsapp: 'WhatsApp Desk',
      email: 'Email',
      social: 'Social Channels',
    },
    footer: {
      quickLinks: 'Explore',
      contactInfo: 'Contact',
      disclaimerTitle: 'Business Disclosure',
      rights: 'All rights reserved.',
    },
    admin: {
      title: 'Dream Properties BD Admin',
      overview: 'Overview',
      projects: 'Projects',
      flats: 'Flats',
      banners: 'Banners & Ads',
      enquiries: 'Enquiries',
      users: 'Admin Users',
      logs: 'Activity Logs',
      settings: 'Settings & Security',
      backToSite: 'Public Website',
      signOut: 'Sign Out',
      signInTitle: 'Administrator Sign In',
      signInSubtitle: 'Authorized personnel only. Protected by Supabase Auth and TOTP MFA.',
      emailLabel: 'Work Email',
      passwordLabel: 'Password',
      signInBtn: 'Sign In Securely',
      mfaTitle: 'Two-Factor Authentication (TOTP)',
      mfaPrompt: 'Enter the 6-digit verification code from your authenticator app',
      mfaVerifyBtn: 'Verify Code',
      mfaEnrollBtn: 'Enroll TOTP 2FA',
      superAdminBadge: 'Super Admin',
      normalAdminBadge: 'Normal Admin',
      save: 'Save Changes',
      cancel: 'Cancel',
      delete: 'Delete',
      edit: 'Edit',
      addNew: 'Add New',
      confirmDeleteTitle: 'Confirm Permanent Deletion',
      confirmDeleteMsg: 'Are you sure you want to delete this record? This action cannot be undone.',
    },
  },
} as const;
