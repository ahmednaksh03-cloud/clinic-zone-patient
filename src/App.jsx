import { Component, Suspense, useCallback, useEffect, useState } from 'react';
import { lazyWithRetry, isChunkLoadError, recoverFromChunkLoadFailure } from './utils/chunkRecovery';
import { BrowserRouter as Router, Routes, Route, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import ClinicNotFound from './components/ClinicNotFound';
import LoadingScreen from './components/LoadingScreen';
import { storageEngine } from './cloud-storage/storageEngine';
import { applyPortalTheme } from './utils/portalTheme';
import './index.css';

// Route-level code splitting for instant Patient Portal first paint on mobile networks.
// lazyWithRetry recovers automatically when a deployment replaces a hashed chunk.
const PatientPortal = lazyWithRetry(() => import('./pages/PatientPortal'));
const BookingPage = lazyWithRetry(() => import('./pages/BookingPage'));
const PatientDashboard = lazyWithRetry(() => import('./pages/PatientDashboard'));

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('[PatientPortal ErrorBoundary]', error, info);

    // Stale hashed chunk after a deploy: clear caches/SW and reload once.
    if (isChunkLoadError(error)) {
      void recoverFromChunkLoadFailure();
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-gray-50 dark:bg-gray-950" dir="rtl">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-8 text-center shadow-lg space-y-4">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">حدث خطأ غير متوقع</h2>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              تعذر عرض الصفحة في الوقت الحالي. يرجى إعادة المحاولة أو تحديث الصفحة.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, error: null })}
                className="px-5 py-2.5 rounded-xl bg-amber-500 text-white font-bold text-sm hover:bg-amber-600 transition-colors"
              >
                إعادة المحاولة
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 font-semibold text-sm hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
              >
                تحديث الصفحة
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function ConnectionTimeoutView({ message, onRetry }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-gray-50 dark:bg-gray-950" dir="rtl">
      <div className="max-w-md w-full rounded-2xl bg-white dark:bg-gray-900 border border-amber-300/40 p-8 text-center shadow-lg space-y-4">
        <div className="w-14 h-14 mx-auto rounded-full bg-amber-500/15 text-amber-600 flex items-center justify-center text-2xl font-bold">
          !
        </div>
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">الاتصال بطيء أو غير مستقر</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          {message || 'تعذر الاتصال بخادم العيادة في الوقت المحدد. تأكد من اتصالك بالإنترنت ثم حاول مجدداً.'}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="px-6 py-2.5 rounded-xl bg-amber-500 text-white font-bold text-sm hover:bg-amber-600 transition-colors"
        >
          إعادة المحاولة
        </button>
      </div>
    </div>
  );
}

function ClinicRoutes() {
  const { slug } = useParams();
  const [clinicValidated, setClinicValidated] = useState(false);
  const [validating, setValidating] = useState(true);
  const [timedOut, setTimedOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [clinicInfo, setClinicInfo] = useState(null);
  const [retryToken, setRetryToken] = useState(0);

  const handleRetry = useCallback(() => {
    setTimedOut(false);
    setErrorMessage('');
    setValidating(true);
    setRetryToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let active = true;
    let unsubConfig = () => {};

    const validateClinic = async () => {
      if (!slug) {
        if (active) setValidating(false);
        return;
      }

      setValidating(true);
      setTimedOut(false);
      setErrorMessage('');

      try {
        await storageEngine.initialize(slug);
        if (!active) return;

        // Immediately unblock the UI using initialized clinic/config, then fetch reviews
        const baseClinic = storageEngine.getCurrentClinic();
        const cfg = storageEngine.getConfig();
        const initialInfo = {
          id: baseClinic?.id,
          docId: baseClinic?.docId,
          slug: baseClinic?.slug || slug,
          name: baseClinic?.name || '',
          config: cfg || storageEngine.getDefaultConfig(),
          reviewCount: 0,
          averageRating: 0,
        };
        setClinicInfo(initialInfo);
        setClinicValidated(true);

        if (initialInfo.name) {
          document.title = `${initialInfo.name} | احجز موعدك`;
        }
        applyPortalTheme(cfg || {});

        // Load full public info (reviews/ratings) non-blocking in the background
        storageEngine.getClinicPublicInfo(slug).then((fullInfo) => {
          if (!active || !fullInfo) return;
          setClinicInfo(fullInfo);
          if (fullInfo.name) {
            document.title = `${fullInfo.name} | احجز موعدك`;
          }
          const themeConfig = {
            ...(fullInfo?.settings?.theme ? { theme: fullInfo.settings.theme } : {}),
            ...(storageEngine.getConfig() || {}),
          };
          applyPortalTheme(themeConfig);
        }).catch(() => {});

        // Real-time theme/config sync from Doctor Dashboard
        unsubConfig = storageEngine.onConfigChange((nextCfg) => {
          if (!active) return;
          applyPortalTheme({
            ...(nextCfg || {}),
          });
        });
      } catch (error) {
        if (!active) return;
        console.error('Clinic validation error:', error);
        if (error?.code === 'TIMEOUT') {
          setTimedOut(true);
          setErrorMessage(error.message || '');
        } else {
          setClinicValidated(false);
        }
      } finally {
        if (active) setValidating(false);
      }
    };

    validateClinic();

    return () => {
      active = false;
      try { unsubConfig?.(); } catch {}
    };
  }, [slug, retryToken]);

  if (validating) {
    return <LoadingScreen message="جارٍ التحقق من بيانات العيادة..." />;
  }

  if (timedOut) {
    return <ConnectionTimeoutView message={errorMessage} onRetry={handleRetry} />;
  }

  if (!clinicValidated) {
    return <ClinicNotFound slug={slug} />;
  }

  return (
    <ErrorBoundary>
      <Suspense fallback={<LoadingScreen message="جارٍ تحميل بوابة العيادة..." />}>
        <AnimatePresence mode="wait">
          <Routes>
            <Route index element={<PatientPortal clinicInfo={clinicInfo} />} />
            <Route path="booking" element={<BookingPage clinicInfo={clinicInfo} />} />
            <Route path="dashboard" element={<PatientDashboard clinicInfo={clinicInfo} />} />
            <Route path="*" element={<Navigate to={`/clinic/${slug}`} replace />} />
          </Routes>
        </AnimatePresence>
      </Suspense>
    </ErrorBoundary>
  );
}

function NoClinicSelected() {
  const [searchParams] = useSearchParams();
  const queryClinic = String(searchParams.get('clinic') || searchParams.get('id') || '').trim();
  if (queryClinic) {
    return <Navigate to={`/clinic/${encodeURIComponent(queryClinic)}`} replace />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 p-4" dir="rtl">
      <div className="max-w-md w-full text-center px-6 py-10 rounded-3xl bg-white dark:bg-gray-900 border border-amber-300/25 shadow-xl space-y-4">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-slate-950 font-black text-2xl shadow-lg">
          CZ
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">
          بوابة المريض - كلينيك زون
        </h1>
        <p className="text-gray-600 dark:text-gray-400 text-sm leading-relaxed">
          يرجى الدخول عبر رابط العيادة المخصص الذي أرسله لك الطبيب لحجز موعدك أو متابعة ملفك الطبي.
        </p>
        <div className="pt-2 text-xs text-gray-400 font-mono" dir="ltr">
          /clinic/&lt;clinic-slug&gt;
        </div>
      </div>
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <Router>
        <div className="min-h-screen transition-colors duration-300">
          <Routes>
            <Route path="/clinic/:slug/*" element={<ClinicRoutes />} />
            <Route path="*" element={<NoClinicSelected />} />
          </Routes>
        </div>
      </Router>
    </ErrorBoundary>
  );
}

export default App;
