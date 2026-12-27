/**
 * Unified paid add-ons catalog for the entire Clinic Zone platform.
 * Single Firestore source of truth: `addons` (managed only in super admin «الإضافات»).
 *   - `addons`: catalog with editable name, description, monthly/annual price,
 *               sales-rep commission % and enabled status
 *   - `addonRequests`: add-on requests from clinics and the sales-rep registration form
 *   - `addonActivations`: per-clinic activation with cycle, expiry, branded slug
 *   - `featuredClinicStats`: ad click/visit counters keyed by clinicId
 *
 * Seeding happens at most once globally (guarded by `systemSettings/addonsCatalogSeededV3`).
 * Deleted catalog documents are NEVER re-created automatically.
 */

export const STANDALONE_ADDONS_COLLECTION = 'addons';
export const FEATURED_CLINIC_STATS_COLLECTION = 'featuredClinicStats';
export const SOCIAL_ADDON_ID = 'social';
export const BRANDED_LINK_ADDON_ID = 'brandedLink';
export const FEATURED_CLINIC_ADDON_ID = 'featuredClinic';
export const CATALOG_SEED_MARKER_DOC = 'addonsCatalogSeededV3';

// Legacy seeded catalog documents removed in the unified catalog migration.
export const LEGACY_ADDON_IDS = [
  'mobileApp', 'whatsappBot', 'smartBooking', 'medicalCloud', 'multiBranch',
  'mobile', 'whatsapp', 'qr', 'cloud', 'building',
];

export const LEGACY_ADDON_TITLES = [
  'تطبيق الجوال للطبيب والسكرتارية',
  'بوت واتساب الآلي وقياس رضا المرضى',
  'نظام الحجز الذكي وإدارة طابور الانتظار',
  'السحابة الطبية للأشعة والتحاليل',
  'إدارة الفروع وتعدد الأطباء',
];

export const ADDON_CYCLES = [
  { key: 'monthly', label: 'شهري', shortLabel: 'شهري', durationDays: 30, priceField: 'monthlyPrice' },
  { key: 'annual', label: 'سنوي', shortLabel: 'سنوي', durationDays: 365, priceField: 'annualPrice' },
];

export const CYCLE_AR_LABELS = { monthly: 'شهري', annual: 'سنوي' };

export const DEFAULT_STANDALONE_ADDONS = [
  {
    id: SOCIAL_ADDON_ID,
    key: SOCIAL_ADDON_ID,
    name: 'إدارة وسائل التواصل الاجتماعي',
    shortDesc: 'إدارة حسابات العيادة على منصات التواصل ونشر المحتوى ومتابعة التفاعل.',
    description: 'خدمة متكاملة لإدارة حسابات العيادة على إنستجرام وفيسبوك وواتساب، تشمل جدولة المنشورات والرد على الاستفسارات وتحليل التفاعل لزيادة حجوزات المرضى.',
    monthlyPrice: 200,
    annualPrice: 1800,
    commissionPercent: 20,
    enabled: true,
    visible: true,
    standalone: true,
    icon: 'social',
    code: 'CZ-SOC',
    features: [
      'إدارة حسابات إنستجرام وفيسبوك',
      'جدولة المنشورات والمحتوى الطبي',
      'الرد على استفسارات المرضى',
      'تقارير التفاعل والحجوزات',
    ],
    order: 1,
  },
  {
    id: BRANDED_LINK_ADDON_ID,
    key: BRANDED_LINK_ADDON_ID,
    name: 'الرابط الفرعي باسم العيادة (Branded Clinic Link)',
    shortDesc: 'رابط مباشر باسم عيادتك لصفحة العيادة والحجز مع عرض هويتك الكاملة.',
    description: 'احصل على رابط فرعي مخصص باسم عيادتك (مثل book.cliniczone-eg.com/alroz) وجاهز للعمل مع نطاقك الفرعي alroz.cliniczone-eg.com بمجرد تفعيل Wildcard DNS، مع عرض اسم العيادة واللوجو والتخصص والعنوان وروابط السوشيال ميديا وزر الحجز المباشر.',
    monthlyPrice: 150,
    annualPrice: 1200,
    commissionPercent: 20,
    enabled: true,
    visible: true,
    standalone: true,
    icon: 'Link2',
    code: 'CZ-BLINK',
    features: [
      'رابط فرعي مخصص باسم العيادة (Slug)',
      'جاهز لـ Wildcard DNS (subdomain)',
      'عرض اللوجو والاسم والتخصص والعنوان',
      'روابط إنستجرام / فيسبوك / واتساب',
      'زر حجز مباشر لصفحة العيادة',
    ],
    order: 2,
  },
  {
    id: FEATURED_CLINIC_ADDON_ID,
    key: FEATURED_CLINIC_ADDON_ID,
    name: 'الظهور الإعلاني كعيادة مميزة على كلينيك زون (Featured Clinic)',
    shortDesc: 'شارة «عيادة مميزة» وظهور بارز في الصفحة الرئيسية وبوابة المريض مع عدّاد زيارات.',
    description: 'أبرز عيادتك أمام آلاف المرضى في الصفحة الرئيسية وبوابة المريض ضمن قسم «عيادات مميزة وشريكة على كلينيك زون» مع شارة إعلان نشط وعدّاد لعدد النقرات والزيارات.',
    monthlyPrice: 300,
    annualPrice: 2500,
    commissionPercent: 20,
    enabled: true,
    visible: true,
    standalone: true,
    icon: 'Sparkles',
    code: 'CZ-FEAT',
    features: [
      'شارة «عيادة مميزة / إعلان نشط»',
      'ظهور تلقائي في الصفحة الرئيسية وبوابة المريض',
      'كرت إعلاني باللوجو والتخصص والمدينة',
      'زر «احجز موعدك الآن» مباشر لصفحة الحجز',
      'عدّاد عدد النقرات والزيارات لكل عيادة',
    ],
    order: 3,
  },
];

