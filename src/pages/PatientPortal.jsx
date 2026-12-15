import { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { storageEngine } from '../cloud-storage/storageEngine';
import {
  Stethoscope,
  Calendar,
  User,
  Star,
  MapPin,
  Phone,
  Mail,
  Clock,
  CheckCircle,
  ArrowLeft,
  ChevronRight,
  Heart,
  Shield,
  Truck,
  Zap,
  Menu,
  X,
  Sun,
  Moon
} from 'lucide-react';

const SECTIONS = [
  { id: 'hero', label: 'الرئيسية', icon: '🏠' },
  { id: 'services', label: 'الخدمات', icon: '🩺' },
  { id: 'doctors', label: 'الأطباء', icon: '👨‍⚕️' },
  { id: 'reviews', label: 'التقييمات', icon: '⭐' },
  { id: 'contact', label: 'التواصل', icon: '📞' }
];

function PatientPortal({ clinicInfo }) {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState('hero');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [config, setConfig] = useState(null);
  const sectionRefs = useRef({});

  // Initialize dark mode from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('darkMode');
    if (saved !== null) {
      setDarkMode(JSON.parse(saved));
    }
  }, []);

  // Load clinic config and reviews
  useEffect(() => {
    if (!clinicInfo) return;

    const loadData = async () => {
      try {
        // Get portal config
        const portalConfig = await storageEngine.getConfig();
        setConfig(portalConfig);

        // Load verified reviews
        const verifiedReviews = await storageEngine.getVerifiedReviews();
        setReviews(verifiedReviews);
      } catch (error) {
        console.error('Failed to load clinic data:', error);
      } finally {
        setLoadingReviews(false);
      }
    };

    loadData();

    // Listen for real-time config changes
    const unsubscribeConfig = storageEngine.onConfigChange((newConfig) => {
      setConfig(newConfig);
    });

    // Listen for real-time reviews changes
    const unsubscribeReviews = storageEngine.onVerifiedReviewsChange((newReviews) => {
      setReviews(newReviews);
    });

    return () => {
      unsubscribeConfig();
      unsubscribeReviews();
    };
  }, [clinicInfo]);

  // Scroll to section
  const scrollToSection = (sectionId) => {
    const element = sectionRefs.current[sectionId];
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
      setActiveSection(sectionId);
      setMobileMenuOpen(false);
    }
  };

  // Handle CTA click
  const handleCTAClick = () => {
    if (config?.hero?.ctaAction === 'booking') {
      navigate('/booking');
    } else if (config?.hero?.ctaAction === 'contact') {
      scrollToSection('contact');
    } else {
      navigate('/booking');
    }
  };

  const effectiveConfig = config || clinicInfo?.config || storageEngine.getDefaultConfig();

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Navigation */}
      <nav className="fixed top-0 right-0 left-0 z-50 glass-strong border-b border-gray-200/50 dark:border-gray-700/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link to={`/clinic/${clinicInfo?.slug}`} className="flex items-center gap-3">
              {effectiveConfig.appearance?.logo ? (
                <img src={effectiveConfig.appearance.logo} alt={clinicInfo?.name} className="h-10 w-auto" />
              ) : (
                <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-primary-600 to-gold-500">
                  <Stethoscope className="w-6 h-6 text-white" />
                </div>
              )}
              <span className="font-bold text-xl text-gray-900 dark:text-white hidden sm:block">
                {clinicInfo?.name || 'عيادة'}
              </span>
            </Link>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-1">
              {SECTIONS.map((section) => (
                <button
                  key={section.id}
                  onClick={() => scrollToSection(section.id)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                    activeSection === section.id
                      ? 'bg-primary-600 text-white shadow-lg'
                      : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
                  }`}
                >
                  {section.label}
                </button>
              ))}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3">
              {/* Theme Toggle */}
              <button
                onClick={() => setDarkMode(!darkMode)}
                className="p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                aria-label={darkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
              >
                {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>

              {/* Booking CTA in Nav */}
              <Link
                to={`/clinic/${clinicInfo?.slug}/booking`}
                className="hidden sm:inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-primary-600 to-gold-500 text-white rounded-xl font-medium hover:from-primary-700 hover:to-gold-600 transition-all shadow-lg hover:shadow-xl"
              >
                <Calendar className="w-4 h-4" />
                احجز موعد
              </Link>

              {/* Mobile Menu Button */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <motion.div
            className="md:hidden py-4 border-t border-gray-200/50 dark:border-gray-700/50"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
          >
            <div className="flex flex-col gap-2">
              {SECTIONS.map((section) => (
                <button
                  key={section.id}
                  onClick={() => scrollToSection(section.id)}
                  className={`px-4 py-3 rounded-lg text-right font-medium transition-all ${
                    activeSection === section.id
                      ? 'bg-primary-600 text-white'
                      : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
                  }`}
                >
                  {section.label}
                </button>
              ))}
              <Link
                to={`/clinic/${clinicInfo?.slug}/booking`}
                className="px-4 py-3 bg-gradient-to-r from-primary-600 to-gold-500 text-white rounded-lg font-medium text-center"
              >
                احجز موعد الآن
              </Link>
            </div>
          </motion.div>
        )}
      </nav>

      {/* Main Content */}
      <main className="pt-16">
        {/* Hero Section */}
        <section
          ref={(el) => (sectionRefs.current.hero = el)}
          id="hero"
          className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 overflow-hidden"
          style={{
            backgroundImage: effectiveConfig.hero?.backgroundImage
              ? `url(${effectiveConfig.hero.backgroundImage})`
              : 'none',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundAttachment: 'fixed'
          }}
        >
          {/* Background overlay */}
          <div className="absolute inset-0 bg-gradient-to-br from-primary-900/90 via-primary-800/80 to-gold-900/90" />
          <div
            className="absolute inset-0 opacity-20 pointer-events-none"
            style={{
              backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.15) 1px, transparent 0)',
              backgroundSize: '40px 40px'
            }}
          />

          <div className="relative max-w-7xl mx-auto w-full py-20">
            <motion.div
              className="text-center"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
            >
              {/* Badge */}
              <motion.span
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 text-white text-sm font-medium mb-6"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.2 }}
              >
                <CheckCircle className="w-4 h-4 text-gold-400" />
                <span>عيادة معتمدة - خدمة متميزة</span>
              </motion.span>

              {/* Title */}
              <motion.h1
                className="text-4xl sm:text-5xl lg:text-6xl font-bold text-white mb-6 leading-tight"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
              >
                {effectiveConfig.hero?.title || 'مرحباً بكم في عيادتنا'}
              </motion.h1>

              {/* Subtitle */}
              <motion.p
                className="text-lg sm:text-xl text-white/90 max-w-3xl mx-auto mb-10 leading-relaxed"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
              >
                {effectiveConfig.hero?.subtitle || 'نوفر أفضل رعاية صحية لعملائنا الكرام بأحدث التقنيات وأكفأ الكوادر الطبية'}
              </motion.p>

              {/* CTA Buttons */}
              <motion.div
                className="flex flex-col sm:flex-row gap-4 justify-center items-center"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
              >
                <button
                  onClick={handleCTAClick}
                  className="group inline-flex items-center gap-3 px-8 py-4 bg-white text-primary-600 rounded-xl font-bold text-lg hover:bg-white/90 transition-all shadow-xl hover:shadow-2xl transform hover:-translate-y-1"
                >
                  <Calendar className="w-5 h-5" />
                  {effectiveConfig.hero?.ctaText || 'احجز موعدك الآن'}
                  <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </button>
                <button
                  onClick={() => scrollToSection('services')}
                  className="inline-flex items-center gap-3 px-8 py-4 bg-white/10 backdrop-blur-sm border border-white/30 text-white rounded-xl font-medium text-lg hover:bg-white/20 transition-all"
                >
                  <Stethoscope className="w-5 h-5" />
                  خدماتنا
                </button>
              </motion.div>

              {/* Trust Indicators */}
              <motion.div
                className="flex flex-wrap items-center justify-center gap-8 mt-16 text-white/70 text-sm"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 }}
              >
                <div className="flex items-center gap-2">
                  <Shield className="w-5 h-5 text-gold-400" />
                  <span>مرخصة من وزارة الصحة</span>
                </div>
                <div className="flex items-center gap-2">
                  <Star className="w-5 h-5 text-gold-400 fill-current" />
                  <span>{reviews.length > 0 ? `${(reviews.reduce((a, b) => a + b.rating, 0) / reviews.length).toFixed(1)}` : '4.9'} تقييم</span>
                </div>
                <div className="flex items-center gap-2">
                  <User className="w-5 h-5 text-gold-400" />
                  <span>{reviews.length}+ مريض راضٍ</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-gold-400" />
                  <span>متاح 24/7 للحجز</span>
                </div>
              </motion.div>
            </motion.div>
          </div>

          {/* Scroll indicator */}
          <motion.div
            className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 text-white/60"
            animate={{ y: [0, 10, 0] }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
            </svg>
            <span className="text-xs hidden sm:block">استكشف المزيد</span>
          </motion.div>
        </section>

        {/* Services Section */}
        <section
          ref={(el) => (sectionRefs.current.services = el)}
          id="services"
          className="py-20 px-4 bg-white dark:bg-gray-900"
        >
          <div className="max-w-7xl mx-auto">
            <motion.div
              className="text-center mb-16"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
            >
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-gold-400 text-sm font-medium mb-4">
                <Zap className="w-4 h-4" />
                خدماتنا الطبية
              </span>
              <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-4">
                رعاية صحية متكاملة
              </h2>
              <p className="text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
                نقدم مجموعة شاملة من الخدمات الطبية بأعلى معايير الجودة والرعاية
              </p>
            </motion.div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {(effectiveConfig.services || []).length > 0 ? (
                effectiveConfig.services.map((service, index) => (
                  <ServiceCard key={service.id || index} service={service} index={index} />
                ))
              ) : (
                // Default services if none configured
                [
                  { name: 'طب عام', description: 'فحوصات شاملة وتشخيص دقيق', icon: Stethoscope },
                  { name: 'أطفال', description: 'رعاية متخصصة للأطفال', icon: User },
                  { name: 'جلدية', description: 'علاج أمراض الجلد والبشرة', icon: Heart },
                  { name: 'أسنان', description: 'طب وجراحة الفم والأسنان', icon: Zap },
                  { name: 'نساء وتوليد', description: 'متابعة الحمل والولادة', icon: User },
                  { name: 'مختبر', description: 'تحاليل طبية دقيقة وسريعة', icon: Zap }
                ].map((service, index) => (
                  <ServiceCard key={index} service={service} index={index} />
                ))
              )}
            </div>
          </div>
        </section>

        {/* Doctors Section */}
        <section
          ref={(el) => (sectionRefs.current.doctors = el)}
          id="doctors"
          className="py-20 px-4 bg-gray-50 dark:bg-gray-800/50"
        >
          <div className="max-w-7xl mx-auto">
            <motion.div
              className="text-center mb-16"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
            >
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-gold-400 text-sm font-medium mb-4">
                <User className="w-4 h-4" />
                فريقنا الطبي
              </span>
              <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-4">
                أطباء متميزون بخبرة واسعة
              </h2>
              <p className="text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
                فريق طبي مؤهل وذو خبرة طويلة في تقديم أفضل رعاية صحية
              </p>
            </motion.div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {(effectiveConfig.doctors || []).length > 0 ? (
                effectiveConfig.doctors.map((doctor, index) => (
                  <DoctorCard key={doctor.id || index} doctor={doctor} index={index} />
                ))
              ) : (
                // Default doctors if none configured
                [
                  { name: 'د. أحمد محمد', specialty: 'استشاري طب عام', experience: '15 سنة', rating: 4.9 },
                  { name: 'د. سارة علي', specialty: 'اخصائية أطفال', experience: '12 سنة', rating: 4.8 },
                  { name: 'د. محمد حسن', specialty: 'استشاري جلدية', experience: '10 سنوات', rating: 4.9 }
                ].map((doctor, index) => (
                  <DoctorCard key={index} doctor={doctor} index={index} />
                ))
              )}
            </div>
          </div>
        </section>

        {/* Reviews Section */}
        <section
          ref={(el) => (sectionRefs.current.reviews = el)}
          id="reviews"
          className="py-20 px-4 bg-white dark:bg-gray-900"
        >
          <div className="max-w-7xl mx-auto">
            <motion.div
              className="text-center mb-16"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
            >
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-gold-400 text-sm font-medium mb-4">
                <Star className="w-4 h-4 fill-current" />
                آراء مرضانا
              </span>
              <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-4">
                تجارب حقيقية من مرضى حقيقيين
              </h2>
              <p className="text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
                تقييمات موثقة من مرضى أتموا زياراتهم بنجاح
              </p>
            </motion.div>

            {loadingReviews ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((i) => (
                  <ReviewCardSkeleton key={i} />
                ))}
              </div>
            ) : reviews.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {reviews.map((review) => (
                  <ReviewCard key={review.id} review={review} />
                ))}
              </div>
            ) : (
              <motion.div
                className="text-center py-16"
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
              >
                <Star className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4 fill-current" />
                <h3 className="text-xl font-medium text-gray-900 dark:text-white mb-2">لا توجد تقييمات بعد</h3>
                <p className="text-gray-600 dark:text-gray-400">كن أول من يشارك تجربته بعد زيارة العيادة</p>
              </motion.div>
            )}
          </div>
        </section>

        {/* Contact Section */}
        <section
          ref={(el) => (sectionRefs.current.contact = el)}
          id="contact"
          className="py-20 px-4 bg-primary-900 text-white"
        >
          <div className="max-w-7xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
              <motion.div
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
              >
                <h2 className="text-3xl sm:text-4xl font-bold mb-6">
                  تواصل معنا
                </h2>
                <p className="text-white/70 text-lg mb-8 leading-relaxed">
                  يسعدنا تواصلكم معنا لحجز المواعيد أو الاستفسار عن خدماتنا. فريقنا جاهز لخدمتكم على مدار الساعة.
                </p>

                <div className="space-y-6">
                  <ContactItem
                    icon={MapPin}
                    title="العنوان"
                    content="الرياض، المملكة العربية السعودية"
                  />
                  <ContactItem
                    icon={Phone}
                    title="الهاتف"
                    content="+966 50 123 4567"
                  />
                  <ContactItem
                    icon={Mail}
                    title="البريد الإلكتروني"
                    content="info@clinic-zone.com"
                  />
                  <ContactItem
                    icon={Clock}
                    title="ساعات العمل"
                    content="السبت - الخميس: 9 صباحاً - 5 مساءً"
                  />
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: 30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.2 }}
              >
                <div className="glass-strong p-8 rounded-2xl border border-white/10">
                  <h3 className="text-2xl font-bold mb-6">احجز موعدك الآن</h3>
                  <Link
                    to={`/clinic/${clinicInfo?.slug}/booking`}
                    className="w-full inline-flex items-center justify-center gap-3 px-6 py-4 bg-gradient-to-r from-primary-600 to-gold-500 text-white rounded-xl font-bold text-lg hover:from-primary-700 hover:to-gold-600 transition-all shadow-xl"
                  >
                    <Calendar className="w-5 h-5" />
                    الانتقال لصفحة الحجز
                    <ChevronRight className="w-5 h-5" />
                  </Link>
                </div>
              </motion.div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-12 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-600 to-gold-500 flex items-center justify-center">
                  <Stethoscope className="w-6 h-6 text-white" />
                </div>
                <span className="font-bold text-xl">{clinicInfo?.name || 'Clinic Zone'}</span>
              </div>
              <p className="text-gray-400 text-sm leading-relaxed">
                بوابة المرضى المتكاملة لحجز المواعيد ومتابعة الرعاية الصحية بسهولة وأمان.
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-4">روابط سريعة</h4>
              <ul className="space-y-2 text-gray-400 text-sm">
                <li><Link to={`/clinic/${clinicInfo?.slug}`} className="hover:text-gold-400 transition-colors">الرئيسية</Link></li>
                <li><Link to={`/clinic/${clinicInfo?.slug}/booking`} className="hover:text-gold-400 transition-colors">حجز موعد</Link></li>
                <li><Link to={`/clinic/${clinicInfo?.slug}/dashboard`} className="hover:text-gold-400 transition-colors">لوحة المريض</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">الخدمات</h4>
              <ul className="space-y-2 text-gray-400 text-sm">
                <li>حجز المواعيد الإلكتروني</li>
                <li>السجلات الطبية</li>
                <li>الوصفات الطبية</li>
                <li>التقييمات والمراجعات</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">تواصل معنا</h4>
              <ul className="space-y-2 text-gray-400 text-sm">
                <li>📞 +966 50 123 4567</li>
                <li>✉️ info@clinic-zone.com</li>
                <li>📍 الرياض، المملكة العربية السعودية</li>
              </ul>
            </div>
          </div>
          <div className="border-t border-gray-800 pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-gray-400 text-sm">
              © {new Date().getFullYear()} {clinicInfo?.name || 'Clinic Zone'}. جميع الحقوق محفوظة.
            </p>
            <div className="flex items-center gap-6">
              <a href="#" className="text-gray-400 hover:text-gold-400 transition-colors">سياسة الخصوصية</a>
              <a href="#" className="text-gray-400 hover:text-gold-400 transition-colors">شروط الاستخدام</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

// Service Card Component
function ServiceCard({ service, index }) {
  const Icon = service.icon || Stethoscope;

  return (
    <motion.div
      className="group glass-strong p-6 rounded-2xl border border-gray-200/50 dark:border-gray-700/50 hover:border-primary-500/50 dark:hover:border-gold-500/50 transition-all duration-300 hover:shadow-xl hover:-translate-y-1"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay: index * 0.1 }}
    >
      <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-primary-100 to-gold-100 dark:from-primary-900/30 dark:to-gold-900/30 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
        <Icon className="w-7 h-7 text-primary-600 dark:text-gold-400" />
      </div>
      <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
        {service.name}
      </h3>
      <p className="text-gray-600 dark:text-gray-400">
        {service.description}
      </p>
    </motion.div>
  );
}

// Doctor Card Component
function DoctorCard({ doctor, index }) {
  return (
    <motion.div
      className="group glass-strong p-6 rounded-2xl border border-gray-200/50 dark:border-gray-700/50 hover:border-primary-500/50 dark:hover:border-gold-500/50 transition-all duration-300 hover:shadow-xl hover:-translate-y-1"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay: index * 0.1 }}
    >
      <div className="flex items-center gap-4 mb-4">
        <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-primary-100 to-gold-100 dark:from-primary-900/30 dark:to-gold-900/30 flex items-center justify-center flex-shrink-0">
          <User className="w-8 h-8 text-primary-600 dark:text-gold-400" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">
            {doctor.name}
          </h3>
          <p className="text-primary-600 dark:text-gold-400 text-sm font-medium">
            {doctor.specialty}
          </p>
        </div>
      </div>
      <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400">
        <span className="flex items-center gap-1">
          <Star className="w-4 h-4 fill-current text-gold-400" />
          {doctor.rating}
        </span>
        <span className="flex items-center gap-1">
          <Clock className="w-4 h-4" />
          {doctor.experience}
        </span>
      </div>
    </motion.div>
  );
}

// Review Card Component
function ReviewCard({ review }) {
  const formatDate = (timestamp) => {
    if (!timestamp) return '';
    return new Date(timestamp).toLocaleDateString('ar-SA', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  return (
    <motion.div
      className="glass-strong p-6 rounded-2xl border border-gray-200/50 dark:border-gray-700/50 hover:border-primary-500/50 dark:hover:border-gold-500/50 transition-all duration-300"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
    >
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-100 to-gold-100 dark:from-primary-900/30 dark:to-gold-900/30 flex items-center justify-center">
          <User className="w-5 h-5 text-primary-600 dark:text-gold-400" />
        </div>
        <div>
          <h4 className="font-bold text-gray-900 dark:text-white">{review.patientName}</h4>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={`w-4 h-4 fill-current ${
                  star <= review.rating ? 'text-gold-400' : 'text-gray-300 dark:text-gray-600'
                }`}
              />
            ))}
            <span className="text-sm text-gray-500 dark:text-gray-400 ml-1">
              {review.rating}/5
            </span>
          </div>
        </div>
      </div>
      <p className="text-gray-600 dark:text-gray-400 mb-4 leading-relaxed">
        {review.comment || 'زيارة ممتازة وخدمة راقية، أنصح بها الجميع.'}
      </p>
      <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-500">
        <span className="flex items-center gap-1">
          <CheckCircle className="w-3 h-3 text-green-500" />
          تقييم موثق
        </span>
        <span>{formatDate(review.createdAt)}</span>
      </div>
    </motion.div>
  );
}

// Review Card Skeleton
function ReviewCardSkeleton() {
  return (
    <div className="glass-strong p-6 rounded-2xl border border-gray-200/50 dark:border-gray-700/50 animate-pulse">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-full bg-gray-200 dark:bg-gray-700" />
        <div>
          <div className="h-4 w-32 bg-gray-200 dark:bg-gray-700 rounded" />
          <div className="h-3 w-48 bg-gray-200 dark:bg-gray-700 rounded mt-1" />
        </div>
      </div>
      <div className="h-4 w-full bg-gray-200 dark:bg-gray-700 rounded mb-2" />
      <div className="h-4 w-3/4 bg-gray-200 dark:bg-gray-700 rounded mb-2" />
      <div className="h-4 w-1/2 bg-gray-200 dark:bg-gray-700 rounded" />
    </div>
  );
}

// Contact Item Component
function ContactItem({ icon: Icon, title, content }) {
  return (
    <div className="flex items-start gap-4">
      <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center flex-shrink-0">
        <Icon className="w-6 h-6 text-gold-400" />
      </div>
      <div>
        <h4 className="font-semibold text-white">{title}</h4>
        <p className="text-white/70">{content}</p>
      </div>
    </div>
  );
}

export default PatientPortal;