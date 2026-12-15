import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import PatientPortal from './pages/PatientPortal';
import BookingPage from './pages/BookingPage';
import PatientDashboard from './pages/PatientDashboard';
import ClinicNotFound from './components/ClinicNotFound';
import LoadingScreen from './components/LoadingScreen';
import { storageEngine } from './cloud-storage/storageEngine';
import { applyPortalTheme } from './utils/portalTheme';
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
          if (info.name) {
            document.title = `${info.name} | احجز موعدك`;
          }
          const cfg = storageEngine.getConfig();
          applyPortalTheme(cfg || {});

          // إعدادات الطبيب هي المصدر الافتراضي للثيم/الألوان/الخط
          unsubConfig = storageEngine.onConfigChange((nextCfg) => {
            applyPortalTheme(nextCfg || {});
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
  return (
    <Router>
      <div className="min-h-screen transition-colors duration-300">
        <Routes>
          <Route path="/clinic/:slug/*" element={<ClinicRoutes />} />
          <Route path="*" element={<NoClinicSelected />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
