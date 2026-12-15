import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import PatientPortal from './pages/PatientPortal';
import BookingPage from './pages/BookingPage';
import PatientDashboard from './pages/PatientDashboard';
import ClinicNotFound from './components/ClinicNotFound';
import LoadingScreen from './components/LoadingScreen';
import { storageEngine } from './cloud-storage/storageEngine';
import './index.css';

function AppRoutes() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [clinicValidated, setClinicValidated] = useState(false);
  const [validating, setValidating] = useState(true);
  const [clinicInfo, setClinicInfo] = useState(null);

  useEffect(() => {
    const validateClinic = async () => {
      if (!slug) {
        setValidating(false);
        return;
      }

      try {
        // Initialize storage engine for this clinic
        await storageEngine.initialize(slug);

        // Get public clinic info
        const info = await storageEngine.getClinicPublicInfo(slug);

        if (info) {
          setClinicInfo(info);
          setClinicValidated(true);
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
  }, [slug]);

  if (validating) {
    return <LoadingScreen message="جاري تحميل العيادة..." />;
  }

  if (!slug) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-center px-4">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
            بوابة المرضى - Clinic Zone
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mb-8">
            يرجى اختيار عيادة من لوحة التحكم الرئيسية
          </p>
          <a
            href="/"
            className="inline-flex items-center px-6 py-3 bg-primary-600 text-white rounded-xl font-medium hover:bg-primary-700 transition-colors"
          >
            العودة للرئيسية
          </a>
        </div>
      </div>
    );
  }

  if (!clinicValidated) {
    return <ClinicNotFound slug={slug} />;
  }

  return (
    <AnimatePresence mode="wait">
      <Routes>
        <Route
          path="/clinic/:slug"
          element={
            <PatientPortal clinicInfo={clinicInfo} />
          }
        />
        <Route
          path="/clinic/:slug/booking"
          element={
            <BookingPage clinicInfo={clinicInfo} />
          }
        />
        <Route
          path="/clinic/:slug/dashboard"
          element={
            <PatientDashboard clinicInfo={clinicInfo} />
          }
        />
        <Route path="*" element={<Navigate to={`/clinic/${slug}`} replace />} />
      </Routes>
    </AnimatePresence>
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

  // Listen for system theme changes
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
        <AppRoutes />
      </div>
    </Router>
  );
}

export default App;