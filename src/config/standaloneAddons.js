/**
 * Independent (standalone) paid add-ons available to every clinic regardless of plan.
 * Firestore collections:
 *   - `standaloneAddons`: catalog with editable monthly/annual pricing (super admin)
 *   - `addonActivations`: per-clinic activation with cycle, expiry and featured status
 *   - `featuredClinicStats`: ad click/visit counters keyed by clinicId
 */

export const STANDALONE_ADDONS_COLLECTION = 'standaloneAddons';
export const FEATURED_CLINIC_STATS_COLLECTION = 'featuredClinicStats';
export const BRANDED_LINK_ADDON_ID = 'brandedLink';
export const FEATURED_CLINIC_ADDON_ID = 'featuredClinic';

export const ADDON_CYCLES = [
  { key: 'monthly', label: 'شهري', shortLabel: 'شهري', durationDays: 30, priceField: 'monthlyPrice' },
  { key: 'annual', label: 'سنوي', shortLabel: 'سنوي', durationDays: 365, priceField: 'annualPrice' },
];

export const CYCLE_AR_LABELS = { monthly: 'شهري', annual: 'سنوي' };

export const DEFAULT_STANDALONE_ADDONS = [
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
    order: 1,
  },
  {
    id: FEATURED_CLINIC_ADDON_ID,
    key: FEATURED_CLINIC_ADDON_ID,
    name: 'الظهور الإعلاني كعيادة مميزة على كلينيك زون',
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
    order: 2,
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

export const normalizeStandaloneAddons = (list) => {
  const source = Array.isArray(list) && list.length ? list : DEFAULT_STANDALONE_ADDONS;
  const byId = new Map(source.map(a => [String(a?.id || a?.key), a]));
  return DEFAULT_STANDALONE_ADDONS.map(def => {
    const live = byId.get(def.id) || {};
    return {
      ...def,
      ...live,
      id: def.id,
      key: def.id,
      name: live.name || def.name,
      shortDesc: live.shortDesc || def.shortDesc,
      description: live.description || def.description,
      monthlyPrice: getStandaloneAddonPrice({ ...def, ...live }, 'monthly'),
      annualPrice: getStandaloneAddonPrice({ ...def, ...live }, 'annual'),
      commissionPercent: Number(live.commissionPercent ?? def.commissionPercent) || 0,
      enabled: live.enabled !== false,
      visible: live.visible !== false,
    };
  });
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
  if (activation.status && activation.status !== 'active' && activation.status !== 'pending') return false;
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
