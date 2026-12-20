import { lazy } from 'react';

// Guarded, single-shot recovery for stale hashed chunks after a deployment.
const RELOAD_GUARD_KEY = 'cz_patient_chunk_recovery_at';
const RELOAD_GUARD_WINDOW_MS = 60_000;

export function isChunkLoadError(error) {
  if (!error) return false;
  const message = String(error?.message || error || '');
  return (
    error?.name === 'ChunkLoadError' ||
    /chunkloaderror/i.test(message) ||
    /failed to fetch dynamically imported module/i.test(message) ||
    /error loading dynamically imported module/i.test(message) ||
    /importing a module script failed/i.test(message) ||
    /dynamically imported module/i.test(message) ||
    /unexpected token ['"]?<|unexpected token <\/?html/i.test(message)
  );
}

async function clearStaleCachesAndServiceWorkers() {
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key).catch(() => false)));
    }
  } catch {
    // Cache API may be unavailable in restricted contexts
  }

  try {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.unregister().catch(() => false)));
    }
  } catch {
    // Service worker cleanup is best-effort
  }
}

/**
 * Clear stale caches/Service Workers and reload exactly once per session
 * (within a short window) so a bad cached chunk cannot cause a reload loop.
 * Returns false when a recovery reload has already been attempted.
 */
export async function recoverFromChunkLoadFailure() {
  if (typeof window === 'undefined') return false;

  let alreadyAttempted = false;
  try {
    const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || 0);
    alreadyAttempted = Boolean(last && Date.now() - last < RELOAD_GUARD_WINDOW_MS);
    if (!alreadyAttempted) sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
  } catch {
    // sessionStorage unavailable — still allow a single recovery attempt
  }
  if (alreadyAttempted) return false;

  await clearStaleCachesAndServiceWorkers();
  window.location.reload();
  return true;
}

/** React.lazy wrapper that recovers from stale-chunk failures automatically. */
export function lazyWithRetry(factory) {
  return lazy(async () => {
    try {
      return await factory();
    } catch (error) {
      if (!isChunkLoadError(error)) throw error;
      await recoverFromChunkLoadFailure();
      // Reload is triggered above; if guarded (already attempted) rethrow so
      // the ErrorBoundary renders its fallback instead of looping forever.
      throw error;
    }
  });
}
