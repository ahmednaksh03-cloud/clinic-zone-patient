/**
 * Plan attachment policy mirrored from the shared Clinic Zone pricing config.
 * Live plan values come from Firestore `subscriptionPlans`.
 */

export const DEFAULT_SUBSCRIPTION_PLANS = [
  { key: 'starter', name: 'Starter', maxSeats: 1, prices: { monthly: 299, semiannual: 1599, annual: 2999 },
    attachments: { allowImages: true, allowPdf: false, maxFiles: 3, allowExtraStorage: false } },
  { key: 'plus', name: 'Plus', maxSeats: 5, prices: { monthly: 399, semiannual: 2149, annual: 3999 },
    attachments: { allowImages: true, allowPdf: true, maxFiles: 5, allowExtraStorage: false } },
  { key: 'pro', name: 'Pro', maxSeats: 15, prices: { monthly: 499, semiannual: 2699, annual: 4999 },
    attachments: { allowImages: true, allowPdf: true, maxFiles: 12, allowExtraStorage: true } },
];

export const getAttachmentPolicy = (plan) => {
  const a = plan?.attachments || {};
  return {
    allowImages: !!plan && a.allowImages !== false,
    allowPdf: !!a.allowPdf,
    maxFiles: plan ? Math.max(0, Math.floor(Number(a.maxFiles ?? plan.maxAttachments ?? 0) || 0)) : 0,
    allowExtraStorage: !!a.allowExtraStorage,
  };
};

export const canUploadFile = (file, plan) => {
  const policy = getAttachmentPolicy(plan);
  const name = String(file?.name || '').toLowerCase();
  const type = String(file?.type || '').toLowerCase();
  const isImage = type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|heic|heif)$/i.test(name);
  const isPdf = type === 'application/pdf' || name.endsWith('.pdf');
  if (isPdf && !policy.allowPdf) return { ok: false, reason: 'pdf_not_allowed' };
  if (!isImage && !isPdf) return { ok: false, reason: 'type_not_allowed' };
  if (isImage && !policy.allowImages) return { ok: false, reason: 'images_not_allowed' };
  return { ok: true, kind: isPdf ? 'pdf' : 'image', policy };
};

export const PLAN_LIMIT_MESSAGE_AR = {
  pdf_not_allowed: 'باقة Starter تدعم الصور فقط ولا تسمح بملفات PDF. يرجى الترقية إلى Plus أو Pro لإرفاق ملفات PDF.',
  type_not_allowed: 'نوع الملف غير مدعوم. المسموح: صور JPG/PNG/WebP أو PDF (حسب الباقة).',
  images_not_allowed: 'هذه الباقة لا تسمح برفع الصور.',
  max_files: (max) => `تم الوصول إلى الحد الأقصى للمرفقات في باقتك (${max} ملفات). يرجى حذف مرفق أو ترقية الباقة لرفع عدد أكبر.`,
};

export const getPlanByKey = (plans, key) => {
  const normalized = String(key ?? '').trim().toLowerCase();
  if (!normalized) return null;
  return (Array.isArray(plans) ? plans : []).find(plan =>
    [plan?.id, plan?.key, plan?.name, plan?.label].some(value =>
      String(value ?? '').trim().toLowerCase() === normalized
    )
  ) || null;
};

export const resolvePlanForClinic = (plans, clinicOrSubscription) => {
  const source = clinicOrSubscription || {};
  const clinic = source.clinic || source;
  const subscription = source.subscription || clinic.subscription || {};
  // Resolve identifiers against the live collection. A missing plan must not
  // silently inherit another plan's limits or a locally seeded default.
  const candidates = [
    clinic.planId, clinic.planKey, clinic.subscriptionPlan, clinic.planName,
    clinic.plan, clinic.package, subscription.planId, subscription.planKey,
    subscription.planCode, subscription.planName, subscription.package
  ];
  for (const candidate of candidates) {
    if (typeof candidate !== 'string') continue;
    const plan = getPlanByKey(plans, candidate);
    if (plan) return plan;
  }
  // Older clinic records stored only the billing period. Preserve the
  // historical tier mapping only when no other plan identifier is present.
  const identifiers = candidates.filter(value => typeof value === 'string' && value.trim());
  const legacyTier = value => ({
    monthly: 'starter', 'شهري': 'starter',
    halfyear: 'plus', semiannual: 'plus', semi_annual: 'plus', '6 أشهر': 'plus',
    yearly: 'pro', annual: 'pro', 'سنوي': 'pro'
  })[value.trim().toLowerCase()];
  if (identifiers.length && identifiers.every(value => legacyTier(value))) {
    return getPlanByKey(plans, legacyTier(identifiers[0]));
  }
  return null;
};
