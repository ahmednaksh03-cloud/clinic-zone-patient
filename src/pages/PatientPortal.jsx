import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { storageEngine } from '../cloud-storage/storageEngine';
import {
  COLLECTIONS,
  onCollectionSnapshot,
  featuredClinicStatsApi,
} from '../cloud-storage/firebaseAdapter';
import FeaturedClinicsSection from '../components/FeaturedClinicsSection';
import { applyPortalTheme } from '../utils/portalTheme';
import { formatWhatsAppUrl, formatSocialHandle, ensureExternalUrl } from '../utils/whatsapp';
import InteractiveLightbox from '../components/InteractiveLightbox';
import {
  Calendar,
  User,
  Star,
  MapPin,
  Phone,
  Mail,
  Clock,
  Shield,
  Menu,
  X,
  BadgeCheck,
  Stethoscope,
  Sparkles,
  Image as ImageIcon,
  MessageCircle,
  ExternalLink,
  ChevronDown,
  Award,
  Heart,
  Activity,
  MessageSquare,
  History,
  Zap,
  ArrowUpLeft,
  CheckCircle2,
  Globe,
} from 'lucide-react';

const InstagramIcon = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
  </svg>
);

const FacebookIcon = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
  </svg>
);

const TikTokIcon = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.2a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.81a8.28 8.28 0 0 0 4.83 1.54V6.9a4.85 4.85 0 0 1-1.07-.21z" />
  </svg>
);

const YouTubeIcon = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.5A3.02 3.02 0 0 0 .5 6.19 31.6 31.6 0 0 0 0 12a31.6 31.6 0 0 0 .5 5.81 3.02 3.02 0 0 0 2.12 2.14c1.88.5 9.38.5 9.38.5s7.5 0 9.38-.5a3.02 3.02 0 0 0 2.12-2.14A31.6 31.6 0 0 0 24 12a31.6 31.6 0 0 0-.5-5.81zM9.55 15.57V8.43L15.82 12l-6.27 3.57z" />
  </svg>
);

const DAY_LABELS = {
  saturday: 'السبت',
  sunday: 'الأحد',
  monday: 'الاثنين',
  tuesday: 'الثلاثاء',
  wednesday: 'الأربعاء',
  thursday: 'الخميس',
  friday: 'الجمعة',
};

const PORTAL_DAY_KEYS = ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
const JS_DAY_TO_KEY = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const ICON_MAP = {
  Stethoscope,
  Sparkles,
  Heart,
  Activity,
  Award,
  Star,
  User,
  Zap,
  MessageSquare,
  History,
  Clock,
  Shield,
};

const SERVICE_CARD_ACCENTS = [
  { top: 'var(--portal-primary)', tint: 'var(--portal-primarySoft, var(--portal-soft))', badgeText: 'var(--portal-primary)' },
  { top: 'var(--portal-accent)', tint: 'var(--portal-accentSoft, var(--portal-soft))', badgeText: 'var(--portal-accent)' },
  { top: '#0ea5e9', tint: 'rgba(14, 165, 233, 0.12)', badgeText: '#0284c7' },
  { top: '#8b5cf6', tint: 'rgba(139, 92, 246, 0.12)', badgeText: '#7c3aed' },
  { top: '#f59e0b', tint: 'rgba(245, 158, 11, 0.12)', badgeText: '#d97706' },
  { top: '#ec4899', tint: 'rgba(236, 72, 153, 0.12)', badgeText: '#db2777' },
];

function resolveIcon(name, fallback = Stethoscope) {
  if (typeof name === 'string' && ICON_MAP[name]) return ICON_MAP[name];
  return fallback;
}

