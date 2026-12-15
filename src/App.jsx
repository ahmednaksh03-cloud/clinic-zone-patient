import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import PatientPortal from './pages/PatientPortal';
import BookingPage from './pages/BookingPage';
import PatientDashboard from './pages/PatientDashboard';
import ClinicNotFound from './components/ClinicNotFound';
import LoadingScreen from './components/LoadingScreen';
import { storageEngine } from './cloud-storage/storageEngine';
import { applyPortalTheme, getPatientThemeOverride } from './utils/portalTheme';
import './index.css';

function ClinicRoutes() {
  const { slug } = useParams();
  const [clinicValidated, setClinicValidated] = useState(false);
  const [validating, setValidating] = useState(true);
  const [clinicInfo, setClinicInfo] = useState(null);

  useEffect(() => {
    let unsubConfig = () => {};
    const validateClinic = async () => {
      if (!slug) {
        setValidating(false);
        return;
      }

      try {
        await storageEngine.initialize(slug);
        const info = await storageEngine.getClinicPublicInfo(slug);

        if (info) {
          setClinicInfo(info);
          setClinicValidated(true);
          const cfg = storageEngine.getConfig();
          applyPortalTheme(getPatientThemeOverride() || cfg?.themeId || 'emerald-white');

          // تطبيق تغييرات الثيم القادمة من إعدادات الطبيب فوراً (ما لم يختر المريض ثيماً يدوياً)
          unsubConfig = storageEngine.onConfigChange((nextCfg) => {
            if (!getPatientThemeOverride()) applyPortalTheme(nextCfg?.themeId || 'emerald-white');
          });
        } else {
          setClinicValidated(false);
        }
      } catch (error) {
        console.error('Clinic validation error:', error);
        setClinicValidated(false);
      } finally {
        setValidating(false);
      }
    };

    validateClinic();

    return () => {
      try { unsubConfig?.(); } catch {}
    };
  }, [slug]);

  if (validating) {
    return <LoadingScreen message="جارٍ التحقق من بيانات العيادة..." />;
  }

  if (!clinicValidated) {
    return <ClinicNotFound slug={slug} />;
  }

  return (
    <AnimatePresence mode="wait">
      <Routes>
        <Route index element={<PatientPortal clinicInfo={clinicInfo} />} />
        <Route path="booking" element={<BookingPage clinicInfo={clinicInfo} />} />
        <Route path="dashboard" element={<PatientDashboard clinicInfo={clinicInfo} />} />
        <Route path="*" element={<Navigate to={`/clinic/${slug}`} replace />} />
      </Routes>
    </AnimatePresence>
  );
}

function NoClinicSelected() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
      <div className="text-center px-4">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">بوابة المريض - Clinic Zone</h1>
        <p className="text-gray-600 dark:text-gray-400 mb-8">يرجى الدخول عبر رابط العيادة المخصص لك.</p>
        <a
          href="https://cliniczone.app"
          className="inline-flex items-center px-6 py-3 bg-primary-600 text-white rounded-xl font-medium hover:bg-primary-700 transition-colors"
        >
          الذهاب إلى الموقع الرئيسي
        </a>
      </div>
    </div>
  );
}

function App() {
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('darkMode');
      if (saved !== null) return JSON.parse(saved);
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('darkMode', JSON.stringify(darkMode));
  }, [darkMode]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e) => {
      const saved = localStorage.getItem('darkMode');
      if (saved === null) {
        setDarkMode(e.matches);
      }
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  return (
    <Router>
      <div className={`min-h-screen transition-colors duration-300 ${darkMode ? 'dark' : ''}`}>
        <Routes>
          <Route path="/clinic/:slug/*" element={<ClinicRoutes />} />
          <Route path="*" element={<NoClinicSelected />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