export const formatEGP = (n) => `${Number(n || 0).toLocaleString('en-US')} ج.م`;

export const getStandaloneAddonPrice = (addon, cycle = 'monthly') => {
  const def = DEFAULT_STANDALONE_ADDONS.find(a => a.id === addon?.id || a.key === addon?.key);
  if (cycle === 'annual') {
    return Number(addon?.annualPrice ?? addon?.priceAnnual ?? def?.annualPrice ?? 0) || 0;
  }
  return Number(addon?.monthlyPrice ?? addon?.priceMonthly ?? addon?.price ?? def?.monthlyPrice ?? 0) || 0;
};

export const getStandaloneAddonById = (list, id) =>
  (Array.isArray(list) ? list : []).find(a => String(a?.id || a?.key) === String(id)) || null;

/** Normalize catalog docs exactly as stored — never re-inject deleted defaults. */
export const normalizeStandaloneAddons = (list) => {
  if (!Array.isArray(list)) return [];
  return list.filter(a => a && !a.deleted).map((a, idx) => {
    const def = DEFAULT_STANDALONE_ADDONS.find(d => d.id === String(a.id || a.key));
    const monthlyPrice = getStandaloneAddonPrice(a, 'monthly');
    const annualPrice = getStandaloneAddonPrice(a, 'annual');
    return {
      ...def,
      ...a,
      id: String(a.id || a.key || def?.id || `addon_${idx}`),
      key: String(a.id || a.key || def?.id || `addon_${idx}`),
      name: String(a.name || a.title || def?.name || a.id || ''),
      shortDesc: a.shortDesc || a.description || def?.shortDesc || '',
      description: a.description || a.shortDesc || def?.description || '',
      monthlyPrice,
      annualPrice,
      commissionPercent: Number(a.commissionPercent ?? def?.commissionPercent ?? 20) || 0,
      enabled: a.enabled !== false,
      visible: (a.visible !== false) && (a.enabled !== false),
      order: Number(a.order ?? def?.order ?? idx + 1),
      standalone: a.standalone !== false,
    };
  }).sort((a, b) => a.order - b.order);
};

export const getActivationExpiryMs = (activation) => {
  if (!activation) return 0;
  if (activation.expiresAt) {
    const t = typeof activation.expiresAt === 'object' && typeof activation.expiresAt.toDate === 'function'
      ? activation.expiresAt.toDate().getTime()
      : new Date(activation.expiresAt).getTime();
    if (Number.isFinite(t)) return t;
  }
  const start = activation.activatedAt ? new Date(activation.activatedAt).getTime() : Date.now();
  const days = activation.cycle === 'annual' ? 365 : 30;
  return start + days * 24 * 60 * 60 * 1000;
};

export const isAddonActivationActive = (activation, now = Date.now()) => {
  if (!activation || activation.active === false || activation.status === 'expired') return false;
  if (activation.status && activation.status !== 'active') return false;
  const expiry = getActivationExpiryMs(activation);
  return !expiry || expiry > now;
};

export const getClinicAddonActivation = (activations, addonId, clinicId) =>
  (Array.isArray(activations) ? activations : []).find(a =>
    String(a?.addonId || a?.addonSlug || a?.id) === String(addonId) &&
    String(a?.clinicId) === String(clinicId)
  ) || null;

export const sanitizeClinicSlug = (raw) => {
  const cleaned = String(raw || '').trim().toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return cleaned;
};

const RESERVED_SLUGS = new Set(['admin', 'api', 'login', 'booking', 'dashboard', 'clinic', 'rep', 'sales', 'www', 'app', 'static', 'assets', 'superadmin', 'doctor', 'patient']);

export const isValidClinicSlug = (slug) => {
  const s = sanitizeClinicSlug(slug);
  return s.length >= 3 && !RESERVED_SLUGS.has(s);
};

export const getBrandedClinicUrls = (slug) => {
  const s = sanitizeClinicSlug(slug);
  if (!s) return null;
  return {
    slug: s,
    path: `/${s}`,
    bookingPath: `/${s}/booking`,
    classicPath: `/clinic/${s}`,
    brandedHost: `https://${s}.cliniczone-eg.com`,
    bookingHost: 'https://book.cliniczone-eg.com',
    bookingUrl: `https://book.cliniczone-eg.com/${s}`,
    dashboardUrl: `https://book.cliniczone-eg.com/${s}/booking`,
    wildcardReadyUrl: `https://${s}.cliniczone-eg.com`,
  };
};

export const getClinicDisplayName = (clinic, config) =>
  String(config?.hero?.clinicName || config?.clinicName || clinic?.name || clinic?.clinicName || '').trim();

export const getClinicDisplaySpecialty = (clinic, config) =>
  String(config?.hero?.specialty || config?.specialty || clinic?.specialty || '').trim();

export const getClinicDisplayAddress = (clinic, config) =>
  String(config?.contact?.address || config?.address || clinic?.address || '').trim();

export const getClinicSocialLinks = (clinic, config) => ({
  instagram: String(config?.social?.instagram || config?.socialLinks?.instagram || config?.contact?.instagram || clinic?.instagram || '').trim(),
  facebook: String(config?.social?.facebook || config?.socialLinks?.facebook || config?.contact?.facebook || clinic?.facebook || '').trim(),
  whatsapp: String(config?.social?.whatsapp || config?.socialLinks?.whatsapp || config?.contact?.whatsapp || config?.contact?.contactWhatsAppNumber || clinic?.whatsapp || '').trim(),
});
