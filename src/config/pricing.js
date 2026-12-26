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
    allowImages: a.allowImages !== false,
    allowPdf: !!a.allowPdf,
    maxFiles: Number(a.maxFiles ?? plan?.maxAttachments ?? 3),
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
  const k = String(key || '').toLowerCase();
  return (plans || []).find(p => String(p.key || p.id || '').toLowerCase() === k) || null;
};

export const resolvePlanForClinic = (plans, clinicOrSubscription) => {
  const src = clinicOrSubscription || {};
  const clinic = src.clinic || src;
  const sub = src.subscription || src;
  const raw = String(
    clinic.planId || clinic.planKey || clinic.subscriptionPlan || clinic.package || clinic.plan ||
    sub.planCode || sub.planId || sub.package || ''
  ).trim().toLowerCase();
  const list = Array.isArray(plans) && plans.length ? plans : DEFAULT_SUBSCRIPTION_PLANS;
  const find = (key) => (list || []).find((p) => {
    const pid = String(p.id || p.key || '').toLowerCase();
    const name = String(p.name || p.label || '').toLowerCase();
    return pid === key || name === key || name.startsWith(`${key} (`);
  });
  const direct = find(raw);
  if (direct) return direct;
  // Legacy billing-cycle names mapped to the equivalent tier
  if (raw.includes('year') || raw.includes('annual') || raw.includes('سنوي')) {
    return getPlanByKey(list, 'pro') || find('pro') || list[0] || DEFAULT_SUBSCRIPTION_PLANS[0];
  }
  if (raw.includes('half') || raw.includes('semi') || raw.includes('6') || raw.includes('نصف')) {
    return getPlanByKey(list, 'plus') || find('plus') || list[0] || DEFAULT_SUBSCRIPTION_PLANS[0];
  }
  return getPlanByKey(list, 'starter') || find('starter') || list[0] || DEFAULT_SUBSCRIPTION_PLANS[0];
};
