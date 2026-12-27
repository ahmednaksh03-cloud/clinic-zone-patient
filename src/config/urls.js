export const PATIENT_PORTAL_BASE_URL = String(import.meta.env.VITE_PATIENT_PORTAL_BASE_URL || 'https://book.cliniczone-eg.com').replace(/\/+$/, '');

export const BRANDED_BOOKING_BASE_URL = 'https://book.cliniczone-eg.com';

export const getClinicSlugOrId = (clinic) =>
  String(
    clinic?.brandedSlug ||
    clinic?.publicSlug ||
    clinic?.slug ||
    clinic?.clinicCode ||
    clinic?.customClinicId ||
    clinic?.id ||
    ''
  ).trim();

export const getPatientPortalUrl = (clinicOrSlug) => {
  const key = typeof clinicOrSlug === 'string'
    ? clinicOrSlug
    : getClinicSlugOrId(clinicOrSlug);
  return `${PATIENT_PORTAL_BASE_URL}/clinic/${encodeURIComponent(key)}`;
};

/** Resolve branded host (`book.cliniczone-eg.com/alroz` or `alroz.cliniczone-eg.com`). */
export const resolveBrandedHostSlug = (host = '', pathname = '') => {
  const h = String(host || '').toLowerCase().trim();
  const segments = String(pathname || '').split('/').filter(Boolean);
  if (h === 'book.cliniczone-eg.com') {
    return segments[0] || '';
  }
  if (h.endsWith('.cliniczone-eg.com')) {
    const sub = h.replace(/\.cliniczone-eg\.com$/, '');
    if (!['www', 'clinic', 'book', 'app', 'api', 'admin'].includes(sub) && /^[a-z0-9-]{3,32}$/.test(sub)) {
      return sub;
    }
  }
  return '';
};
