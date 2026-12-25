/**
 * Normalize any WhatsApp phone number to a valid https://wa.me/... link.
 * Strips spaces/symbols, converts 0020... to 20..., and converts 11-digit Egyptian
 * local numbers starting with 01 to 201... automatically.
 */
export function formatWhatsAppUrl(rawPhone, message = '') {
  const trimmed = String(rawPhone || '').trim();
  const hasIntlPlus = trimmed.startsWith('+');
  let digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0020')) digits = `20${digits.slice(4)}`;
  else if (digits.startsWith('00')) digits = digits.slice(2);
  else if (!hasIntlPlus) {
    if (digits.startsWith('01') && digits.length === 11) digits = `20${digits.slice(1)}`;
    else if (digits.startsWith('05') && digits.length === 10) digits = `966${digits.slice(1)}`;
    else if (digits.startsWith('0')) digits = `20${digits.slice(1)}`;
    else if (!digits.startsWith('20') && !digits.startsWith('966') && digits.length <= 10) digits = `20${digits}`;
  }
  const base = `https://wa.me/${digits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

/**
 * Strip tracking query strings (e.g., ?iqvp=..., ?igsh=..., ?fbclid=...)
 * and format clean display handles for social links.
 */
export function formatSocialHandle(rawUrl, platform) {
  const clean = String(rawUrl || '').trim();
  if (!clean) return '';
  if (platform === 'maps') return 'عرض الموقع';
  try {
    const normalized = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
    const u = new URL(normalized);
    if (platform === 'website') return u.hostname.replace(/^www\./i, '');
    const path = u.pathname.replace(/^\/+|\/+$/g, '').split('/')[0] || '';
    if (!path) return u.hostname.replace(/^www\./i, '');
    if (platform === 'instagram' || platform === 'tiktok') {
      return path.startsWith('@') ? path : `@${path}`;
    }
    return path;
  } catch {
    const noQuery = clean.split('?')[0].split('#')[0].replace(/\/+$/g, '');
    const last = noQuery.split('/').filter(Boolean).pop() || noQuery;
    if (platform === 'instagram' || platform === 'tiktok') {
      return last.startsWith('@') ? last : `@${last}`;
    }
    return last;
  }
}

export function ensureExternalUrl(rawUrl) {
  const clean = String(rawUrl || '').trim();
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean)) return clean;
  return `https://${clean}`;
}
