// بوابة المريض — الثيمات الاحترافية + تخصيص كامل من إعدادات الطبيب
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

export const PORTAL_FONT_OPTIONS = [
  { id: 'Cairo', label: 'Cairo', family: "'Cairo', sans-serif" },
  { id: 'Tajawal', label: 'Tajawal', family: "'Tajawal', sans-serif" },
  { id: 'IBM Plex Sans Arabic', label: 'IBM Plex Sans Arabic', family: "'IBM Plex Sans Arabic', sans-serif" },
  { id: 'Almarai', label: 'Almarai', family: "'Almarai', sans-serif" },
  { id: 'Readex Pro', label: 'Readex Pro', family: "'Readex Pro', sans-serif" },
];

const loadedFonts = new Set();
export function ensurePortalFontLoaded(fontFamily) {
  if (typeof document === 'undefined') return;
  const font = PORTAL_FONT_OPTIONS.find((f) => f.id === fontFamily)?.id || 'Cairo';
  if (loadedFonts.has(font)) return;
  const id = `portal-font-${font.replace(/\s+/g, '-').toLowerCase()}`;
  if (document.getElementById(id)) { loadedFonts.add(font); return; }
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font).replace(/%20/g, '+')}:wght@400;500;600;700;800&display=swap`;
  document.head.appendChild(link);
  loadedFonts.add(font);
}

function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return { r: parseInt(full.slice(0, 2), 16), g: parseInt(full.slice(2, 4), 16), b: parseInt(full.slice(4, 6), 16) };
}
function hexToRgba(hex, alpha = 1) {
  const rgb = hexToRgb(hex);
  if (!rgb) return `rgba(5, 150, 105, ${alpha})`;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}
function mix(hex, target, amount) {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const t = target === 'white' ? 255 : 0;
  const ch = (v) => Math.round(v + (t - v) * amount);
  return `#${[ch(rgb.r), ch(rgb.g), ch(rgb.b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
function isDarkColor(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return false;
  return (rgb.r * 299 + rgb.g * 587 + rgb.b * 114) / 1000 < 140;
}

export function normalizePortalThemeId(id) {
  return PORTAL_THEMES[id] ? id : DEFAULT_PORTAL_THEME_ID;
}

// إعدادات الطبيب هي المصدر الافتراضي — يتم تجاهل أي portalThemeOverride قديم يتعارض مع إعداد الطبيب.
export function getPatientThemeOverride() {
  return '';
}
export function clearPatientThemeOverride() {
  if (typeof window === 'undefined') return;
  try { window.localStorage.removeItem(PORTAL_THEME_OVERRIDE_KEY); } catch {}
}
export function setPatientThemeOverride() {
  // No-op: doctor configuration always takes precedence over legacy overrides
  clearPatientThemeOverride();
}

export function resolvePortalTheme(config = {}) {
  const id = normalizePortalThemeId(config.themeId || config.appearance?.themeId);
  const base = PORTAL_THEMES[id];
  const appearance = config.appearance || {};
  const primary = config.appearancePrimaryColor || appearance.primaryColor || base.colors.primary;
  const accent = config.appearanceAccentColor || appearance.accentColor || config.appearanceSecondaryColor || appearance.secondaryColor || base.colors.accent;
  const bg = config.appearanceBackgroundColor || appearance.backgroundColor || base.colors.bg;
  const dark = isDarkColor(bg);
  const surface = appearance.surfaceColor || (dark ? mix(bg, 'white', 0.08) : '#ffffff');
  const surfaceAlt = dark ? mix(bg, 'white', 0.13) : mix(primary, 'white', 0.94);
  const text = appearance.textColor || (dark ? '#eef6f2' : '#0f2922');
  const muted = dark ? mix(text, 'black', 0.32) : mix(text, 'white', 0.44);
  const border = dark ? mix(bg, 'white', 0.18) : mix(primary, 'white', 0.82);
  const soft = dark ? hexToRgba(primary, 0.18) : mix(primary, 'white', 0.9);
  const accentSoft = dark ? hexToRgba(accent, 0.18) : mix(accent, 'white', 0.88);
  const fontFamily = config.appearanceFontFamily || appearance.fontFamily || 'Cairo';

  return {
    ...base,
    dark,
    colors: {
      ...base.colors,
      primary,
      primaryDark: mix(primary, 'black', 0.18),
      primarySoft: soft,
      primaryGlow: hexToRgba(primary, 0.22),
      accent,
      accentSoft,
      accentGlow: hexToRgba(accent, 0.22),
      bg,
      surface,
      surfaceAlt,
      text,
      muted,
      border,
      soft,
      contrast: isDarkColor(primary) ? '#ffffff' : '#0b1b1a',
    },
    fontFamily,
  };
}

export function applyPortalTheme(themeIdOrConfig = DEFAULT_PORTAL_THEME_ID) {
  const config = typeof themeIdOrConfig === 'string' ? { themeId: themeIdOrConfig } : (themeIdOrConfig || {});
  // Always honor doctor config; clear any stale portalThemeOverride
  clearPatientThemeOverride();
  const theme = resolvePortalTheme(config);
  const font = PORTAL_FONT_OPTIONS.find((f) => f.id === theme.fontFamily)?.family || "'Cairo', sans-serif";
  ensurePortalFontLoaded(theme.fontFamily);

  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.theme = normalizePortalThemeId(config.themeId || config.appearance?.themeId);
    root.classList.toggle('theme-dark', !!theme.dark);
    root.classList.toggle('dark', !!theme.dark);
    root.style.setProperty('--portal-font-family', font);
    root.style.setProperty('--font-arabic', font);
    Object.entries(theme.colors).forEach(([key, value]) => {
      root.style.setProperty(`--portal-${key}`, value);
    });
    // Friendly aliases for customizer & components
    root.style.setProperty('--primary', theme.colors.primary);
    root.style.setProperty('--accent', theme.colors.accent);
    root.style.setProperty('--bg', theme.colors.bg);
    root.style.setProperty('--card', theme.colors.surface);
    root.style.setProperty('--text', theme.colors.text);
    root.style.setProperty('--font-family', font);
    document.body.style.fontFamily = font;
    document.body.style.backgroundColor = theme.colors.bg;
    document.body.style.color = theme.colors.text;
  }
  return theme;
}
