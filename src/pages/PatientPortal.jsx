import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { storageEngine } from '../cloud-storage/storageEngine';
import {
  applyPortalTheme,
  getPatientThemeOverride,
  setPatientThemeOverride,
  normalizePortalThemeId,
  PORTAL_THEMES,
} from '../utils/portalTheme';
import {
  Calendar,
  User,
  Star,
  MapPin,
  Phone,
  Mail,
  Clock,
  ArrowLeft,
  Shield,
  Menu,
  X,
  Sun,
  Moon,
  BadgeCheck,
  Stethoscope,
  Sparkles,
  Image as ImageIcon,
  MessageCircle,
  ExternalLink,
  ChevronDown,
  Palette,
} from 'lucide-react';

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

function safeText(v, fallback = '') {
  return typeof v === 'string' ? v : fallback;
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
  return [...fromHero, ...fromRoot].filter(Boolean).slice(0, 12);
}

export default function PatientPortal({ clinicInfo }) {
  const navigate = useNavigate();
  const [config, setConfig] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [darkMode, setDarkMode] = useState(() => {
    try { return JSON.parse(localStorage.getItem('darkMode') || 'false'); } catch { return false; }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState('');
  const [themeId, setThemeId] = useState(() => getPatientThemeOverride() || 'emerald-white');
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

  const applyThemeFromConfig = (cfg) => {
    const requested = getPatientThemeOverride() || cfg?.themeId || 'emerald-white';
    setThemeId(normalizePortalThemeId(requested));
    applyPortalTheme(requested);
  };

  const cycleTheme = () => {
    const keys = Object.keys(PORTAL_THEMES);
    const current = normalizePortalThemeId(themeId);
    const next = keys[(keys.indexOf(current) + 1) % keys.length];
    setPatientThemeOverride(next);
    setThemeId(next);
    applyPortalTheme(next);
  };

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('darkMode', JSON.stringify(darkMode));
  }, [darkMode]);

  useEffect(() => {
    let mounted = true;
    if (!clinicInfo) return;

    const load = async () => {
      try {
        const portalConfig = await storageEngine.getConfig();
        if (mounted) {
          setConfig(portalConfig || {});
          applyThemeFromConfig(portalConfig);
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
    const unsub = storageEngine.onConfigChange((next) => {
      if (mounted) {
        setConfig(next || {});
        applyThemeFromConfig(next);
      }
    });

    return () => {
      mounted = false;
      try { unsub?.(); } catch {}
    };
  }, [clinicInfo]);

  const clinicName = config?.clinicName || clinicInfo?.name || 'العيادة';
  const doctorName = config?.doctorName || config?.hero?.doctorName || clinicInfo?.doctorName || '';
  const specialty = config?.specialty || config?.hero?.specialty || clinicInfo?.specialty || 'رعاية طبية متكاملة';
  const coverImage = config?.heroBackgroundImage || config?.hero?.backgroundImage || clinicInfo?.bannerUrl || '';
  const doctorImage = config?.doctorImage || config?.hero?.doctorImage || '';
  const logo = config?.appearance?.logo || clinicInfo?.logoUrl || clinicInfo?.logo || '';
  const doctorBio = config?.doctorBio || config?.hero?.doctorBio || config?.hero?.subtitle || '';
  const doctorQualifications = config?.doctorQualifications || config?.hero?.doctorQualifications || '';
  const services = useMemo(() => normalizeServices(config), [config]);
  const gallery = useMemo(() => normalizeGallery(config), [config]);
  const workingHours = config?.workingHours || {};
  const contact = config?.contact || {};
  const phone = contact.phone || clinicInfo?.phone || '';
  const whatsapp = (contact.whatsapp || phone || '').replace(/[^\d+]/g, '');
  const email = contact.email || clinicInfo?.email || '';
  const address = contact.address || clinicInfo?.address || '';
  const mapUrl = contact.mapUrl || clinicInfo?.mapUrl || '';
  const bookingEnabled = config?.booking?.enabled ?? config?.bookingEnabled ?? true;
  const currentDayKey = JS_DAY_TO_KEY[now.getDay()];
  const openNow = isTimeWithinHours(workingHours?.[currentDayKey], now);
  const consultationDuration = Number(config?.booking?.slotDuration || config?.bookingSlotDuration || 30) || 30;

  const scrollTo = (key) => {
    const el = sectionRefs[key]?.current;
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setMobileMenuOpen(false);
  };

  const handleBookService = (serviceId = '') => {
    const qs = serviceId ? `?service=${encodeURIComponent(serviceId)}` : '';
    navigate(`/clinic/${clinicInfo.slug}/booking${qs}`);
  };

  const whatsappLink = whatsapp ? `https://wa.me/${whatsapp.startsWith('00') ? whatsapp.slice(2) : whatsapp.replace(/^\+/, '')}` : '';

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-white">
      {/* Navbar */}
      <header className="sticky top-0 z-40 backdrop-blur bg-white/85 dark:bg-gray-950/80 border-b border-gray-200/70 dark:border-gray-800">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500 to-gold-500 flex items-center justify-center text-white font-bold overflow-hidden">
              {logo ? <img src={logo} alt={clinicName} className="w-full h-full object-cover" /> : <Stethoscope className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <p className="font-bold truncate">{clinicName}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{specialty}</p>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-2 text-sm">
            {[
              ['hero', 'الرئيسية'],
              ['doctor', 'الطبيب'],
              ['services', 'الخدمات'],
              ['gallery', 'المعرض'],
              ['schedule', 'المواعيد'],
              ['contact', 'التواصل'],
            ].map(([key, label]) => (
              <button key={key} onClick={() => scrollTo(key)} className="px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300">
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button onClick={() => setDarkMode(v => !v)} className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="تبديل الوضع">
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={cycleTheme}
              className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800"
              title={`ثيم البوابة: ${PORTAL_THEMES[themeId]?.name || 'الطبي النقي'} — اضغط للتبديل السريع`}
              aria-label="تبديل ثيم البوابة"
            >
              <Palette className="w-4 h-4" />
            </button>
            <Link to={`/clinic/${clinicInfo.slug}/dashboard`} className="hidden sm:inline-flex btn-secondary px-3 py-2 text-sm">
              ملفي الطبي
            </Link>
            <button onClick={() => handleBookService('')} disabled={!bookingEnabled} className="hidden sm:inline-flex btn-primary px-4 py-2 text-sm disabled:opacity-50">
              احجز موعدًا
            </button>
            <button onClick={() => setMobileMenuOpen(v => !v)} className="md:hidden p-2 rounded-lg border border-gray-200 dark:border-gray-700">
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="md:hidden border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 overflow-hidden">
              <div className="px-4 py-3 grid grid-cols-2 gap-2 text-sm">
                {[
                  ['hero', 'الرئيسية'], ['doctor', 'الطبيب'], ['services', 'الخدمات'], ['gallery', 'المعرض'], ['schedule', 'المواعيد'], ['contact', 'التواصل']
                ].map(([key, label]) => (
                  <button key={key} onClick={() => scrollTo(key)} className="px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-right">{label}</button>
                ))}
                <Link to={`/clinic/${clinicInfo.slug}/dashboard`} onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-right">ملفي الطبي</Link>
                <button onClick={() => handleBookService('')} className="px-3 py-2 rounded-lg bg-primary-600 text-white text-right">احجز موعدًا</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Hero */}
      <section ref={sectionRefs.hero} className="relative overflow-hidden">
        <div className="absolute inset-0">
          {coverImage ? (
            <img src={coverImage} alt="صورة الغلاف" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-primary-700 via-primary-600 to-gold-500" />
          )}
          <div className="absolute inset-0 bg-black/45" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/20 to-transparent" />
        </div>

        <div className="relative max-w-6xl mx-auto px-4 py-14 md:py-20 min-h-[520px] flex items-end">
          <div className="grid md:grid-cols-2 gap-8 items-end w-full">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="text-white">
              <div className="inline-flex items-center gap-2 bg-white/15 border border-white/20 rounded-full px-3 py-1.5 text-sm mb-4 backdrop-blur">
                <BadgeCheck className="w-4 h-4 text-gold-300" />
                <span>عيادة معتمدة من Clinic Zone</span>
              </div>
              <h1 className="text-3xl md:text-5xl font-extrabold leading-tight mb-4">
                {config?.heroTitle || config?.hero?.title || clinicName}
              </h1>
              <p className="text-base md:text-lg text-white/90 leading-relaxed max-w-2xl mb-6">
                {config?.heroSubtitle || config?.hero?.subtitle || `احجز موعدك بسهولة في ${clinicName} وتابع زيارتك وروشتتك من مكان واحد.`}
              </p>

              <div className="flex flex-wrap gap-3 mb-6">
                <button onClick={() => handleBookService('')} disabled={!bookingEnabled} className="btn-primary px-5 py-3 disabled:opacity-50">
                  <Calendar className="w-5 h-5 ml-2" />
                  {bookingEnabled ? 'احجز موعدك الآن' : 'الحجز مغلق مؤقتًا'}
                </button>
                <Link to={`/clinic/${clinicInfo.slug}/dashboard`} className="btn-secondary bg-white/15 text-white border-white/25 hover:bg-white/20 px-5 py-3">
                  <User className="w-5 h-5 ml-2" />
                  دخول / ملفي الطبي
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-xl">
                <div className="rounded-xl bg-white/10 border border-white/15 p-3 backdrop-blur">
                  <p className="text-xs text-white/70 mb-1">التخصص</p>
                  <p className="font-semibold text-sm">{specialty}</p>
                </div>
                <div className="rounded-xl bg-white/10 border border-white/15 p-3 backdrop-blur">
                  <p className="text-xs text-white/70 mb-1">حالة الحجز</p>
                  <p className="font-semibold text-sm">{bookingEnabled ? 'متاح أونلاين' : 'مغلق مؤقتًا'}</p>
                </div>
                <div className="rounded-xl bg-white/10 border border-white/15 p-3 backdrop-blur col-span-2 sm:col-span-1">
                  <p className="text-xs text-white/70 mb-1">التقييمات</p>
                  <p className="font-semibold text-sm flex items-center gap-1"><Star className="w-4 h-4 text-gold-300" /> {reviews.length > 0 ? 'تقييمات موثقة' : 'جديد على المنصة'}</p>
                </div>
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.1 }} className="md:justify-self-end w-full max-w-md">
              <div className="bg-white/95 dark:bg-gray-900/95 backdrop-blur rounded-2xl border border-white/40 dark:border-gray-700 shadow-2xl p-5">
                <div className="flex items-center gap-4">
                  <div className="w-20 h-20 rounded-2xl bg-gray-100 dark:bg-gray-800 overflow-hidden border border-gray-200 dark:border-gray-700 flex items-center justify-center">
                    {doctorImage ? <img src={doctorImage} alt={doctorName || clinicName} className="w-full h-full object-cover" /> : <User className="w-8 h-8 text-gray-400" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-primary-600 dark:text-primary-400 font-semibold mb-1">الطبيب / العيادة</p>
                    <h2 className="text-lg font-bold text-gray-900 dark:text-white truncate">{doctorName || clinicName}</h2>
                    <p className="text-sm text-gray-600 dark:text-gray-300 truncate">{specialty}</p>
                  </div>
                </div>
                <div className="mt-4 space-y-2 text-sm text-gray-600 dark:text-gray-300">
                  {phone && <p className="flex items-center gap-2"><Phone className="w-4 h-4 text-primary-500" /><span dir="ltr">{phone}</span></p>}
                  {address && <p className="flex items-center gap-2"><MapPin className="w-4 h-4 text-primary-500" /><span className="line-clamp-2">{address}</span></p>}
                </div>
                <button onClick={() => scrollTo('services')} className="mt-4 w-full btn-secondary justify-center py-2.5 text-sm">
                  استعرض الخدمات <ChevronDown className="w-4 h-4 mr-2" />
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Doctor bio / qualifications */}
      <section ref={sectionRefs.doctor} className="max-w-6xl mx-auto px-4 py-12">
        <div className="grid md:grid-cols-2 gap-6">
          <div className="card-surface p-6">
            <div className="flex items-center gap-2 mb-4">
              <Stethoscope className="w-5 h-5 text-primary-600" />
              <h3 className="text-xl font-bold">كلمة الطبيب</h3>
            </div>
            <p className="text-gray-600 dark:text-gray-300 leading-8 whitespace-pre-line">
              {doctorBio || 'أهلاً بك. نسعد بخدمتك وتقديم رعاية طبية دقيقة ومتابعة واضحة لحالتك داخل العيادة.'}
            </p>
          </div>
          <div className="card-surface p-6">
            <div className="flex items-center gap-2 mb-4">
              <BadgeCheck className="w-5 h-5 text-primary-600" />
              <h3 className="text-xl font-bold">المؤهلات والخبرة</h3>
            </div>
            {doctorQualifications ? (
              <div className="text-gray-600 dark:text-gray-300 leading-8 whitespace-pre-line">{doctorQualifications}</div>
            ) : (
              <ul className="space-y-2 text-gray-600 dark:text-gray-300">
                <li className="flex items-start gap-2"><CheckLike />خبرة عملية في التشخيص والمتابعة.</li>
                <li className="flex items-start gap-2"><CheckLike />اهتمام بجودة الخدمة وخصوصية المريض.</li>
                <li className="flex items-start gap-2"><CheckLike />متابعة واضحة للحالة بعد الكشف عند الحاجة.</li>
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Services */}
      <section ref={sectionRefs.services} className="max-w-6xl mx-auto px-4 pb-12">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-sm text-primary-600 dark:text-primary-400 font-semibold mb-1">خدمات العيادة</p>
            <h3 className="text-2xl md:text-3xl font-bold">${config?.pricesVisible !== false ? 'الخدمات الطبية والأسعار' : 'الخدمات الطبية'}</h3>
            <p className="text-gray-600 dark:text-gray-400 mt-2">اختر الخدمة المناسبة واحجز موعدك مباشرة.</p>
          </div>
        </div>

        {services.length === 0 ? (
          <div className="card-surface p-8 text-center text-gray-500 dark:text-gray-400">لم يتم إضافة خدمات بعد. يمكنك الحجز العام من زر "احجز موعدًا".</div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {services.map((service, idx) => {
              const name = service.name || service.title || `خدمة ${idx + 1}`;
              const priceInfo = storageEngine.getServicePriceDisplay(service);
              return (
                <motion.div key={service.id || idx} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="card-surface p-5 flex flex-col">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="w-11 h-11 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-600 flex items-center justify-center">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    {priceInfo.label && (
                      <span
                        className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${priceInfo.show ? '' : 'border'}`}
                        style={priceInfo.show
                          ? { color: 'var(--portal-primary)', background: 'var(--portal-soft)' }
                          : { color: 'var(--portal-muted)', borderColor: 'var(--portal-border)' }}
                      >
                        {priceInfo.label}
                      </span>
                    )}
                  </div>
                  <h4 className="font-bold text-lg mb-2">{name}</h4>
                  <p className="text-sm text-gray-600 dark:text-gray-400 leading-7 flex-1">{service.description || 'خدمة طبية مقدمة داخل العيادة.'}</p>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{service.duration ? `${service.duration} دقيقة` : 'حسب الموعد'}</span>
                    <button onClick={() => handleBookService(service.id)} disabled={!bookingEnabled} className="btn-primary px-3 py-2 text-sm disabled:opacity-50">
                      احجز هذه الخدمة
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>

      {/* Gallery */}
      <section ref={sectionRefs.gallery} className="max-w-6xl mx-auto px-4 pb-12">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-sm text-primary-600 dark:text-primary-400 font-semibold mb-1">صور العيادة</p>
            <h3 className="text-2xl md:text-3xl font-bold">معرض العيادة</h3>
          </div>
        </div>
        {gallery.length === 0 ? (
          <div className="card-surface p-8 text-center text-gray-500 dark:text-gray-400 flex flex-col items-center gap-2">
            <ImageIcon className="w-8 h-8 opacity-60" />
            <p>لا توجد صور معرض مضافة حالياً.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {gallery.map((img, idx) => (
              <button key={idx} onClick={() => setLightboxImage(img)} className="group relative rounded-2xl overflow-hidden border border-gray-200 dark:border-gray-800 bg-gray-100 dark:bg-gray-900 aspect-[4/3]">
                <img src={img} alt={`صورة العيادة ${idx + 1}`} className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300" loading="lazy" />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors" />
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Schedule + Contact */}
      <section ref={sectionRefs.schedule} className="max-w-6xl mx-auto px-4 pb-12">
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="card-surface p-6" style={{ borderColor: 'var(--portal-border)' }}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'var(--portal-soft)', color: 'var(--portal-primary)' }}>
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-bold">مواعيد عمل العيادة</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">جدولة الأسبوع محدثة من إعدادات العيادة</p>
                </div>
              </div>
              <span
                className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold"
                style={openNow
                  ? { background: 'var(--portal-soft)', color: 'var(--portal-primary)' }
                  : { background: '#fee2e2', color: '#b91c1c' }}
              >
                <span className="w-2 h-2 rounded-full" style={{ background: 'currentColor' }} />
                {openNow ? 'مفتوح الآن' : 'مغلق حالياً'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 mt-5">
              {PORTAL_DAY_KEYS.map((key) => {
                const day = workingHours?.[key] || {};
                const closed = isDayClosed(day);
                const isToday = currentDayKey === key;
                return (
                  <div
                    key={key}
                    className={`relative rounded-xl p-3 text-center border transition-all ${isToday ? 'shadow-md ring-2' : ''}`}
                    style={{
                      background: isToday ? 'var(--portal-soft)' : 'var(--portal-surface)',
                      borderColor: isToday ? 'var(--portal-primary)' : 'var(--portal-border)',
                      ...(isToday ? { '--tw-ring-color': 'var(--portal-primary)' } : {}),
                    }}
                  >
                    {isToday && (
                      <span className="absolute -top-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded-full text-white" style={{ background: 'var(--portal-primary)' }}>
                        اليوم
                      </span>
                    )}
                    <p className="font-bold text-sm mb-2" style={{ color: 'var(--portal-text)' }}>{DAY_LABELS[key]}</p>
                    {closed ? (
                      <p className="text-xs font-medium text-red-500">مغلق</p>
                    ) : (
                      <p className="text-xs leading-6 font-medium" style={{ color: 'var(--portal-muted)' }} dir="rtl">
                        {formatPortalTime12(day.from || day.open)}
                        <br />
                        إلى {formatPortalTime12(day.to || day.close)}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl p-4" style={{ background: 'var(--portal-soft)', border: '1px solid var(--portal-border)' }}>
              <div className="flex items-center gap-2 text-sm">
                <Stethoscope className="w-4 h-4" style={{ color: 'var(--portal-primary)' }} />
                <span className="font-semibold">مدة الكشف التقريبية: {consultationDuration} دقيقة</span>
              </div>
              <p className="text-xs" style={{ color: 'var(--portal-muted)' }}>
                تُعرض المواعيد بصيغة صباحاً / مساءً، وقد تتغير حسب ضغط العيادة.
              </p>
            </div>
          </div>

          <div ref={sectionRefs.contact} className="card-surface p-6">
            <div className="flex items-center gap-2 mb-4">
              <Phone className="w-5 h-5 text-primary-600" />
              <h3 className="text-xl font-bold">التواصل والموقع</h3>
            </div>
            <div className="space-y-3 text-sm">
              {phone && (
                <a href={`tel:${phone}`} className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
                  <Phone className="w-4 h-4 text-primary-600" />
                  <span className="text-gray-500">الهاتف:</span>
                  <span dir="ltr" className="font-medium text-gray-800 dark:text-gray-100">{phone}</span>
                </a>
              )}
              {whatsappLink && (
                <a href={whatsappLink} target="_blank" rel="noreferrer" className="flex items-center gap-3 p-3 rounded-xl bg-green-50 dark:bg-green-900/10 hover:bg-green-100 dark:hover:bg-green-900/20 transition-colors">
                  <MessageCircle className="w-4 h-4 text-green-600" />
                  <span className="text-gray-600 dark:text-gray-300">واتساب مباشر</span>
                  <span className="mr-auto text-green-700 dark:text-green-400 text-xs font-medium">فتح المحادثة</span>
                </a>
              )}
              {email && (
                <a href={`mailto:${email}`} className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
                  <Mail className="w-4 h-4 text-primary-600" />
                  <span className="text-gray-500">البريد:</span>
                  <span dir="ltr" className="font-medium text-gray-800 dark:text-gray-100 truncate">{email}</span>
                </a>
              )}
              {address && (
                <div className="flex items-start gap-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60">
                  <MapPin className="w-4 h-4 text-primary-600 mt-0.5" />
                  <div>
                    <p className="text-gray-500 mb-1">العنوان</p>
                    <p className="font-medium text-gray-800 dark:text-gray-100 leading-7">{address}</p>
                  </div>
                </div>
              )}
              {mapUrl && (
                <a href={mapUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-primary-600 dark:text-primary-400 font-medium hover:underline">
                  <ExternalLink className="w-4 h-4" />
                  فتح الموقع على Google Maps
                </a>
              )}
            </div>

            <div className="mt-5 rounded-xl border border-primary-100 dark:border-primary-900/40 bg-primary-50/60 dark:bg-primary-900/10 p-4">
              <p className="text-sm font-semibold text-primary-800 dark:text-primary-200 mb-1">حجز سريع</p>
              <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">سجّل بياناتك مرة واحدة واحجز موعدك في دقائق.</p>
              <button onClick={() => handleBookService('')} disabled={!bookingEnabled} className="btn-primary w-full justify-center py-2.5 disabled:opacity-50">
                <Calendar className="w-4 h-4 ml-2" />
                الانتقال إلى صفحة الحجز
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Reviews */}
      <section className="max-w-6xl mx-auto px-4 pb-14">
        <div className="flex items-center gap-2 mb-5">
          <Star className="w-5 h-5 text-gold-500" />
          <h3 className="text-xl font-bold">آراء المرضى</h3>
        </div>
        {loadingReviews ? (
          <div className="card-surface p-6 text-gray-500 dark:text-gray-400">جارٍ تحميل التقييمات...</div>
        ) : reviews.length === 0 ? (
          <div className="card-surface p-6 text-gray-500 dark:text-gray-400">لا توجد تقييمات موثقة بعد.</div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {reviews.slice(0, 6).map((r) => (
              <div key={r.id} className="card-surface p-5">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-semibold">{r.patientName || 'مريض'}</p>
                  <div className="flex items-center gap-1 text-gold-500">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className={`w-4 h-4 ${i < Number(r.rating || 0) ? 'fill-current' : ''}`} />
                    ))}
                  </div>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-300 leading-7">{r.comment || 'تجربة جيدة وخدمة محترمة.'}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Footer CTA */}
      <footer className="border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950">
        <div className="max-w-6xl mx-auto px-4 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <p className="font-bold text-lg">{clinicName}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">بوابة المريض الآمنة لحجز المواعيد ومتابعة الزيارات والروشتات.</p>
          </div>
          <div className="flex gap-2">
            <Link to={`/clinic/${clinicInfo.slug}/dashboard`} className="btn-secondary px-4 py-2">ملفي الطبي</Link>
            <button onClick={() => handleBookService('')} className="btn-primary px-4 py-2">احجز الآن</button>
          </div>
        </div>
      </footer>

      {/* Lightbox */}
      <AnimatePresence>
        {lightboxImage && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-black/80 p-4 flex items-center justify-center" onClick={() => setLightboxImage('')}>
            <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.96, opacity: 0 }} className="relative max-w-5xl w-full" onClick={(e) => e.stopPropagation()}>
              <button onClick={() => setLightboxImage('')} className="absolute -top-10 left-0 text-white/90 hover:text-white flex items-center gap-1 text-sm">
                <X className="w-4 h-4" /> إغلاق
              </button>
              <img src={lightboxImage} alt="معاينة الصورة" className="w-full max-h-[80vh] object-contain rounded-xl bg-black" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function CheckLike() {
  return <span className="mt-2 w-1.5 h-1.5 rounded-full bg-primary-500 inline-block flex-shrink-0" />;
}
