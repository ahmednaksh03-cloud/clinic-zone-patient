// Patient Portal build-version watchdog.
// Detects a freshly deployed bundle while an old cached HTML is still active
// and clears stale caches before a single guarded reload.
const RELOAD_GUARD_KEY = 'cz_patient_reloaded_for_version';

async function clearStaleCachesAndServiceWorkers() {
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key).catch(() => false)));
    }
  } catch {
    // Ignore Cache API cleanup errors
  }

  try {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        registrations.map((reg) => {
          const scriptUrl = reg.active?.scriptURL || reg.installing?.scriptURL || reg.waiting?.scriptURL || '';
          if (scriptUrl.endsWith('/sw.js')) {
            return reg.update().catch(() => false);
          }
          return reg.unregister().catch(() => false);
        })
      );
    }
  } catch {
    // Ignore SW cleanup errors on restricted contexts
  }
}

async function checkRemoteVersion() {
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
      },
    });
    if (!res.ok) return;
    const data = await res.json();
    const remoteVersion = String(data?.version || '').trim();
    const localVersion =
      typeof __APP_BUILD_VERSION__ === 'string' ? __APP_BUILD_VERSION__ : '';
    if (!remoteVersion || !localVersion || remoteVersion === localVersion) {
      try {
        sessionStorage.removeItem(RELOAD_GUARD_KEY);
      } catch {
        // ignore
      }
      return;
    }

    // Prevent reload loops if a proxy still serves stale HTML once
    try {
      if (sessionStorage.getItem(RELOAD_GUARD_KEY) === remoteVersion) return;
      sessionStorage.setItem(RELOAD_GUARD_KEY, remoteVersion);
    } catch {
      // continue even if sessionStorage is unavailable
    }

    await clearStaleCachesAndServiceWorkers();
    window.location.reload();
  } catch {
    // Offline or transient network error — never break the app
  }
}

export function initVersionCheck() {
  if (typeof window === 'undefined' || import.meta.env.DEV) return;

  // Initial check shortly after boot
  void checkRemoteVersion();

  // Re-check periodically & when returning to the tab (focus/visibility)
  const intervalId = window.setInterval(() => {
    void checkRemoteVersion();
  }, 5 * 60 * 1000);

  const onVisible = () => {
    if (document.visibilityState === 'visible') {
      void checkRemoteVersion();
    }
  };
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('focus', onVisible);

  window.addEventListener(
    'pagehide',
    () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    },
    { once: true }
  );
}
