// بوابة المريض — الثيمات الاحترافية (نفس المعرّفات المستخدمة في إعدادات الطبيب)
export const PORTAL_THEMES = {
  'emerald-white': {
    id: 'emerald-white',
    name: 'الطبي النقي',
    dark: false,
    colors: { bg: '#f4fbf7', surface: '#ffffff', text: '#123a2d', muted: '#5b7a6f', primary: '#059669', primaryDark: '#047857', contrast: '#ffffff', soft: '#d1fae5', border: '#c9eadb', accent: '#10b981' },
  },
  'sky-blue': {
    id: 'sky-blue',
    name: 'السماوي الحديث',
    dark: false,
    colors: { bg: '#f2f8ff', surface: '#ffffff', text: '#102a43', muted: '#5b7489', primary: '#0284c7', primaryDark: '#0369a1', contrast: '#ffffff', soft: '#e0f2fe', border: '#cfe6f7', accent: '#0ea5e9' },
  },
  'mint-sage': {
    id: 'mint-sage',
    name: 'النعناعي الهادئ',
    dark: false,
    colors: { bg: '#f4f7f2', surface: '#ffffff', text: '#294034', muted: '#6b7f72', primary: '#5b8c6e', primaryDark: '#46765a', contrast: '#ffffff', soft: '#e7f2e9', border: '#d8e5da', accent: '#7ba98b' },
  },
  'navy-gold': {
    id: 'navy-gold',
    name: 'الكلاسيكي الفاخر',
    dark: true,
    colors: { bg: '#0b1b33', surface: '#12294a', text: '#f6e7b4', muted: '#c7d2e3', primary: '#d4af37', primaryDark: '#b8912b', contrast: '#0b1b33', soft: '#203b63', border: '#3d5b85', accent: '#f1c75b' },
  },
  'dark-emerald': {
    id: 'dark-emerald',
    name: 'الليلي العصري',
    dark: true,
    colors: { bg: '#0b1410', surface: '#12211a', text: '#e6f5ec', muted: '#9db8aa', primary: '#34d399', primaryDark: '#10b981', contrast: '#06110c', soft: '#18352a', border: '#24503e', accent: '#6ee7b7' },
  },
};

export const DEFAULT_PORTAL_THEME_ID = 'emerald-white';
export const PORTAL_THEME_OVERRIDE_KEY = 'portalThemeOverride';

export function normalizePortalThemeId(id) {
  return PORTAL_THEMES[id] ? id : DEFAULT_PORTAL_THEME_ID;
}

export function getPatientThemeOverride() {
  if (typeof window === 'undefined') return '';
  try {
    const value = window.localStorage.getItem(PORTAL_THEME_OVERRIDE_KEY) || '';
    return PORTAL_THEMES[value] ? value : '';
  } catch {
    return '';
  }
}

export function setPatientThemeOverride(id) {
  if (typeof window === 'undefined') return;
  try {
    if (!id) window.localStorage.removeItem(PORTAL_THEME_OVERRIDE_KEY);
    else window.localStorage.setItem(PORTAL_THEME_OVERRIDE_KEY, normalizePortalThemeId(id));
  } catch {
    // localStorage may be disabled — theme still applies for this session
  }
}

export function applyPortalTheme(themeId) {
  const id = normalizePortalThemeId(themeId);
  const theme = PORTAL_THEMES[id];
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.theme = id;
    root.classList.toggle('theme-dark', !!theme.dark);
    Object.entries(theme.colors).forEach(([key, value]) => {
      root.style.setProperty(`--portal-${key}`, value);
    });
  }
  return theme;
}