function toMinutes(value) {
  const [h, m] = String(value || '').split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function isDayClosed(day) {
  return day?.closed === true || day?.enabled === false;
}

function isTimeWithinHours(day, date = new Date()) {
  if (!day || isDayClosed(day)) return false;
  const from = toMinutes(day.from || day.open);
  const to = toMinutes(day.to || day.close);
  if (from === null || to === null || to <= from) return false;
  const nowMinutes = date.getHours() * 60 + date.getMinutes();
  return nowMinutes >= from && nowMinutes < to;
}

function formatPortalTime12(value) {
  const minutes = toMinutes(value);
  if (minutes === null) return '--:--';
  const h24 = Math.floor(minutes / 60);
  const mm = String(minutes % 60).padStart(2, '0');
  const period = h24 >= 12 ? 'مساءً' : 'صباحاً';
  const h12 = h24 % 12 || 12;
  return `${h12}:${mm} ${period}`;
}

function normalizeServices(config) {
  const list = Array.isArray(config?.services) ? config.services : [];
  return list.filter((s) => s && s.enabled !== false);
}

function normalizeGallery(config) {
  const fromHero = Array.isArray(config?.hero?.gallery) ? config.hero.gallery : [];
  const fromRoot = Array.isArray(config?.gallery) ? config.gallery : [];
  const merged = [...fromRoot, ...fromHero].filter(Boolean);
  return Array.from(new Set(merged)).slice(0, 12);
}

export default function PatientPortal({ clinicInfo, basePath = '' }) {
  const navigate = useNavigate();
  const clinicBasePath = basePath || `/clinic/${clinicInfo?.slug || ''}`;
  const [featuredClinics, setFeaturedClinics] = useState([]);
  const [featuredActivations, setFeaturedActivations] = useState([]);
  const [featuredStats, setFeaturedStats] = useState([]);
  const [config, setConfig] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewForm, setReviewForm] = useState({ name: '', rating: 5, comment: '' });
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMsg, setReviewMsg] = useState({ type: '', text: '' });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState('');
  const [now, setNow] = useState(() => new Date());

  const sectionRefs = {
    hero: useRef(null),
    doctor: useRef(null),
    services: useRef(null),
    gallery: useRef(null),
    schedule: useRef(null),
    contact: useRef(null),
  };

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  // «عيادات مميزة وشريكة على كلينيك زون» — live from Firestore standalone add-on activations
  useEffect(() => {
    const unsubs = [];
    try {
      unsubs.push(onCollectionSnapshot(COLLECTIONS.CLINICS, (docs) => setFeaturedClinics(docs || [])));
      unsubs.push(onCollectionSnapshot(COLLECTIONS.ADDON_ACTIVATIONS, (docs) => setFeaturedActivations(docs || [])));
      unsubs.push(featuredClinicStatsApi.onSnapshot((docs) => setFeaturedStats(docs || [])));
    } catch (e) {
      console.warn('[PatientPortal] Featured clinics listener unavailable:', e?.message || e);
    }
    return () => unsubs.forEach(fn => { try { fn?.(); } catch {} });
  }, []);

  useEffect(() => {
    let mounted = true;
    if (!clinicInfo) return;

    const load = async () => {
      try {
        const portalConfig = await storageEngine.getConfig();
        if (mounted) {
          // Dashboard appearance settings are the fallback source for brand colors.
          const merged = {
            ...(clinicInfo?.settings?.theme ? { theme: clinicInfo.settings.theme } : {}),
            ...(portalConfig || {}),
          };
          setConfig(merged);
          applyPortalTheme(merged);
        }
      } catch (e) {
        console.error('Failed to load portal config:', e);
        if (mounted) setConfig({});
      }

      try {
        setLoadingReviews(true);
        const rv = await storageEngine.getVerifiedReviews();
        if (mounted) setReviews(Array.isArray(rv) ? rv : []);
      } catch (e) {
        console.error('Failed to load reviews:', e);
        if (mounted) setReviews([]);
      } finally {
        if (mounted) setLoadingReviews(false);
      }
    };

    load();

    // Live reviews stream — shows every review saved under the clinic
    // (including the ones patients add from this page) in real time.
    const unsubReviews = storageEngine.onClinicReviewsChange?.((rv) => {
      if (!mounted) return;
      setReviews(Array.isArray(rv) ? rv : []);
      setLoadingReviews(false);
    });
    const unsub = storageEngine.onConfigChange((next) => {
      if (mounted) {
        const merged = {
          ...(clinicInfo?.settings?.theme ? { theme: clinicInfo.settings.theme } : {}),
          ...(next || {}),
        };
        setConfig(merged);
        applyPortalTheme(merged);
      }
    });

    return () => {
      mounted = false;
      try { unsub?.(); } catch {}
      try { unsubReviews?.(); } catch {}
    };
  }, [clinicInfo]);

  const clinicName = config?.clinicName || clinicInfo?.name || 'العيادة';
  const doctorName = config?.doctorName || config?.hero?.doctorName || clinicInfo?.doctorName || '';
  const specialty = config?.specialty || config?.hero?.specialty || clinicInfo?.specialty || 'رعاية طبية متخصصة';
  const coverImage = config?.heroBackgroundImage || config?.hero?.backgroundImage || clinicInfo?.bannerUrl || '';
  const doctorImage = config?.doctorImage || config?.hero?.doctorImage || clinicInfo?.doctorPhotoUrl || '';
  const logo = config && typeof config.logoUrl === 'string'
    ? config.logoUrl
    : (config?.appearance?.logo || clinicInfo?.logoUrl || clinicInfo?.logo || '');
  useEffect(() => {
    const fontName = config?.appearanceFontFamily || config?.appearance?.fontFamily;
    if (fontName && typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--portal-font-family', `'${fontName}', sans-serif`);
      if (!document.getElementById('cz-portal-google-fonts')) {
        const link = document.createElement('link');
        link.id = 'cz-portal-google-fonts';
        link.rel = 'stylesheet';
        link.href = 'https://fonts.googleapis.com/css2?family=Aref+Ruqaa:wght@400;700&family=Cairo:wght@400;600;700;800&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Tajawal:wght@400;500;700;800&display=swap';
        document.head.appendChild(link);
      }
    }
  }, [config?.appearanceFontFamily, config?.appearance?.fontFamily]);
  const doctorBio = config?.doctorBio || config?.hero?.doctorBio || '';
  const doctorQualifications = config?.doctorQualifications || config?.hero?.doctorQualifications || '';
  const services = useMemo(() => normalizeServices(config), [config]);
  const gallery = useMemo(() => normalizeGallery(config), [config]);
  const workingHours = config?.workingHours || {};
  const contact = config?.contact || {};
  const phone = contact.phone || clinicInfo?.phone || '';
  const whatsapp = contact.whatsapp || config?.contactWhatsAppNumber || phone || '';
  const email = contact.email || clinicInfo?.email || '';
  const address = contact.address || clinicInfo?.address || '';
  const mapUrl = contact.mapUrl || config?.contactMapEmbedUrl || clinicInfo?.mapUrl || '';
  const facebookUrl = contact.facebook || config?.contactFacebookUrl || '';
  const instagramUrl = contact.instagram || config?.contactInstagramUrl || '';
  const tiktokUrl = contact.tiktok || config?.contactTikTokUrl || '';
  const youtubeUrl = contact.youtube || config?.contactYouTubeUrl || '';
  const websiteUrl = contact.website || config?.contactWebsiteUrl || '';
  const bookingMode = (config?.bookingMode || config?.booking?.bookingMode) === 'queue' ? 'queue' : 'slots';
  const isQueueMode = bookingMode === 'queue';
  const socialCards = [
    facebookUrl && { id: 'facebook', label: 'فيسبوك', handle: formatSocialHandle(facebookUrl, 'facebook'), url: ensureExternalUrl(facebookUrl), bg: '#1877F2', Icon: FacebookIcon },
    instagramUrl && { id: 'instagram', label: 'إنستجرام', handle: formatSocialHandle(instagramUrl, 'instagram'), url: ensureExternalUrl(instagramUrl), bg: 'linear-gradient(135deg, #F58529 0%, #DD2A7B 55%, #8134AF 100%)', Icon: InstagramIcon },
    mapUrl && { id: 'maps', label: 'خرائط جوجل', handle: formatSocialHandle(mapUrl, 'maps'), url: ensureExternalUrl(mapUrl), bg: '#059669', Icon: MapPin },
    tiktokUrl && { id: 'tiktok', label: 'تيك توك', handle: formatSocialHandle(tiktokUrl, 'tiktok'), url: ensureExternalUrl(tiktokUrl), bg: '#111827', Icon: TikTokIcon },
    youtubeUrl && { id: 'youtube', label: 'يوتيوب', handle: formatSocialHandle(youtubeUrl, 'youtube'), url: ensureExternalUrl(youtubeUrl), bg: '#FF0000', Icon: YouTubeIcon },
    websiteUrl && { id: 'website', label: 'الموقع الإلكتروني', handle: formatSocialHandle(websiteUrl, 'website'), url: ensureExternalUrl(websiteUrl), bg: 'var(--portal-primary)', Icon: Globe },
  ].filter(Boolean);
  const bookingEnabled = config?.booking?.enabled ?? config?.bookingEnabled ?? true;
  const servicesVisible = (config?.features?.showServices ?? config?.servicesEnabled ?? true) !== false;
  const reviewsVisible = (config?.features?.showReviews ?? config?.featuresReviews ?? true) !== false;

  const reviewsAvg = useMemo(() => (
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / reviews.length
      : 0
  ), [reviews]);

  const handleSubmitReview = async (e) => {
    e?.preventDefault?.();
    if (submittingReview) return;
    setReviewMsg({ type: '', text: '' });
    try {
      setSubmittingReview(true);
      await storageEngine.submitPortalReview({
        name: reviewForm.name,
        rating: reviewForm.rating,
        comment: reviewForm.comment,
      });
      setReviewForm({ name: '', rating: 5, comment: '' });
      setReviewMsg({ type: 'success', text: 'تم إرسال تقييمك بنجاح، شكراً لك!' });
      window.setTimeout(() => setShowReviewModal(false), 1200);
    } catch (err) {
      console.error('Submit review error:', err);
      setReviewMsg({ type: 'error', text: err?.message || 'فشل إرسال التقييم، حاول مرة أخرى' });
    } finally {
      setSubmittingReview(false);
    }
  };
  const workingHoursVisible = (config?.workingHoursEnabled ?? true) !== false;
  const currentDayKey = JS_DAY_TO_KEY[now.getDay()];
  const todayHours = workingHours?.[currentDayKey] || {};
  const todayClosed = isDayClosed(todayHours);
  const openNow = isTimeWithinHours(todayHours, now);
  const consultationDuration = Number(config?.booking?.slotDuration || config?.bookingSlotDuration || 30) || 30;

  // Image customization settings
  const imgCfg = config?.imageSettings || {};
  const logoSizePx = imgCfg.logoSize === 'sm' ? 38 : imgCfg.logoSize === 'lg' ? 54 : 44;
  const logoRadiusClass = imgCfg.logoShape === 'circle' ? 'rounded-full' : imgCfg.logoShape === 'square' ? 'rounded-lg' : 'rounded-2xl';
  const logoFitClass = imgCfg.logoFit === 'contain' ? 'object-contain p-1' : 'object-cover';

  const heroMinHeightClass = imgCfg.coverHeight === 'compact' ? 'min-h-[430px] py-10' : imgCfg.coverHeight === 'tall' ? 'min-h-[600px] py-16 md:py-24' : 'min-h-[500px] py-12 md:py-16';
  const coverPosStyle = { objectPosition: imgCfg.coverPosition === 'top' ? 'center top' : imgCfg.coverPosition === 'bottom' ? 'center bottom' : 'center center' };
  const coverOverlayOpacity = typeof imgCfg.coverOverlayOpacity === 'number' ? imgCfg.coverOverlayOpacity : 0.72;

  const doctorSizeClass = imgCfg.doctorSize === 'sm' ? 'max-w-[270px]' : imgCfg.doctorSize === 'lg' ? 'max-w-[390px]' : 'max-w-[330px]';
  const doctorAspectClass = imgCfg.doctorAspect === '1/1' ? 'aspect-square' : imgCfg.doctorAspect === '3/4' ? 'aspect-[3/4]' : 'aspect-[4/5]';
  const doctorShapeClass = imgCfg.doctorShape === 'circle'
    ? 'rounded-full'
    : imgCfg.doctorShape === 'arch'
      ? 'rounded-t-[48%] rounded-b-[28px]'
      : imgCfg.doctorShape === 'soft'
        ? 'rounded-[32px]'
        : 'rounded-tl-[48px] rounded-br-[48px] rounded-tr-2xl rounded-bl-2xl';
  const doctorImgPos = imgCfg.doctorPosition === 'center' ? 'object-center' : 'object-top';
  const galleryAspectClass = imgCfg.galleryAspect === '16/9' ? 'aspect-video' : imgCfg.galleryAspect === '1/1' ? 'aspect-square' : 'aspect-[4/3]';

  const defaultHeroStats = useMemo(() => [
    { id: crypto.randomUUID(), label: 'سنوات الخبرة', value: '10+', icon: 'Award' },
    { id: crypto.randomUUID(), label: 'مرضى سعداء', value: '1500+', icon: 'Heart' },
    { id: crypto.randomUUID(), label: 'تقييم المرضى', value: reviews.length > 0 ? '4.9 ★' : 'رعاية مميزة', icon: 'Star' },
  ], [reviews.length]);

  // Stats come straight from the doctor's saved configuration and update live.
  const statsList = useMemo(() => {
    const configured = Array.isArray(config?.heroStats) ? config.heroStats : [];
    const source = configured.length > 0
      ? configured
      : (config?.heroEnabled === false ? [] : defaultHeroStats);
    return source
      .filter((stat) => stat && stat.visible !== false)
      .map((stat, index) => ({
        id: String(stat.id || `stat_${index + 1}`),
        label: String(stat.label ?? ''),
        value: String(stat.value ?? ''),
        icon: typeof stat.icon === 'string' && stat.icon
          ? stat.icon
          : ['Award', 'Heart', 'Star'][index % 3],
      }));
  }, [config, defaultHeroStats]);

  const scrollTo = (key) => {
    const el = sectionRefs[key]?.current;
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setMobileMenuOpen(false);
  };

  const handleBookService = (serviceId = '') => {
    const qs = serviceId ? `?service=${encodeURIComponent(serviceId)}` : '';
    navigate(`${clinicBasePath}/booking${qs}`);
  };

  const whatsappLink = whatsapp ? formatWhatsAppUrl(whatsapp) : '';

  return (
    <div
      className="min-h-screen transition-colors duration-300"
      style={{ backgroundColor: 'var(--portal-bg)', color: 'var(--portal-text)', fontFamily: 'var(--portal-font-family, var(--font-arabic))' }}
    >
      {/* Top Navbar */}
      <header
        className="portal-mobile-header sticky top-0 z-40 border-b shadow-sm"
        style={{ backgroundColor: 'var(--portal-surface)', borderColor: 'var(--portal-border)', color: 'var(--portal-text)' }}
      >
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`${logoRadiusClass} flex items-center justify-center overflow-hidden shrink-0 border shadow-sm`}
              style={{
                width: `${logoSizePx}px`,
                height: `${logoSizePx}px`,
                background: logo ? 'var(--portal-surface)' : 'linear-gradient(135deg, var(--portal-primary), var(--portal-accent))',
                borderColor: 'var(--portal-border)',
                color: 'var(--portal-contrast)',
              }}
            >
              {logo ? <img src={logo} alt={clinicName} loading="lazy" className={`w-full h-full ${logoFitClass}`} /> : <Stethoscope className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <p className="font-extrabold text-base md:text-lg truncate" style={{ color: 'var(--portal-text)' }}>{clinicName}</p>
              <p className="text-xs truncate" style={{ color: 'var(--portal-muted)' }}>{specialty}</p>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-1 text-sm font-medium">
            {[
              ['hero', 'الرئيسية'],
              ['doctor', 'الطبيب'],
              ...(servicesVisible ? [['services', 'الخدمات']] : []),
              ...(gallery.length > 0 ? [['gallery', 'المعرض']] : []),
              ...(workingHoursVisible ? [['schedule', 'المواعيد']] : []),
              ['contact', 'التواصل'],
            ].map(([key, label]) => (
              <button
                key={key}
                onClick={() => scrollTo(key)}
                className="px-3 py-2 rounded-xl transition-colors hover:opacity-80"
                style={{ color: 'var(--portal-muted)' }}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to={`${clinicBasePath}/dashboard`}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold border transition-all hover:opacity-90"
              style={{ backgroundColor: 'var(--portal-surface)', color: 'var(--portal-primary)', borderColor: 'var(--portal-border)' }}
            >
              <User className="w-4 h-4" />
              ملفي الطبي
            </Link>
            <button
              onClick={() => handleBookService('')}
              disabled={!bookingEnabled}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold shadow-md transition-all hover:brightness-105 disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg, var(--portal-primary), var(--portal-primaryDark))', color: 'var(--portal-contrast)' }}
            >
              <Calendar className="w-4 h-4" />
              احجز موعدًا
            </button>
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-xl border transition-colors"
              style={{ borderColor: 'var(--portal-border)', backgroundColor: 'var(--portal-bg)', color: 'var(--portal-text)' }}
              aria-label="القائمة"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="md:hidden border-t overflow-hidden"
              style={{ backgroundColor: 'var(--portal-surface)', borderColor: 'var(--portal-border)' }}
            >
              <div className="px-4 py-3 grid grid-cols-2 gap-2 text-sm">
                {[
                  ['hero', 'الرئيسية'],
                  ['doctor', 'الطبيب'],
                  ['services', 'الخدمات'],
                  ['gallery', 'المعرض'],
                  ['schedule', 'المواعيد'],
                  ['contact', 'التواصل'],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => scrollTo(key)}
                    className="px-3 py-2.5 rounded-xl border text-right font-medium"
                    style={{ backgroundColor: 'var(--portal-bg)', borderColor: 'var(--portal-border)', color: 'var(--portal-text)' }}
                  >
                    {label}
                  </button>
                ))}
                <Link
                  to={`${clinicBasePath}/dashboard`}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2.5 rounded-xl border text-right font-semibold"
                  style={{ backgroundColor: 'var(--portal-soft)', borderColor: 'var(--portal-border)', color: 'var(--portal-primary)' }}
                >
                  ملفي الطبي
                </Link>
                <button
                  onClick={() => handleBookService('')}
                  disabled={!bookingEnabled}
                  className="px-3 py-2.5 rounded-xl text-right font-bold disabled:opacity-50"
                  style={{ backgroundColor: 'var(--portal-primary)', color: 'var(--portal-contrast)' }}
                >
                  احجز موعدًا
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Luxury Medical Split Hero */}
      <section ref={sectionRefs.hero} className="relative overflow-hidden border-b" style={{ borderColor: 'var(--portal-border)' }}>
        {/* Background Layer */}
        <div className="absolute inset-0 pointer-events-none">
          {coverImage ? (
            <>
              <img src={coverImage} alt="غلاف العيادة" loading="lazy" className="w-full h-full object-cover" style={coverPosStyle} />
              <div
                className="absolute inset-0"
                style={{
                  background: `linear-gradient(120deg, color-mix(in srgb, var(--portal-bg) ${Math.round(coverOverlayOpacity * 100)}%, transparent) 0%, color-mix(in srgb, var(--portal-bg) ${Math.min(96, Math.round(coverOverlayOpacity * 100) + 16)}%, transparent) 58%, var(--portal-bg) 100%)`,
                }}
              />
            </>
          ) : (
            <>
              <div
                className="absolute inset-0"
                style={{
                  background: 'radial-gradient(circle at 18% 20%, var(--portal-primaryGlow, rgba(5,150,105,0.14)) 0%, transparent 48%), radial-gradient(circle at 82% 75%, var(--portal-accentGlow, rgba(16,185,129,0.14)) 0%, transparent 45%)',
                }}
              />
              <div
                className="absolute inset-0 opacity-[0.04]"
                style={{
                  backgroundImage: 'radial-gradient(var(--portal-text) 1px, transparent 1px)',
                  backgroundSize: '22px 22px',
                }}
              />
            </>
          )}
        </div>

        <div className={`relative max-w-6xl mx-auto px-4 ${heroMinHeightClass} flex items-center`}>
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-8 items-center w-full">
            {/* Hero Content (Right in RTL) */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs md:text-sm font-bold border shadow-sm"
                  style={{ backgroundColor: 'var(--portal-surface)', borderColor: 'var(--portal-border)', color: 'var(--portal-primary)' }}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${openNow ? 'animate-pulse' : ''}`}
                    style={{ backgroundColor: openNow ? 'var(--portal-primary)' : '#ef4444' }}
                  />
                  {openNow ? 'العيادة مفتوحة الآن' : 'الحجز الإلكتروني متاح على مدار الساعة'}
                </span>
                {specialty && (
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs md:text-sm font-semibold"
                    style={{ backgroundColor: 'var(--portal-soft)', color: 'var(--portal-primary)' }}
                  >
                    <Stethoscope className="w-3.5 h-3.5" />
                    {specialty}
                  </span>
                )}
              </div>

              <div>
                <h1 className="text-3xl sm:text-4xl md:text-5xl font-black leading-[1.2] tracking-tight" style={{ color: 'var(--portal-text)' }}>
                  {config?.heroTitle || config?.hero?.title || clinicName}
                </h1>
                <p className="mt-4 text-base md:text-lg leading-relaxed max-w-2xl" style={{ color: 'var(--portal-muted)' }}>
                  {config?.heroSubtitle || config?.hero?.subtitle || `رعاية طبية دقيقة وتجربة حجز منظمة في ${clinicName}. احجز موعدك وتابع ملفك الطبي وروشتاتك بسهولة.`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => handleBookService('')}
                  disabled={!bookingEnabled}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl text-base font-bold shadow-lg transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
                  style={{
                    background: 'linear-gradient(135deg, var(--portal-primary), var(--portal-primaryDark))',
                    color: 'var(--portal-contrast)',
                    boxShadow: '0 14px 30px -8px var(--portal-primaryGlow, rgba(5,150,105,0.35))',
                  }}
                >
                  <Calendar className="w-5 h-5" />
                  {bookingEnabled ? (config?.heroPrimaryCTA || config?.hero?.ctaText || 'احجز موعدك الآن') : 'الحجز مغلق مؤقتًا'}
                </button>
                <Link
                  to={`${clinicBasePath}/dashboard`}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl text-base font-semibold border transition-all hover:opacity-90"
                  style={{ backgroundColor: 'var(--portal-surface)', color: 'var(--portal-text)', borderColor: 'var(--portal-border)' }}
                >
                  <User className="w-5 h-5" style={{ color: 'var(--portal-primary)' }} />
                  دخول / ملفي الطبي
                </Link>
                {whatsappLink && (
                  <a
                    href={whatsappLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-3.5 rounded-2xl text-sm font-semibold border transition-all hover:opacity-90"
                    style={{ backgroundColor: 'var(--portal-soft)', color: 'var(--portal-primary)', borderColor: 'var(--portal-border)' }}
                  >
                    <MessageCircle className="w-4 h-4" />
                    واتساب
                  </a>
                )}
              </div>
            </motion.div>

            {/* Doctor Image inside Elegant Geometric Frame (Left in RTL) */}
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.55, delay: 0.08 }}
              className="lg:col-span-5 flex justify-center lg:justify-end"
            >
              <div className={`relative w-full ${doctorSizeClass} mx-auto`}>
                {/* Back geometric rotated layers */}
                <div
                  className={`absolute -inset-3 ${doctorShapeClass} rotate-3 opacity-25 pointer-events-none`}
                  style={{ background: 'linear-gradient(135deg, var(--portal-primary), var(--portal-accent))' }}
                />
                <div
                  className={`absolute -inset-1.5 ${doctorShapeClass} -rotate-2 border-2 pointer-events-none`}
                  style={{ borderColor: 'var(--portal-accent)', opacity: 0.55 }}
                />

                {/* Main geometric frame */}
                <div
                  className={`relative overflow-hidden border-2 shadow-2xl ${doctorAspectClass} ${doctorShapeClass}`}
                  style={{
                    backgroundColor: 'var(--portal-surface)',
                    borderColor: 'var(--portal-surface)',
                    boxShadow: '0 24px 50px -12px var(--portal-primaryGlow, rgba(15,23,42,0.22))',
                  }}
                >
                  {doctorImage ? (
                    <img
                      src={doctorImage}
                      alt={doctorName || clinicName}
                      className={`w-full h-full object-cover ${doctorImgPos}`}
                    />
                  ) : (
                    <div
                      className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 text-center"
                      style={{ background: 'linear-gradient(160deg, var(--portal-soft), var(--portal-surface))' }}
                    >
                      <div
                        className="w-24 h-24 rounded-3xl flex items-center justify-center shadow-inner"
                        style={{ backgroundColor: 'var(--portal-surface)', color: 'var(--portal-primary)' }}
                      >
                        <Stethoscope className="w-12 h-12" />
                      </div>
                      <p className="font-bold text-lg" style={{ color: 'var(--portal-text)' }}>{doctorName || clinicName}</p>
                      <p className="text-xs" style={{ color: 'var(--portal-muted)' }}>{specialty}</p>
                    </div>
                  )}

                  {/* Subtle bottom gradient for nameplate legibility */}
                  <div
                    className="absolute inset-x-0 bottom-0 h-28 pointer-events-none"
                    style={{ background: 'linear-gradient(to top, rgba(10, 20, 22, 0.72), transparent)' }}
                  />
                </div>

                {/* Floating Doctor Nameplate */}
                <div
                  className="relative -mt-10 mx-4 rounded-2xl border p-4 shadow-xl backdrop-blur-xl"
                  style={{ backgroundColor: 'color-mix(in srgb, var(--portal-surface) 94%, transparent)', borderColor: 'var(--portal-border)' }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <BadgeCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--portal-primary)' }} />
                        <p className="text-xs font-bold" style={{ color: 'var(--portal-primary)' }}>الطبيب المعالج</p>
                      </div>
                      <h2 className="text-base md:text-lg font-extrabold truncate mt-0.5" style={{ color: 'var(--portal-text)' }}>
                        {doctorName || clinicName}
                      </h2>
                      <p className="text-xs truncate" style={{ color: 'var(--portal-muted)' }}>{specialty}</p>
                    </div>
                    <button
                      onClick={() => scrollTo('services')}
                      className="shrink-0 w-10 h-10 rounded-xl flex items-center justify-center transition-transform hover:scale-105"
                      style={{ backgroundColor: 'var(--portal-soft)', color: 'var(--portal-primary)' }}
                      title="استعرض الخدمات"
                    >
                      <ChevronDown className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Quick Info Bar */}
      <section className="max-w-6xl mx-auto px-4 -mt-6 relative z-10">
        <div
          className="rounded-2xl border p-4 md:p-5 shadow-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          style={{ backgroundColor: 'var(--portal-surface)', borderColor: 'var(--portal-border)' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: 'var(--portal-soft)', color: 'var(--portal-primary)' }}>
              <Clock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium" style={{ color: 'var(--portal-muted)' }}>مواعيد اليوم ({DAY_LABELS[currentDayKey]})</p>
              <p className="text-sm font-bold truncate" style={{ color: 'var(--portal-text)' }}>
                {todayClosed
                  ? 'مغلق اليوم'
                  : isQueueMode
                    ? 'مفتوح اليوم (بالأسبقية)'
                    : `${formatPortalTime12(todayHours.from || todayHours.open)} - ${formatPortalTime12(todayHours.to || todayHours.close)}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: 'var(--portal-accentSoft, var(--portal-soft))', color: 'var(--portal-accent)' }}>
              <Stethoscope className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium" style={{ color: 'var(--portal-muted)' }}>نظام الدخول</p>
              <p className="text-sm font-bold" style={{ color: 'var(--portal-text)' }}>
                {config?.quickFeeText || (isQueueMode ? 'الدخول بأسبقية الحضور' : 'حجز باليوم والوقت')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: 'var(--portal-soft)', color: 'var(--portal-primary)' }}>
              <Phone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium" style={{ color: 'var(--portal-muted)' }}>للتواصل السريع</p>
              {phone ? (
                <a href={`tel:${phone}`} dir="ltr" className="text-sm font-bold hover:underline block truncate" style={{ color: 'var(--portal-text)' }}>
                  {phone}
                </a>
              ) : (
                <p className="text-sm font-bold" style={{ color: 'var(--portal-text)' }}>الحجز الإلكتروني متاح</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: 'var(--portal-accentSoft, var(--portal-soft))', color: 'var(--portal-accent)' }}>
              <MapPin className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium" style={{ color: 'var(--portal-muted)' }}>عنوان العيادة</p>
              {mapUrl ? (
                <a href={mapUrl} target="_blank" rel="noreferrer" className="text-sm font-bold hover:underline flex items-center gap-1 truncate" style={{ color: 'var(--portal-text)' }}>
                  <span className="truncate">{address || 'عرض الموقع على الخريطة'}</span>
                  <ArrowUpLeft className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--portal-primary)' }} />
                </a>
              ) : (
                <p className="text-sm font-bold truncate" style={{ color: 'var(--portal-text)' }}>{address || clinicName}</p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Doctor Bio & Qualifications */}
      <section ref={sectionRefs.doctor} className="max-w-6xl mx-auto px-4 py-12">
        <div className="grid md:grid-cols-2 gap-6">
          <div
            className="rounded-3xl border p-6 md:p-7 shadow-sm relative overflow-hidden"
            style={{ backgroundColor: 'var(--portal-surface)', borderColor: 'var(--portal-border)' }}
          >
            <div className="absolute top-0 inset-x-0 h-1.5" style={{ background: 'linear-gradient(90deg, var(--portal-primary), var(--portal-accent))' }} />
            <div className="flex items-center gap-3 mb-4">
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{ backgroundColor: 'var(--portal-soft)', color: 'var(--portal-primary)' }}>
                <Stethoscope className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-xl font-extrabold" style={{ color: 'var(--portal-text)' }}>كلمة الطبيب</h3>
                <p className="text-xs" style={{ color: 'var(--portal-muted)' }}>رسالة ورؤية العيادة الطبية</p>
              </div>
            </div>
            <p className="leading-8 whitespace-pre-line text-sm md:text-base" style={{ color: 'var(--portal-muted)' }}>
              {doctorBio || 'أهلاً بك. نسعد بخدمتك وتقديم رعاية طبية دقيقة قائمة على أحدث البروتوكولات العلاجية مع متابعة مستمرة لحالتك داخل العيادة.'}
            </p>
          </div>

          <div
            className="rounded-3xl border p-6 md:p-7 shadow-sm relative overflow-hidden"
            style={{ backgroundColor: 'var(--portal-surface)', borderColor: 'var(--portal-border)' }}
          >
            <div className="absolute top-0 inset-x-0 h-1.5" style={{ background: 'linear-gradient(90deg, var(--portal-accent), var(--portal-primary))' }} />
            <div className="flex items-center gap-3 mb-4">
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{ backgroundColor: 'var(--portal-accentSoft, var(--portal-soft))', color: 'var(--portal-accent)' }}>
                <Award className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-xl font-extrabold" style={{ color: 'var(--portal-text)' }}>المؤهلات والخبرة</h3>
                <p className="text-xs" style={{ color: 'var(--portal-muted)' }}>الاعتماد الأكاديمي والخبرة الإكلينيكية</p>
              </div>
            </div>
            {doctorQualifications ? (
              <div className="leading-8 whitespace-pre-line text-sm md:text-base" style={{ color: 'var(--portal-muted)' }}>
                {doctorQualifications}
              </div>
            ) : (
              <ul className="space-y-3 text-sm md:text-base" style={{ color: 'var(--portal-muted)' }}>
                <li className="flex items-start gap-2.5"><CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" style={{ color: 'var(--portal-primary)' }} /><span>خبرة عملية متقدمة في التشخيص الدقيق ووضع خطط العلاج المناسبة.</span></li>
                <li className="flex items-start gap-2.5"><CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" style={{ color: 'var(--portal-primary)' }} /><span>التزام تام بأعلى معايير الجودة والتعقيم وخصوصية المريض.</span></li>
                <li className="flex items-start gap-2.5"><CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" style={{ color: 'var(--portal-primary)' }} /><span>متابعة منظمة للزيارات والروشتات عبر الملف الطبي الإلكتروني.</span></li>
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Colored Services Cards */}
      {servicesVisible && (
        <section ref={sectionRefs.services} className="max-w-6xl mx-auto px-4 pb-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
            <div>
              <span
                className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full mb-2"
                style={{ backgroundColor: 'var(--portal-soft)', color: 'var(--portal-primary)' }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                خدمات العيادة
              </span>
              <h3 className="text-2xl md:text-3xl font-black" style={{ color: 'var(--portal-text)' }}>
                {config?.pricesVisible !== false ? 'الخدمات الطبية والأسعار' : 'الخدمات الطبية المتخصصة'}
              </h3>
              <p className="mt-1.5 text-sm md:text-base" style={{ color: 'var(--portal-muted)' }}>
                اختر الخدمة المناسبة لحالتك واحجز موعدك مباشرة.
              </p>
            </div>
          </div>

          {services.length === 0 ? (
            <div
              className="rounded-3xl border p-8 text-center text-sm"
              style={{ backgroundColor: 'var(--portal-surface)', borderColor: 'var(--portal-border)', color: 'var(--portal-muted)' }}
            >
              لم يتم إضافة خدمات بعد. يمكنك الحجز العام من زر "احجز موعدًا".
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              {services.map((service, idx) => {
                const name = service.name || service.title || `خدمة ${idx + 1}`;
                const priceInfo = storageEngine.getServicePriceDisplay(service);
                const palette = SERVICE_CARD_ACCENTS[idx % SERVICE_CARD_ACCENTS.length];
                const ServiceIcon = resolveIcon(service.icon, Sparkles);
                return (
                  <motion.div
                    key={service.id || idx}
                    initial={{ opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    className="group rounded-3xl border overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col"
                    style={{ backgroundColor: 'var(--portal-surface)', borderColor: 'var(--portal-border)' }}
                  >
                    <div className="h-2 w-full" style={{ backgroundColor: palette.top }} />
                    <div className="p-5 md:p-6 flex flex-col flex-1">
                      <div className="flex items-start justify-between gap-3 mb-4">
                        <div
                          className="w-12 h-12 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-105"
                          style={{ backgroundColor: palette.tint, color: palette.badgeText }}
                        >
                          <ServiceIcon className="w-6 h-6" />
                        </div>
                        {priceInfo.label && (
                          <span
                            className="text-xs font-bold px-3 py-1.5 rounded-xl border"
                            style={priceInfo.show
                              ? { backgroundColor: palette.tint, color: palette.badgeText, borderColor: 'transparent' }
                              : { backgroundColor: 'var(--portal-bg)', color: 'var(--portal-muted)', borderColor: 'var(--portal-border)' }}
                          >
                            {priceInfo.label}
                          </span>
                        )}
                      </div>

                      <h4 className="font-extrabold text-lg mb-2" style={{ color: 'var(--portal-text)' }}>{name}</h4>
                      <p className="text-sm leading-7 flex-1" style={{ color: 'var(--portal-muted)' }}>
                        {service.description || 'خدمة طبية متخصصة مقدمة داخل العيادة بأعلى درجات العناية.'}
                      </p>

                      <div className="mt-5 pt-4 border-t flex items-center justify-between gap-3" style={{ borderColor: 'var(--portal-border)' }}>
                        <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--portal-muted)' }}>
                          <Clock className="w-3.5 h-3.5" style={{ color: palette.badgeText }} />
                          {service.duration ? `${service.duration} دقيقة` : `${config?.quickFeeText || `${consultationDuration} دقيقة`}`}
                        </span>
                        <button
                          onClick={() => handleBookService(service.id)}
                          disabled={!bookingEnabled}
                          className="px-4 py-2 rounded-xl text-xs md:text-sm font-bold transition-all hover:brightness-105 disabled:opacity-50"
                          style={{ backgroundColor: palette.top, color: '#ffffff' }}
                        >
                          احجز هذه الخدمة
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Gallery */}
      {gallery.length > 0 && (
        <section ref={sectionRefs.gallery} className="max-w-6xl mx-auto px-4 pb-12">
          <div className="mb-6">
            <span
              className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full mb-2"
              style={{ backgroundColor: 'var(--portal-soft)', color: 'var(--portal-primary)' }}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              جولة داخل المكان
            </span>
            <h3 className="text-2xl md:text-3xl font-black" style={{ color: 'var(--portal-text)' }}>معرض العيادة</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {gallery.map((img, idx) => (
              <button
                key={idx}
                onClick={() => setLightboxImage(img)}
                className={`group relative rounded-2xl overflow-hidden border shadow-sm ${galleryAspectClass}`}
                style={{ borderColor: 'var(--portal-border)', backgroundColor: 'var(--portal-surface)' }}
              >
                <img src={img} alt={`صورة العيادة ${idx + 1}`} className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300" loading="lazy" />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Schedule + Contact */}
      <section ref={sectionRefs.schedule} className="max-w-6xl mx-auto px-4 pb-12">
        <div className="grid lg:grid-cols-12 gap-6">
          {workingHoursVisible && (
            <div
              className="lg:col-span-7 rounded-3xl border p-6 shadow-sm"
              style={{ backgroundColor: 'var(--portal-surface)', borderColor: 'var(--portal-border)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{ backgroundColor: 'var(--portal-soft)', color: 'var(--portal-primary)' }}>
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xl font-extrabold" style={{ color: 'var(--portal-text)' }}>مواعيد عمل العيادة</h3>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--portal-muted)' }}>جدول أسبوعي محدث لحظياً من إعدادات العيادة</p>
                  </div>
                </div>
                <span
                  className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs md:text-sm font-bold"
                  style={openNow
                    ? { backgroundColor: 'var(--portal-soft)', color: 'var(--portal-primary)' }
                    : { backgroundColor: 'rgba(239, 68, 68, 0.14)', color: '#dc2626' }}
                >
                  <span className={`w-2 h-2 rounded-full ${openNow ? 'animate-pulse' : ''}`} style={{ backgroundColor: 'currentColor' }} />
                  {isQueueMode ? (todayClosed ? 'مغلق اليوم' : 'مفتوح اليوم (بالأسبقية)') : (openNow ? 'مفتوح الآن' : 'مغلق حالياً')}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5 mt-6">
                {PORTAL_DAY_KEYS.map((key) => {
                  const day = workingHours?.[key] || {};
                  const closed = isDayClosed(day);
                  const isToday = currentDayKey === key;
                  return (
                    <div
                      key={key}
                      className={`relative rounded-2xl p-3 text-center border transition-all ${isToday ? 'shadow-md scale-[1.02]' : ''}`}
                      style={{
                        backgroundColor: isToday ? 'var(--portal-soft)' : 'var(--portal-bg)',
                        borderColor: isToday ? 'var(--portal-primary)' : 'var(--portal-border)',
                        boxShadow: isToday ? '0 0 0 2px var(--portal-primaryGlow, rgba(5,150,105,0.2))' : undefined,
                      }}
                    >
                      {isToday && (
                        <span
                          className="absolute -top-2.5 right-2 text-[10px] font-extrabold px-2 py-0.5 rounded-full shadow-sm"
                          style={{ backgroundColor: 'var(--portal-primary)', color: 'var(--portal-contrast)' }}
                        >
                          اليوم
                        </span>
                      )}
                      <p className="font-bold text-sm mb-2" style={{ color: 'var(--portal-text)' }}>{DAY_LABELS[key]}</p>
                      {closed ? (
                        <p className="text-xs font-bold text-red-500 py-2">مغلق</p>
                      ) : isQueueMode ? (
                        <p className="text-xs font-bold py-2" style={{ color: 'var(--portal-primary)' }}>
                          مفتوح (بالأسبقية)
                        </p>
                      ) : (
                        <p className="text-[11px] leading-6 font-semibold" style={{ color: 'var(--portal-muted)' }} dir="rtl">
                          {formatPortalTime12(day.from || day.open)}
                          <br />
                          إلى {formatPortalTime12(day.to || day.close)}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div
                className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 border"
                style={{ backgroundColor: 'var(--portal-bg)', borderColor: 'var(--portal-border)' }}
              >
                <div className="flex items-center gap-2 text-sm">
                  <Stethoscope className="w-4 h-4" style={{ color: 'var(--portal-primary)' }} />
                  <span className="font-bold" style={{ color: 'var(--portal-text)' }}>
                    {isQueueMode ? 'نظام الحجز: الدخول بأسبقية الحضور في اليوم المحدد' : `مدة الكشف التقريبية: ${config?.quickFeeText || `${consultationDuration} دقيقة`}`}
                  </span>
                </div>
                <p className="text-xs" style={{ color: 'var(--portal-muted)' }}>
                  {isQueueMode ? 'احجز يومك المناسب وسيظهر لك رقم الدور المتوقع.' : 'تُعرض المواعيد بصيغة صباحاً / مساءً حسب جدول العيادة.'}
                </p>
              </div>
            </div>
          )}

          <div
            ref={sectionRefs.contact}
            className={`${workingHoursVisible ? 'lg:col-span-5' : 'lg:col-span-12'} rounded-3xl border p-6 shadow-sm flex flex-col justify-between`}
            style={{ backgroundColor: 'var(--portal-surface)', borderColor: 'var(--portal-border)' }}
          >
            <div>
              <div className="flex items-center gap-3 mb-5">
                <div className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{ backgroundColor: 'var(--portal-accentSoft, var(--portal-soft))', color: 'var(--portal-accent)' }}>
                  <Phone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-extrabold" style={{ color: 'var(--portal-text)' }}>التواصل والموقع</h3>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--portal-muted)' }}>تواصل مباشر أو احصل على الاتجاهات</p>
                </div>
              </div>

              <div className="space-y-2.5 text-sm">
                {phone && (
                  <a
                    href={`tel:${phone}`}
                    className="flex items-center gap-3 p-3 rounded-2xl border transition-colors hover:opacity-90"
                    style={{ backgroundColor: 'var(--portal-bg)', borderColor: 'var(--portal-border)' }}
                  >
                    <Phone className="w-4 h-4 shrink-0" style={{ color: 'var(--portal-primary)' }} />
                    <span style={{ color: 'var(--portal-muted)' }}>الهاتف:</span>
                    <span dir="ltr" className="font-bold mr-auto" style={{ color: 'var(--portal-text)' }}>{phone}</span>
                  </a>
                )}
                {whatsappLink && (
                  <a
                    href={whatsappLink}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-3 p-3 rounded-2xl border transition-colors hover:opacity-90"
                    style={{ backgroundColor: 'var(--portal-soft)', borderColor: 'var(--portal-border)' }}
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" style={{ color: 'var(--portal-primary)' }} />
                    <span className="font-semibold" style={{ color: 'var(--portal-text)' }}>واتساب مباشر</span>
                    <span className="mr-auto text-xs font-bold" style={{ color: 'var(--portal-primary)' }}>فتح المحادثة</span>
                  </a>
                )}
                {email && (
                  <a
                    href={`mailto:${email}`}
                    className="flex items-center gap-3 p-3 rounded-2xl border transition-colors hover:opacity-90"
                    style={{ backgroundColor: 'var(--portal-bg)', borderColor: 'var(--portal-border)' }}
                  >
                    <Mail className="w-4 h-4 shrink-0" style={{ color: 'var(--portal-primary)' }} />
                    <span style={{ color: 'var(--portal-muted)' }}>البريد:</span>
                    <span dir="ltr" className="font-semibold mr-auto truncate" style={{ color: 'var(--portal-text)' }}>{email}</span>
                  </a>
                )}
                {address && (
                  <div
                    className="flex items-start gap-3 p-3 rounded-2xl border"
                    style={{ backgroundColor: 'var(--portal-bg)', borderColor: 'var(--portal-border)' }}
                  >
                    <MapPin className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--portal-primary)' }} />
                    <div>
                      <p className="text-xs mb-0.5" style={{ color: 'var(--portal-muted)' }}>العنوان</p>
                      <p className="font-semibold leading-6" style={{ color: 'var(--portal-text)' }}>{address}</p>
                    </div>
                  </div>
                )}
                {socialCards.length > 0 && (
                  <div className="pt-2">
                    <p className="text-xs font-bold mb-2" style={{ color: 'var(--portal-muted)' }}>روابط العيادة والموقع</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {socialCards.map((item) => (
                        <a
                          key={item.id}
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="group flex items-center gap-2.5 p-2.5 rounded-2xl border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md min-w-0"
                          style={{ backgroundColor: 'var(--portal-bg)', borderColor: 'var(--portal-border)' }}
                        >
                          <span
                            className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm transition-transform group-hover:scale-105"
                            style={{ background: item.bg }}
                          >
                            <item.Icon className="w-5 h-5" />
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className="block font-bold text-xs truncate" style={{ color: 'var(--portal-text)' }}>{item.label}</span>
                            <span className="block text-[11px] truncate" dir="ltr" style={{ color: 'var(--portal-muted)' }}>{item.handle}</span>
                          </span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-60 group-hover:opacity-100 transition-opacity" style={{ color: 'var(--portal-primary)' }} />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 rounded-2xl border p-4" style={{ backgroundColor: 'var(--portal-soft)', borderColor: 'var(--portal-border)' }}>
              <p className="text-sm font-extrabold mb-1" style={{ color: 'var(--portal-primary)' }}>حجز فوري ومباشر</p>
              <p className="text-xs mb-3" style={{ color: 'var(--portal-muted)' }}>اختر الموعد المناسب لك واحصل على تأكيد فوري.</p>
              <button
                onClick={() => handleBookService('')}
                disabled={!bookingEnabled}
                className="w-full py-2.5 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
                style={{ background: 'linear-gradient(135deg, var(--portal-primary), var(--portal-primaryDark))', color: 'var(--portal-contrast)' }}
              >
                <Calendar className="w-4 h-4" />
                الانتقال إلى صفحة الحجز
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Reviews */}
      {reviewsVisible && (
        <section className="max-w-6xl mx-auto px-4 pb-14">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ backgroundColor: 'var(--portal-soft)', color: 'var(--portal-accent)' }}>
                <Star className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-xl md:text-2xl font-extrabold" style={{ color: 'var(--portal-text)' }}>آراء المرضى</h3>
                {reviews.length > 0 && (
                  <p className="text-xs mt-0.5 flex items-center gap-1" style={{ color: 'var(--portal-muted)' }}>
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span className="font-bold" style={{ color: 'var(--portal-text)' }}>{reviewsAvg.toFixed(1)}</span>
                    من {reviews.length} {reviews.length === 1 ? 'رأي' : 'آراء'}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => { setReviewMsg({ type: '', text: '' }); setShowReviewModal(true); }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold shadow-sm transition-transform hover:scale-[1.02]"
              style={{ background: 'linear-gradient(135deg, var(--portal-primary), var(--portal-primaryDark))', color: 'var(--portal-contrast)' }}
            >
              <Star className="w-4 h-4" />
              أضف رأيك وتقييمك
            </button>
          </div>
          {loadingReviews ? (
            <div className="rounded-3xl border p-6 text-sm" style={{ backgroundColor: 'var(--portal-surface)', borderColor: 'var(--portal-border)', color: 'var(--portal-muted)' }}>
              جارٍ تحميل التقييمات...
            </div>
          ) : reviews.length === 0 ? (
            <div className="rounded-3xl border p-6 text-sm" style={{ backgroundColor: 'var(--portal-surface)', borderColor: 'var(--portal-border)', color: 'var(--portal-muted)' }}>
              لا توجد تقييمات بعد — كن أول من يشاركنا رأيه!
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {reviews.map((r) => (
                <div key={r.id} className="rounded-3xl border p-5 shadow-sm" style={{ backgroundColor: 'var(--portal-surface)', borderColor: 'var(--portal-border)' }}>
                  <div className="flex items-center justify-between mb-2">
                    <p className="font-bold" style={{ color: 'var(--portal-text)' }}>{r.patientName || r.name || 'مريض'}</p>
                    <div className="flex items-center gap-0.5 text-amber-400">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} className={`w-4 h-4 ${i < Number(r.rating || 0) ? 'fill-current' : 'opacity-30'}`} />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm leading-7" style={{ color: 'var(--portal-muted)' }}>{r.comment || 'تجربة جيدة وخدمة محترمة.'}</p>
                  {r.createdAt && (
                    <p className="text-[11px] mt-3" style={{ color: 'var(--portal-muted)' }}>
                      {new Date(typeof r.createdAt?.toMillis === 'function' ? r.createdAt.toMillis() : r.createdAt).toLocaleDateString('ar-EG')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* «عيادات مميزة وشريكة على كلينيك زون» — auto-listed active advertised clinics */}
      <FeaturedClinicsSection
        clinics={featuredClinics}
        activations={featuredActivations}
        stats={featuredStats}
        variant="light"
        onRecordClick={(cid, activationId) =>
          featuredClinicStatsApi.recordClick(cid, activationId).catch(() => {})
        }
      />

      {/* White-Label Footer */}
      <footer className="border-t" style={{ backgroundColor: 'var(--portal-surface)', borderColor: 'var(--portal-border)' }}>
        <div className="max-w-6xl mx-auto px-4 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <p className="font-extrabold text-lg" style={{ color: 'var(--portal-text)' }}>{clinicName}</p>
            <p className="text-sm mt-1" style={{ color: 'var(--portal-muted)' }}>بوابة إلكترونية متكاملة لحجز المواعيد ومتابعة الزيارات والروشتات.</p>
            <p className="text-[11px] mt-3 opacity-70" style={{ color: 'var(--portal-muted)' }}>
              هذه العيادة مشغّلة تقنياً بواسطة Clinic Zone
            </p>
          </div>
          <div className="flex gap-2.5">
            <Link
              to={`${clinicBasePath}/dashboard`}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold border"
              style={{ backgroundColor: 'var(--portal-bg)', color: 'var(--portal-primary)', borderColor: 'var(--portal-border)' }}
            >
              ملفي الطبي
            </Link>
            <button
              onClick={() => handleBookService('')}
              disabled={!bookingEnabled}
              className="px-5 py-2.5 rounded-xl text-sm font-bold disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg, var(--portal-primary), var(--portal-primaryDark))', color: 'var(--portal-contrast)' }}
            >
              احجز الآن
            </button>
          </div>
        </div>
      </footer>

      {/* Add Review Modal */}
      <AnimatePresence>
        {showReviewModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowReviewModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              className="w-full max-w-md rounded-3xl border p-6 shadow-2xl"
              style={{ backgroundColor: 'var(--portal-surface)', borderColor: 'var(--portal-border)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-lg font-extrabold" style={{ color: 'var(--portal-text)' }}>أضف رأيك وتقييمك</h3>
                <button
                  type="button"
                  onClick={() => setShowReviewModal(false)}
                  className="p-2 rounded-xl hover:opacity-70"
                  style={{ color: 'var(--portal-muted)' }}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleSubmitReview} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold mb-1.5" style={{ color: 'var(--portal-text)' }}>الاسم</label>
                  <input
                    type="text"
                    value={reviewForm.name}
                    onChange={(e) => setReviewForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="اسمك الكريم"
                    className="w-full px-4 py-2.5 rounded-xl border text-sm outline-none"
                    style={{ backgroundColor: 'var(--portal-bg)', borderColor: 'var(--portal-border)', color: 'var(--portal-text)' }}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1.5" style={{ color: 'var(--portal-text)' }}>تقييمك</label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setReviewForm((p) => ({ ...p, rating: n }))}
                        className="p-1 transition-transform hover:scale-110"
                        aria-label={`تقييم ${n} نجوم`}
                      >
                        <Star className={`w-7 h-7 ${n <= reviewForm.rating ? 'fill-amber-400 text-amber-400' : 'text-gray-400 opacity-40'}`} />
                      </button>
                    ))}
                    <span className="text-xs font-bold mr-2" style={{ color: 'var(--portal-muted)' }}>{reviewForm.rating} / 5</span>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1.5" style={{ color: 'var(--portal-text)' }}>رأيك / تجربتك</label>
                  <textarea
                    value={reviewForm.comment}
                    onChange={(e) => setReviewForm((p) => ({ ...p, comment: e.target.value }))}
                    placeholder="شاركنا تجربتك مع العيادة..."
                    rows={4}
                    className="w-full px-4 py-2.5 rounded-xl border text-sm outline-none resize-none"
                    style={{ backgroundColor: 'var(--portal-bg)', borderColor: 'var(--portal-border)', color: 'var(--portal-text)' }}
                  />
                </div>
                {reviewMsg.text && (
                  <p className={`text-sm font-semibold ${reviewMsg.type === 'error' ? 'text-red-500' : 'text-emerald-600'}`}>
                    {reviewMsg.text}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="w-full py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg, var(--portal-primary), var(--portal-primaryDark))', color: 'var(--portal-contrast)' }}
                >
                  {submittingReview ? 'جارٍ الإرسال...' : 'إرسال التقييم'}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Lightbox (Zoom / Pan / Rotate / PDF) */}
      <InteractiveLightbox
        item={lightboxImage ? { url: lightboxImage, name: 'صورة من معرض العيادة', type: 'image/jpeg' } : null}
        onClose={() => setLightboxImage('')}
      />
    </div>
  );
}
