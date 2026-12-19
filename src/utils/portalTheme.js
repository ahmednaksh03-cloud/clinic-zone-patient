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

// 12 خطاً عربياً متنوعاً + خطان إنجليزيان عصريان (متطابقان مع لوحة الطبيب)
export const PORTAL_FONT_OPTIONS = [
  { id: 'Aref Ruqaa', family: "'Aref Ruqaa', serif", label: 'رقعة — واضح وكلاسيكي', labelEn: 'Aref Ruqaa — Arabic calligraphy', weights: '400;700' },
  { id: 'Cairo', family: "'Cairo', sans-serif", label: 'كايرو — عصري متوازن', labelEn: 'Cairo — Balanced modern', weights: '400;600;700' },
  { id: 'Tajawal', family: "'Tajawal', sans-serif", label: 'تجوال — ناعم ومقروء', labelEn: 'Tajawal — Smooth & readable', weights: '400;500;700' },
  { id: 'Almarai', family: "'Almarai', sans-serif", label: 'المراعي — هندسي واضح', labelEn: 'Almarai — Clear geometric', weights: '400;700' },
  { id: 'Readex Pro', family: "'Readex Pro', sans-serif", label: 'ريدكس — حديث ونظيف', labelEn: 'Readex Pro — Modern & clean', weights: '400;600;700' },
  { id: 'IBM Plex Sans Arabic', family: "'IBM Plex Sans Arabic', sans-serif", label: 'آي بي إم — تقني احترافي', labelEn: 'IBM Plex Sans Arabic — Technical', weights: '400;600;700' },
  { id: 'Changa', family: "'Changa', sans-serif", label: 'تشانجا — عريض وبارز', labelEn: 'Changa — Wide & bold', weights: '400;600;700' },
  { id: 'El Messiri', family: "'El Messiri', serif", label: 'المسيري — أنيق وكلاسيكي', labelEn: 'El Messiri — Elegant serif', weights: '400;600;700' },
  { id: 'Lalezar', family: "'Lalezar', cursive", label: 'لاله زار — عرضي قوي', labelEn: 'Lalezar — Display strong', weights: '400' },
  { id: 'Amiri', family: "'Amiri', serif", label: 'أميري — نسخ تقليدي فخم', labelEn: 'Amiri — Classic Naskh', weights: '400;700' },
  { id: 'Noto Kufi Arabic', family: "'Noto Kufi Arabic', sans-serif", label: 'نوتو كوفي — رسمي متناسق', labelEn: 'Noto Kufi — Formal', weights: '400;600;700' },
  { id: 'Rubik', family: "'Rubik', sans-serif", label: 'روبيك — دائري عصري', labelEn: 'Rubik — Rounded modern', weights: '400;600;700' },
  { id: 'Vazirmatn', family: "'Vazirmatn', sans-serif", label: 'فازيرمتن — هندسي مرن', labelEn: 'Vazirmatn — Flexible geometric', weights: '400;600;700' },
  { id: 'Plus Jakarta Sans', family: "'Plus Jakarta Sans', sans-serif", label: 'جاكارتا — إنجليزي عصري', labelEn: 'Plus Jakarta Sans — Modern Latin', weights: '400;600;700' },
  { id: 'Inter', family: "'Inter', sans-serif", label: 'إنتر — إنجليزي احترافي', labelEn: 'Inter — Professional Latin', weights: '400;500;600;700' },
];

export const PORTAL_ENGLISH_FONT_IDS = ['Plus Jakarta Sans', 'Inter'];

const loadedFonts = new Set();
export function ensurePortalFontLoaded(fontFamily) {
  if (typeof document === 'undefined') return;
  const entry = PORTAL_FONT_OPTIONS.find((f) => f.id === fontFamily) || PORTAL_FONT_OPTIONS[0];
  const font = entry.id;
  if (loadedFonts.has(font)) return;
  const id = `portal-font-${font.replace(/\s+/g, '-').toLowerCase()}`;
  if (document.getElementById(id)) { loadedFonts.add(font); return; }
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font).replace(/%20/g, '+')}:wght@${entry.weights || '400;600;700'}&display=swap`;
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
  // Dashboard appearance custom colors are synced into the portal config; keep
  // a direct fallback to clinics.settings.theme for older saved configurations.
  const dashboardTheme = config.theme || {};
  const primary = config.appearancePrimaryColor || appearance.primaryColor || dashboardTheme.customPrimary || base.colors.primary;
  const accent = config.appearanceAccentColor || appearance.accentColor || config.appearanceSecondaryColor || appearance.secondaryColor || dashboardTheme.customAccent || base.colors.accent;
  const bg = config.appearanceBackgroundColor || appearance.backgroundColor || dashboardTheme.customBg || base.colors.bg;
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
