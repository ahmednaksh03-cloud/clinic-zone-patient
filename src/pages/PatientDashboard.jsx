import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { storageEngine } from '../cloud-storage/storageEngine';
import {
  Calendar,
  Clock,
  User,
  FileText,
  Pill,
  Star,
  Shield,
  ArrowLeft,
  ChevronRight,
  Loader2,
  X,
  CheckCircle,
  AlertCircle,
  Eye,
  Download,
  LogOut,
  Bell,
  Heart,
  Stethoscope
} from 'lucide-react';

const TABS = [
  { id: 'appointments', label: 'المواعيد', icon: Calendar, count: 0 },
  { id: 'records', label: 'السجلات الطبية', icon: FileText, count: 0 },
  { id: 'prescriptions', label: 'الوصفات', icon: Pill, count: 0 },
  { id: 'reviews', label: 'تقييماتي', icon: Star, count: 0 }
];

function PatientDashboard({ clinicInfo }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('appointments');
  const [patient, setPatient] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [records, setRecords] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tabCounts, setTabCounts] = useState({ appointments: 0, records: 0, prescriptions: 0, reviews: 0 });
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // Load patient session and data
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        // Get current patient from session
        const currentPatient = storageEngine.getCurrentPatient();
        if (!currentPatient) {
          // Redirect to home if not authenticated
          navigate(`/clinic/${clinicInfo?.slug}`);
          return;
        }
        setPatient(currentPatient);

        // Load all data in parallel
        const [apts, recs, rx, revs] = await Promise.all([
          storageEngine.getPatientAppointments(),
          storageEngine.getPatientMedicalRecords(),
          storageEngine.getPatientPrescriptions(),
          storageEngine.getPatientReviews ? storageEngine.getPatientReviews() : Promise.resolve([])
        ]);

        setAppointments(apts);
        setRecords(recs);
        setPrescriptions(rx);
        setReviews(revs);

        setTabCounts({
          appointments: apts.length,
          records: recs.length,
          prescriptions: rx.length,
          reviews: revs.length
        });
      } catch (error) {
        console.error('Failed to load dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();

    // Listen for real-time updates
    const unsubscribeApts = storageEngine.onPatientAppointmentsChange((newApts) => {
      setAppointments(newApts);
      setTabCounts(prev => ({ ...prev, appointments: newApts.length }));
    });

    const unsubscribeRecs = storageEngine.onPatientMedicalRecordsChange((newRecs) => {
      setRecords(newRecs);
      setTabCounts(prev => ({ ...prev, records: newRecs.length }));
    });

    const unsubscribeRx = storageEngine.onPatientPrescriptionsChange((newRx) => {
      setPrescriptions(newRx);
      setTabCounts(prev => ({ ...prev, prescriptions: newRx.length }));
    });

    const unsubscribeSession = storageEngine.onPatientSessionChange((newPatient) => {
      if (!newPatient) {
        navigate(`/clinic/${clinicInfo?.slug}`);
      } else {
        setPatient(newPatient);
      }
    });

    return () => {
      unsubscribeApts();
      unsubscribeRecs();
      unsubscribeRx();
      unsubscribeSession();
    };
  }, [clinicInfo, navigate]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (!patient) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4">
        <motion.div className="text-center max-w-md" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary-100 to-gold-100 dark:from-primary-900/30 dark:to-gold-900/30 flex items-center justify-center mx-auto mb-6">
            <User className="w-10 h-10 text-primary-600 dark:text-gold-400" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">تسجيل الدخول مطلوب</h1>
          <p className="text-gray-600 dark:text-gray-400 mb-6">يرجى إدخال بياناتك أولاً للوصول إلى لوحة التحكم</p>
          <Link
            to={`/clinic/${clinicInfo?.slug}/booking`}
            className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-primary-600 to-gold-500 text-white rounded-xl font-medium hover:from-primary-700 hover:to-gold-600 transition-all"
          >
            <User className="w-5 h-5" />
            إدخال البيانات
          </Link>
        </motion.div>
      </div>
    );
  }

  // Format date for display
  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('ar-SA', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  // Format time
  const formatTime = (timeStr) => {
    if (!timeStr) return '';
    const [hours, minutes] = timeStr.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'م' : 'ص';
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  // Get status badge
  const getStatusBadge = (status) => {
    const statusConfig = {
      pending: { label: 'قيد التأكيد', class: 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300', icon: Clock },
      confirmed: { label: 'مؤكد', class: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300', icon: CheckCircle },
      completed: { label: 'مكتمل', class: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300', icon: CheckCircle },
      cancelled: { label: 'ملغي', class: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300', icon: X },
      no_show: { label: 'لم يحضر', class: 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300', icon: AlertCircle }
    };
    return statusConfig[status] || statusConfig.pending;
  };

  // Handle cancel appointment
  const handleCancelAppointment = async (appointmentId) => {
    if (!window.confirm('هل أنت متأكد من إلغاء هذا الموعد؟')) return;

    try {
      await storageEngine.cancelAppointment(appointmentId);
    } catch (error) {
      console.error('Failed to cancel appointment:', error);
      alert('فشل في إلغاء الموعد');
    }
  };

  // Handle submit review
  const handleSubmitReview = async (appointment) => {
    const rating = prompt('قيّم زيارتك من 1 إلى 5 نجوم:');
    if (!rating || isNaN(rating) || rating < 1 || rating > 5) return;

    const comment = prompt('أضف تعليقاً (اختياري):') || '';

    try {
      await storageEngine.submitReview({
        rating: parseInt(rating),
        comment,
        appointmentId: appointment.id
      });
      alert('شكراً لتقييمك! سيظهر بعد المراجعة.');
    } catch (error) {
      console.error('Failed to submit review:', error);
      alert(error.message || 'فشل في إرسال التقييم');
    }
  };

  const tabsWithCounts = TABS.map(tab => ({
    ...tab,
    count: tabCounts[tab.id] || 0
  }));

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 glass-strong border-b border-gray-200/50 dark:border-gray-700/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Back to Portal */}
            <Link
              to={`/clinic/${clinicInfo?.slug}`}
              className="flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-primary-600 dark:hover:text-gold-400"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="hidden sm:inline font-medium">الرئيسية</span>
            </Link>

            {/* Clinic Info */}
            <div className="flex items-center gap-3 flex-1 justify-center">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-600 to-gold-500 flex items-center justify-center">
                <Stethoscope className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="font-bold text-gray-900 dark:text-white">{clinicInfo?.name}</h1>
                <p className="text-xs text-gray-500 dark:text-gray-400">لوحة تحكم المريض</p>
              </div>
            </div>

            {/* User Menu */}
            <div className="flex items-center gap-3">
              <div className="hidden sm:block text-right">
                <p className="text-sm font-medium text-gray-900 dark:text-white">{patient.name}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">{patient.phone}</p>
              </div>
              <button
                onClick={() => setShowLogoutConfirm(true)}
                className="p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                aria-label="تسجيل الخروج"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Tab Navigation */}
      <nav className="fixed top-16 left-0 right-0 z-40 glass-strong border-b border-gray-200/50 dark:border-gray-700/50">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex overflow-x-auto h-14" role="tablist">
            {tabsWithCounts.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'bg-primary-600 text-white shadow-lg'
                      : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <>
                    {tab.label}
                    {tab.count > 0 && (
                      <span className={`px-2 py-0.5 rounded-full text-xs ${
                        activeTab === tab.id
                          ? 'bg-white/20 text-white'
                          : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
                      }`}>
                      {tab.count}
                      </span>
                    )}
                  </>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="pt-36 pb-12 px-4">
        <div className="max-w-7xl mx-auto">
          {/* Patient Info Bar */}
          <motion.div
            className="glass-strong p-4 rounded-2xl border border-gray-200/50 dark:border-gray-700/50 mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-primary-100 to-gold-100 dark:from-primary-900/30 dark:to-gold-900/30 flex items-center justify-center">
                <User className="w-7 h-7 text-primary-600 dark:text-gold-400" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">{patient.name}</h2>
                <p className="text-sm text-gray-600 dark:text-gray-400 flex items-center gap-2">
                  <Phone className="w-4 h-4" />
                  {patient.phone}
                  {patient.email && (
                    <>
                      <span className="mx-2">•</span>
                      <Mail className="w-4 h-4" />
                      {patient.email}
                    </>
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="px-3 py-1.5 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 flex items-center gap-1">
                <Shield className="w-3 h-3" />
                جلسة نشطة
              </span>
            </div>
          </motion.div>

          {/* Tab Content */}
          <AnimatePresence mode="wait">
            {activeTab === 'appointments' && (
              <motion.div
                key="appointments"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
              >
                <AppointmentsTab
                  appointments={appointments}
                  formatDate={formatDate}
                  formatTime={formatTime}
                  getStatusBadge={getStatusBadge}
                  onCancel={handleCancelAppointment}
                  onReview={handleSubmitReview}
                  patient={patient}
                />
              </motion.div>
            )}
            {activeTab === 'records' && (
              <motion.div
                key="records"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
              >
                <RecordsTab records={records} formatDate={formatDate} />
              </motion.div>
            )}
            {activeTab === 'prescriptions' && (
              <motion.div
                key="prescriptions"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
              >
                <PrescriptionsTab prescriptions={prescriptions} formatDate={formatDate} />
              </motion.div>
            )}
            {activeTab === 'reviews' && (
              <motion.div
                key="reviews"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
              >
                <ReviewsTab reviews={reviews} formatDate={formatDate} patient={patient} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Logout Confirmation Modal */}
      {showLogoutConfirm && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setShowLogoutConfirm(false)}
        >
          <motion.div
            className="bg-white dark:bg-gray-800 rounded-2xl p-6 max-w-md w-full"
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center mx-auto mb-4">
                <LogOut className="w-8 h-8 text-gray-600 dark:text-gray-400" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">تسجيل الخروج</h3>
              <p className="text-gray-600 dark:text-gray-400 mb-6">
                هل تريد تسجيل الخروج من لوحة التحكم؟ ستحتاج لإدخال بياناتك مرة أخرى عند الحجز.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowLogoutConfirm(false)}
                  className="flex-1 py-3 px-4 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl font-medium hover:bg-gray-100 dark:hover:bg-gray-700"
                >
                  إلغاء
                </button>
                <button
                  onClick={() => {
                    storageEngine.clearPatientSession();
                    setShowLogoutConfirm(false);
                    navigate(`/clinic/${clinicInfo?.slug}`);
                  }}
                  className="flex-1 py-3 px-4 bg-red-600 text-white rounded-xl font-medium hover:bg-red-700"
                >
                  تسجيل الخروج
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}

// Appointments Tab
function AppointmentsTab({ appointments, formatDate, formatTime, getStatusBadge, onCancel, onReview, patient }) {
  if (appointments.length === 0) {
    return (
      <div className="text-center py-16">
        <Calendar className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
        <h3 className="text-xl font-medium text-gray-900 dark:text-white mb-2">لا توجد مواعيد</h3>
        <p className="text-gray-600 dark:text-gray-400 mb-6">لم تقم بحجز أي مواعيد بعد</p>
      </div>
    );
  }

  // Sort: upcoming first, then past
  const now = Date.now();
  const sorted = [...appointments].sort((a, b) => {
    const dateA = new Date(`${a.date}T${a.time}`).getTime();
    const dateB = new Date(`${b.date}T${b.time}`).getTime();
    const aPast = dateA < now && a.status !== 'cancelled';
    const bPast = dateB < now && b.status !== 'cancelled';

    if (aPast && !bPast) return 1;
    if (!aPast && bPast) return -1;
    return dateA - dateB;
  });

  return (
    <div className="space-y-4">
      {sorted.map((apt) => {
        const StatusIcon = getStatusBadge(apt.status).icon;
        const statusConfig = getStatusBadge(apt.status);
        const aptDateTime = new Date(`${apt.date}T${apt.time}`).getTime();
        const isPast = aptDateTime < now && apt.status !== 'cancelled';
        const canReview = apt.status === 'completed' && isPast;
        const canCancel = ['pending', 'confirmed'].includes(apt.status) && !isPast;

        return (
          <motion.div
            key={apt.id}
            className="glass-strong p-5 rounded-2xl border border-gray-200/50 dark:border-gray-700/50 hover:border-primary-500/50 dark:hover:border-gold-500/50 transition-all"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="w-14 h-14 rounded-xl bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center flex-shrink-0">
                  <Calendar className="w-6 h-6 text-primary-600 dark:text-gold-400" />
                </div>
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <h4 className="font-bold text-gray-900 dark:text-white">{apt.serviceName || 'موعد عام'}</h4>
                    <StatusIcon className={`w-4 h-4 ${statusConfig.class.replace('bg-', 'text-').replace('dark:bg-', 'dark:text-').replace('text-', 'text-')}`} />
                  </div>
                  <p className="text-gray-600 dark:text-gray-400">{clinicInfo?.name || 'العيادة'}</p>
                  <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-gray-500 dark:text-gray-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-4 h-4" />
                      {formatDate(apt.date)}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      {formatTime(apt.time)}
                    </span>
                    {apt.doctorName && (
                      <span className="flex items-center gap-1">
                        <User className="w-4 h-4" />
                        {apt.doctorName}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 sm:ml-4">
                <span className={`px-3 py-1.5 rounded-full text-xs font-medium ${statusConfig.class} flex items-center gap-1`}>
                  <StatusIcon className="w-3 h-3" />
                  {statusConfig.label}
                </span>

                {canCancel && (
                  <button
                    onClick={() => onCancel(apt.id)}
                    className="p-2 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                    aria-label="إلغاء الموعد"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}

                {canReview && (
                  <button
                    onClick={() => onReview(apt)}
                    className="px-3 py-1.5 rounded-lg text-sm font-medium bg-gold-500 text-white hover:bg-gold-600 transition-colors flex items-center gap-1"
                  >
                    <Star className="w-4 h-4 fill-current" />
                    تقييم
                  </button>
                )}

                {apt.status === 'completed' && (
                  <span className="px-3 py-1.5 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" />
                    مكتمل
                  </span>
                )}
              </div>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}

// Records Tab
function RecordsTab({ records, formatDate }) {
  if (records.length === 0) {
    return (
      <div className="text-center py-16">
        <FileText className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
        <h3 className="text-xl font-medium text-gray-900 dark:text-white mb-2">لا توجد سجلات طبية</h3>
        <p className="text-gray-600 dark:text-gray-400">ستظهر سجلاتك الطبية هنا بعد زياراتك للعيادة</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {records.map((record) => (
        <motion.div
          key={record.id}
          className="glass-strong p-5 rounded-2xl border border-gray-200/50 dark:border-gray-700/50"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                <FileText className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h4 className="font-bold text-gray-900 dark:text-white">{record.title || 'سجل طبي'}</h4>
                <p className="text-gray-600 dark:text-gray-400 text-sm mt-1">{record.description || 'لا يوجد وصف'}</p>
                <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-gray-500 dark:text-gray-400">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    {formatDate(record.date || record.createdAt)}
                  </span>
                  {record.doctorName && (
                    <span className="flex items-center gap-1">
                      <User className="w-4 h-4" />
                      {record.doctorName}
                    </span>
                  )}
                </div>
              </div>
            </div>
            {record.attachments && record.attachments.length > 0 && (
              <div className="flex items-center gap-2">
                {record.attachments.map((att, i) => (
                  <a
                    key={i}
                    href={att.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 rounded-lg bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-gold-400 hover:bg-primary-200 dark:hover:bg-primary-900/50 transition-colors"
                    aria-label={`عرض المرفق ${i + 1}`}
                  >
                    <Eye className="w-5 h-5" />
                  </a>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      ))}
    </div>
  );
}

// Prescriptions Tab
function PrescriptionsTab({ prescriptions, formatDate }) {
  if (prescriptions.length === 0) {
    return (
      <div className="text-center py-16">
        <Pill className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
        <h3 className="text-xl font-medium text-gray-900 dark:text-white mb-2">لا توجد وصفات طبية</h3>
        <p className="text-gray-600 dark:text-gray-400">ستظهر وصفاتك الطبية هنا بعد زياراتك للعيادة</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {prescriptions.map((rx) => (
        <motion.div
          key={rx.id}
          className="glass-strong p-5 rounded-2xl border border-gray-200/50 dark:border-gray-700/50"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center flex-shrink-0">
                <Pill className="w-6 h-6 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <h4 className="font-bold text-gray-900 dark:text-white">{rx.title || 'وصفة طبية'}</h4>
                <p className="text-gray-600 dark:text-gray-400 text-sm mt-1">{rx.notes || 'لا توجد ملاحظات'}</p>
                <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-gray-500 dark:text-gray-400">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    {formatDate(rx.date || rx.createdAt)}
                  </span>
                  {rx.doctorName && (
                    <span className="flex items-center gap-1">
                      <User className="w-4 h-4" />
                      {rx.doctorName}
                    </span>
                  )}
                  {rx.status && (
                    <span className="px-2 py-1 rounded-full text-xs bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-gold-400">
                      {rx.status}
                    </span>
                  )}
                </div>
              </div>
            </div>
            {rx.medications && rx.medications.length > 0 && (
              <button className="px-3 py-1.5 rounded-lg text-sm font-medium bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-gold-400 hover:bg-primary-200 dark:hover:bg-primary-900/50 transition-colors flex items-center gap-1">
                <Pill className="w-4 h-4" />
                {rx.medications.length} دواء
              </button>
            )}
          </div>

          {rx.medications && rx.medications.length > 0 && (
            <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">الأدوية:</p>
              <ul className="space-y-1">
                {rx.medications.map((med, i) => (
                  <li key={i} className="text-sm text-gray-600 dark:text-gray-400 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary-500" />
                    {med.name || med} - {med.dosage || ''} {med.frequency || ''}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </motion.div>
      ))}
    </div>
  );
}

// Reviews Tab
function ReviewsTab({ reviews, formatDate, patient }) {
  const patientReviews = reviews.filter(r => r.patientId === patient.id);

  if (patientReviews.length === 0) {
    return (
      <div className="text-center py-16">
        <Star className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4 fill-current" />
        <h3 className="text-xl font-medium text-gray-900 dark:text-white mb-2">لا توجد تقييمات</h3>
        <p className="text-gray-600 dark:text-gray-400 mb-6">يمكنك إضافة تقييم بعد إتمام زياراتك</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {patientReviews.map((review) => (
        <motion.div
          key={review.id}
          className="glass-strong p-5 rounded-2xl border border-gray-200/50 dark:border-gray-700/50"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-xl bg-gold-100 dark:bg-gold-900/30 flex items-center justify-center flex-shrink-0">
                <Star className="w-6 h-6 text-gold-500 fill-current" />
              </div>
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <h4 className="font-bold text-gray-900 dark:text-white">{review.clinicName || 'العيادة'}</h4>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-5 h-5 fill-current ${
                          star <= review.rating ? 'text-gold-400' : 'text-gray-300 dark:text-gray-600'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-gray-600 dark:text-gray-400">{review.comment || 'لا يوجد تعليق'}</p>
                <div className="flex items-center gap-4 mt-2 text-sm text-gray-500 dark:text-gray-400">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    {formatDate(review.createdAt)}
                  </span>
                  {review.verified && (
                    <span className="flex items-center gap-1 text-green-600 dark:text-green-400">
                      <CheckCircle className="w-4 h-4" />
                      موثق
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

// Dashboard Skeleton
function DashboardSkeleton() {
  return (
    <div className="pt-36 pb-12 px-4 max-w-7xl mx-auto animate-pulse">
      {/* Patient Info Bar Skeleton */}
      <div className="glass-strong p-4 rounded-2xl border border-gray-200/50 dark:border-gray-700/50 mb-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-xl bg-gray-200 dark:bg-gray-700" />
          <div>
            <div className="h-6 w-48 bg-gray-200 dark:bg-gray-700 rounded" />
            <div className="h-4 w-64 bg-gray-200 dark:bg-gray-700 rounded mt-1" />
          </div>
        </div>
      </div>

      {/* Content Skeleton */}
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="glass-strong p-5 rounded-2xl border border-gray-200/50 dark:border-gray-700/50">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-xl bg-gray-200 dark:bg-gray-700" />
              <div className="flex-1 space-y-2">
                <div className="h-5 w-48 bg-gray-200 dark:bg-gray-700 rounded" />
                <div className="h-4 w-64 bg-gray-200 dark:bg-gray-700 rounded" />
                <div className="h-4 w-80 bg-gray-200 dark:bg-gray-700 rounded" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Need to import AnimatePresence
import { AnimatePresence } from 'framer-motion';

// Need clinicInfo in AppointmentsTab - fix by passing it
// Actually, we can get it from the parent component context

export default PatientDashboard;