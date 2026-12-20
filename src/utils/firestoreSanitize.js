/**
 * Firestore write sanitizer.
 *
 * Firestore rejects `undefined` values (even deeply nested ones) with
 * "Unsupported field value: undefined". UI state (portal config, image
 * fields, optional strings) frequently contains `undefined`, so every write
 * must be normalized first.
 *
 * - Drops keys whose value is `undefined` (recursively, including arrays).
 * - Converts optional image/media fields to "" (or [] for galleries) when unset.
 * - Preserves Firestore sentinels (serverTimestamp, FieldValue, Timestamp,
 *   DocumentReference), Date objects and other non-plain objects untouched.
 */

const STRING_IMAGE_FIELDS = new Set([
  'doctorImage',
  'logoUrl',
  'signatureUrl',
  'stampUrl',
  'avatarUrl',
  'doctorPhotoUrl',
  'backgroundImage',
  'heroImage',
  'coverImage',
  'imageUrl',
  'photoUrl',
  'logo',
  'image',
]);

const ARRAY_IMAGE_FIELDS = new Set([
  'galleryImages',
  'gallery',
  'images',
  'attachments',
  'heroGallery',
]);

const isPlainObject = (value) => {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

/**
 * @param {*} value any value destined for Firestore
 * @param {string} key parent field name (used for optional image normalization)
 * @returns {*} a Firestore-safe copy of `value`
 */
export function sanitizeForFirestore(value, key = '') {
  if (value === undefined) {
    if (ARRAY_IMAGE_FIELDS.has(key)) return [];
    if (STRING_IMAGE_FIELDS.has(key)) return '';
    return undefined;
  }

  if (value === null) {
    if (ARRAY_IMAGE_FIELDS.has(key)) return [];
    if (STRING_IMAGE_FIELDS.has(key)) return '';
    return null;
  }

  if (typeof value === 'function' || typeof value === 'symbol') return undefined;

  if (Array.isArray(value)) {
    return value
      .map((item) => sanitizeForFirestore(item, key))
      .filter((item) => item !== undefined);
  }

  if (typeof value !== 'object') return value;

  // Firestore FieldValue/Timestamp/DocumentReference/Date and similar objects
  // are opaque payloads — never expand them into plain objects.
  if (!isPlainObject(value)) return value;

  const out = {};
  Object.entries(value).forEach(([childKey, childValue]) => {
    const cleaned = sanitizeForFirestore(childValue, childKey);
    if (cleaned !== undefined) out[childKey] = cleaned;
  });
  return out;
}

/**
 * Convenience wrapper for document payload objects.
 * @param {object} payload
 * @returns {object}
 */
export const sanitizeFirestorePayload = (payload) => sanitizeForFirestore(payload) || {};

export default sanitizeForFirestore;
