import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Clock,
  User,
  Phone,
  Mail,
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  CheckCircle,
  AlertCircle,
  Loader2,
  Shield,
  Stethoscope,
  CalendarDays,
  FileText,
  Hash,
  Image,
} from 'lucide-react';
import { storageEngine } from '../cloud-storage/storageEngine';
import useClinicAttachmentPlan from '../hooks/useClinicAttachmentPlan';
import {
  canUploadFile,
  getAttachmentPolicy,
} from '../config/pricing';
import { applyPortalTheme } from '../utils/portalTheme';
import { formatWhatsAppUrl } from '../utils/whatsapp';
import QueueTicket from '../components/QueueTicket';
import InteractiveLightbox from '../components/InteractiveLightbox';

// Reliable async Canvas image compression for optional medical attachments (images <= 80 KB)
// PDFs try Firebase Storage first, then fall back to compact inline dataUrl (<= 650 KB)
const MAX_WIDTH = 800;
const MAX_HEIGHT = 800;
const MAX_DATA_URL_BYTES = 80 * 1024;
const MAX_PDF_INLINE_BYTES = 650 * 1024;

const readFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(String(e.target?.result || ''));
    reader.onerror = () => reject(new Error('تعذر قراءة الملف'));
    reader.readAsDataURL(file);
  });

const processMedicalFile = async (file) => {
  const isPdf = file?.type === 'application/pdf' || /\.pdf$/i.test(file?.name || '');
  if (isPdf) {
    // 1. Try Firebase Storage first so even large PDFs upload seamlessly
    const uploaded = await storageEngine.uploadMedicalAttachment(file).catch(() => null);
    if (uploaded?.url) {
      return {
        name: file.name || 'document.pdf',
        type: 'application/pdf',
        size: Number(file.size || 0),
        url: uploaded.url,
        dataUrl: '',
      };
    }
    // 2. Fallback to inline dataUrl if small enough for Firestore document splitting
    const dataUrl = await readFileAsDataUrl(file);
    if (dataUrl.length > MAX_PDF_INLINE_BYTES) {
      throw new Error(`ملف PDF "${file.name}" كبير جداً للحفظ المباشر (الحد الأقصى ~450KB عند عدم تفعيل Storage). يرجى ضغط الملف أو اختيار نسخة أصغر.`);
    }
    return {
      name: file.name || 'document.pdf',
      type: 'application/pdf',
      size: Number(file.size || dataUrl.length || 0),
      dataUrl,
      url: dataUrl,
    };
  }

  return await compressImageToDataUrl(file);
};

const compressImageToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    if (!file || !file.type?.startsWith('image/')) {
      reject(new Error('يرجى اختيار صورة صالحة (JPG / PNG / WebP)'));
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new window.Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > MAX_WIDTH || height > MAX_HEIGHT) {
          const ratio = Math.min(MAX_WIDTH / width, MAX_HEIGHT / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        let dimScale = 1;
        let best = '';
        for (let pass = 0; pass < 4; pass++) {
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(width * dimScale));
          canvas.height = Math.max(1, Math.round(height * dimScale));
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          for (const q of [0.8, 0.66, 0.52, 0.38]) {
            const out = canvas.toDataURL('image/jpeg', q);
            if (!best || out.length < best.length) best = out;
            if (out.length <= MAX_DATA_URL_BYTES) {
              resolve({ name: file.name, type: 'image/jpeg', size: out.length, dataUrl: out });
              return;
            }
          }
          dimScale *= 0.75;
        }
        resolve({ name: file.name, type: 'image/jpeg', size: best.length, dataUrl: best });
      };
      img.onerror = () => reject(new Error('تعذر قراءة الصورة'));
      img.src = e.target?.result;
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الملف'));
    reader.readAsDataURL(file);
  });

const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const DAY_LABELS = { saturday: 'السبت', sunday: 'الأحد', monday: 'الاثنين', tuesday: 'الثلاثاء', wednesday: 'الأربعاء', thursday: 'الخميس', friday: 'الجمعة' };

function fmtApiDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
function parseApiDate(s) { return new Date(`${s}T00:00:00`); }
function fmtDateAr(s) {
  if (!s) return '';
  return parseApiDate(s).toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}
function fmtTimeAr(timeStr) {
  if (!timeStr) return '';
  const [h, m] = String(timeStr).split(':').map(Number);
  if (Number.isNaN(h)) return timeStr;
  const suffix = h >= 12 ? 'م' : 'ص';
  const hour12 = h % 12 || 12;
  return `${hour12}:${String(m || 0).padStart(2, '0')} ${suffix}`;
}
function toLatinDigits(str) {
  return String(str || '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
}
function isValidEgyptPhone(phone) {
  return /^01[0125][0-9]{8}$/.test(toLatinDigits(phone).replace(/[^0-9]/g, ''));
}
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

export default function BookingPage({ clinicInfo }) {
  const navigate = useNavigate();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const preselectedServiceId = params.get('service') || '';

  const [config, setConfig] = useState(null);
  const [step, setStep] = useState(1);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successAppointment, setSuccessAppointment] = useState(null);

  const [patientData, setPatientData] = useState({
    name: '',
    phone: '',
    email: '',
    gender: '',
    age: '',
    reason: '',
    notes: '',
    attachments: [],
    attachmentFiles: [], // FileList for upload preview
  });
  const [selectedService, setSelectedService] = useState(preselectedServiceId);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState('');
  const [availableSlots, setAvailableSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [queueInfo, setQueueInfo] = useState({ count: 0, nextQueueNumber: 1 });
  const [selectedTime, setSelectedTime] = useState('');
  const [previewAttachment, setPreviewAttachment] = useState(null);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const attachmentsRef = useRef(null);
  const activePlan = useClinicAttachmentPlan();
  const attachmentPolicy = getAttachmentPolicy(activePlan);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const cfg = await storageEngine.getConfig();
        if (mounted) {
          setConfig(cfg || {});
          applyPortalTheme(cfg || {});
        }
      } catch (e) {
        console.error(e);
        if (mounted) setConfig({});
      } finally {
        if (mounted) setLoadingConfig(false);
      }
    };
    load();
    const unsub = storageEngine.onConfigChange((cfg) => {
      if (!mounted) return;
      setConfig(cfg || {});
      applyPortalTheme(cfg || {});
    });
    return () => { mounted = false; try { unsub?.(); } catch {} };
  }, []);

  useEffect(() => {
    const existing = storageEngine.getCurrentPatient();
    if (existing) {
      setPatientData((prev) => ({
        ...prev,
        name: existing.name || '',
        phone: existing.phone || '',
        email: existing.email || '',
        gender: existing.gender || '',
        age: existing.age || '',
      }));
    }
  }, []);

  const services = useMemo(() => (Array.isArray(config?.services) ? config.services : []).filter(s => s && s.enabled !== false), [config]);
  const selectedServiceObj = useMemo(() => services.find(s => s.id === selectedService) || null, [services, selectedService]);
  const workingHours = config?.workingHours || {};
  const bookingMode = (config?.bookingMode || config?.booking?.bookingMode) === 'queue' ? 'queue' : 'slots';
  const isQueueMode = bookingMode === 'queue';
  const selectedDayHours = selectedDate ? workingHours[DAY_NAMES[parseApiDate(selectedDate).getDay()]] || {} : {};
  const selectedHours = { open: selectedDayHours.open || selectedDayHours.from || '09:00', close: selectedDayHours.close || selectedDayHours.to || '17:00' };
  const slotDuration = Number(config?.booking?.slotDuration || config?.bookingSlotDuration || 30) || 30;
  const maxAdvanceDays = Number(config?.booking?.advanceBookingDays || config?.bookingMaxAdvanceDays || 30) || 30;
  const bookingEnabled = config?.booking?.enabled ?? config?.bookingEnabled ?? true;
  const selectedPriceInfo = selectedServiceObj ? storageEngine.getServicePriceDisplay(selectedServiceObj) : null;

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0,0,0,0);
    return d;
  }, []);
  const maxDate = useMemo(() => {
    const d = new Date(today);
    d.setDate(d.getDate() + maxAdvanceDays);
    return d;
  }, [today, maxAdvanceDays]);

  const isDateAllowed = (dateObj) => {
    if (!dateObj) return false;
    const d = new Date(dateObj); d.setHours(0,0,0,0);
    if (d < today || d > maxDate) return false;
    const dayName = DAY_NAMES[d.getDay()];
    const dayCfg = workingHours[dayName] || {};
    const closed = dayCfg.closed === true || dayCfg.enabled === false;
    return !closed;
  };

  useEffect(() => {
    // Auto-pick first available date
    if (selectedDate || !config) return;
    for (let i = 0; i <= maxAdvanceDays; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      if (isDateAllowed(d)) {
        setSelectedDate(fmtApiDate(d));
        setCurrentMonth(new Date(d.getFullYear(), d.getMonth(), 1));
        break;
      }
    }
  }, [config, selectedDate, maxAdvanceDays, today]); // eslint-disable-line

  // Clear selectedDate instantly if doctor closes that day in real time
  useEffect(() => {
    if (!selectedDate || !config) return;
    if (!isDateAllowed(parseApiDate(selectedDate))) {
      setSelectedDate('');
      setSelectedTime('');
    }
  }, [config?.workingHours, selectedDate]); // eslint-disable-line

  useEffect(() => {
    let mounted = true;
    const loadSlots = async () => {
      if (!selectedDate || !config) return;
      setLoadingSlots(true);
      setError('');
      try {
        if (isQueueMode) {
          const info = await storageEngine.getQueuePreview(selectedDate);
          if (!mounted) return;
          setQueueInfo(info || { count: 0, nextQueueNumber: 1 });
          setAvailableSlots([]);
          setSelectedTime('');
        } else {
          const slots = await storageEngine.getAvailableSlots(selectedDate);
          if (!mounted) return;
          setAvailableSlots(Array.isArray(slots) ? slots : []);
          // clear selected time if became unavailable
          setSelectedTime((prev) => {
            if (!prev) return prev;
            const found = (slots || []).find(s => s.time === prev);
            return found && found.available ? prev : '';
          });
        }
      } catch (e) {
        console.error(e);
        if (mounted) {
          setAvailableSlots([]);
          setError(e.message || 'تعذر تحميل المواعيد المتاحة لهذا اليوم');
        }
      } finally {
        if (mounted) setLoadingSlots(false);
      }
    };
    loadSlots();
    return () => { mounted = false; };
  }, [selectedDate, config, isQueueMode]);

  const daysInGrid = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay(); // 0 sunday
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();
    const cells = [];
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthDays - i);
      cells.push({ date: d, currentMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({ date: new Date(year, month, day), currentMonth: true });
    }
    while (cells.length < 42) {
      const last = cells[cells.length - 1].date;
      const d = new Date(last);
      d.setDate(d.getDate() + 1);
      cells.push({ date: d, currentMonth: false });
    }
    return cells;
  }, [currentMonth]);

  const canGoPrevMonth = useMemo(() => {
    const prev = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 0);
    return prev >= new Date(today.getFullYear(), today.getMonth(), 1);
  }, [currentMonth, today]);
  const canGoNextMonth = useMemo(() => {
    const next = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1);
    return next <= new Date(maxDate.getFullYear(), maxDate.getMonth(), 1);
  }, [currentMonth, maxDate]);

    const validatePatient = () => {
    const name = patientData.name.trim();
    const phone = toLatinDigits(patientData.phone).replace(/[^0-9]/g, '');
    const email = patientData.email.trim();
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length < 2) return 'يرجى إدخال الاسم بالكامل (الاسم الأول واسم العائلة على الأقل).';
    if (!isValidEgyptPhone(phone)) return 'يرجى إدخال رقم موبايل مصري صحيح (010 / 011 / 012 / 015).';
    if (email && !isValidEmail(email)) return 'يرجى إدخال بريد إلكتروني صحيح.';
    return '';
  };

  const handlePatientSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const msg = validatePatient();
    if (msg) { setError(msg); return; }
    setSubmitting(true);
    try {
      await storageEngine.capturePatientLead({
        ...patientData,
        name: patientData.name.trim(),
        phone: toLatinDigits(patientData.phone).replace(/[^0-9]/g, ''),
        email: patientData.email.trim().toLowerCase(),
        age: toLatinDigits(patientData.age).replace(/[^0-9]/g, ''),
        notes: patientData.notes || '',
      });
      setStep(2);
    } catch (err) {
      console.error(err);
      setError(err.message || 'تعذر حفظ بيانات المريض. حاول مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmBooking = async () => {
    setError('');
    if (!selectedDate) { setError('يرجى اختيار يوم الحجز.'); return; }
    if (!isDateAllowed(parseApiDate(selectedDate))) {
      setError('هذا اليوم مغلق (إجازة) حسب جدول العيادة. يرجى اختيار يوم عمل آخر.');
      return;
    }
    if (!isQueueMode && !selectedTime) { setError('يرجى اختيار وقت الحجز.'); return; }
    if (!bookingEnabled) { setError('الحجز الأونلاين مغلق حاليًا. يرجى التواصل مع العيادة.'); return; }

    setSubmitting(true);
    try {
      // Ensure patient session exists (skip redundant write if already captured with same phone)
      const normalizedPhone = toLatinDigits(patientData.phone).replace(/[^0-9]/g, '');
      const currentPatient = storageEngine.getCurrentPatient();
      if (!currentPatient || currentPatient.phone !== normalizedPhone) {
        await storageEngine.capturePatientLead({
          ...patientData,
          name: patientData.name.trim(),
          phone: normalizedPhone,
          email: patientData.email.trim().toLowerCase(),
          age: toLatinDigits(patientData.age).replace(/[^0-9]/g, ''),
        });
      }

      const appointment = await storageEngine.bookAppointment({
        date: selectedDate,
        time: isQueueMode ? '' : selectedTime,
        serviceId: selectedService || '',
        reason: patientData.reason || '',
        age: toLatinDigits(patientData.age).replace(/[^0-9]/g, ''),
        notes: [patientData.reason, patientData.notes].filter(Boolean).join(' | '),
        source: 'online_portal',
        attachments: patientData.attachments || [],
      });
      setSuccessAppointment(appointment);
      setStep(4);
    } catch (err) {
      console.error(err);
      setError(err.message || 'حدث خطأ أثناء تأكيد الحجز. حاول مرة أخرى.');
      // refresh slots in case of conflict
      if (selectedDate) {
        try {
          const slots = await storageEngine.getAvailableSlots(selectedDate);
          setAvailableSlots(Array.isArray(slots) ? slots : []);
        } catch {}
      }
    } finally {
      setSubmitting(false);
    }
  };

  const clinicName = config?.clinicName || clinicInfo?.name || 'العيادة';

  if (loadingConfig) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center px-4">
        <div className="text-center">
          <Loader2 className="w-10 h-10 animate-spin text-primary-600 mx-auto mb-3" />
          <p className="text-gray-600 dark:text-gray-300">جارٍ تحميل بيانات الحجز...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-white">
      <div className="max-w-5xl mx-auto px-4 py-6 md:py-10">
        <div className="flex items-center justify-between gap-3 mb-6">
          <div>
            <Link to={`/clinic/${clinicInfo?.slug}`} className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300 hover:text-primary-600 mb-2">
              <ArrowRight className="w-4 h-4" /> العودة لصفحة العيادة
            </Link>
            <h1 className="text-2xl md:text-3xl font-bold">حجز موعد</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">{clinicName}</p>
          </div>
          <Link to={`/clinic/${clinicInfo?.slug}/dashboard`} className="btn-secondary px-4 py-2 text-sm">ملفي الطبي</Link>
        </div>

        {/* Steps */}
        <div className="grid grid-cols-3 gap-2 mb-6">
          {[
            { n: 1, label: 'بيانات المريض' },
            { n: 2, label: 'الموعد والخدمة' },
            { n: 3, label: 'تأكيد الحجز' },
          ].map((s) => {
            const active = step === s.n || (step === 4 && s.n === 3);
            const done = step > s.n || (step === 4 && s.n === 3);
            return (
              <div key={s.n} className={`rounded-xl border px-2 sm:px-3 py-2.5 sm:py-3 text-xs sm:text-sm ${active ? 'border-primary-300 bg-primary-50 dark:bg-primary-900/10 dark:border-primary-800' : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900'}`}>
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className={`w-5 h-5 sm:w-6 sm:h-6 shrink-0 rounded-full flex items-center justify-center text-[11px] sm:text-xs font-bold ${done ? 'bg-primary-600 text-white' : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200'}`}>{done ? '✓' : s.n}</span>
                  <span className={`truncate ${active ? 'font-semibold text-primary-700 dark:text-primary-300' : 'text-gray-600 dark:text-gray-300'}`}>{s.label}</span>
                </div>
              </div>
            );
          })}
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 dark:bg-red-900/10 dark:border-red-900/40 p-4 text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
            <p className="text-sm leading-6">{error}</p>
          </div>
        )}

        {!bookingEnabled && step !== 4 && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-900/10 dark:border-amber-900/40 p-4 text-amber-800 dark:text-amber-300 text-sm">
            الحجز الأونلاين مغلق مؤقتًا من إعدادات العيادة. يمكنك التواصل مع العيادة مباشرة.
          </div>
        )}

        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div key="step1" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="card-surface p-5 md:p-6">
              <div className="flex items-center gap-2 mb-1">
                <User className="w-5 h-5 text-primary-600" />
                <h2 className="text-xl font-bold">بيانات المريض</h2>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-5">هذه البيانات مطلوبة لتأكيد الحجز وحفظها في ملفك لدى العيادة.</p>

              <form onSubmit={handlePatientSubmit} className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">الاسم الكامل <span className="text-red-500">*</span></label>
                    <input className="glass-input" value={patientData.name} onChange={(e) => setPatientData(p => ({ ...p, name: e.target.value }))} placeholder="مثال: أحمد محمد علي" required />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">رقم الموبايل (مصر) <span className="text-red-500">*</span></label>
                    <input className="glass-input" dir="ltr" inputMode="tel" value={patientData.phone} onChange={(e) => setPatientData(p => ({ ...p, phone: e.target.value }))} placeholder="01xxxxxxxxx" required />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">البريد الإلكتروني (اختياري)</label>
                    <input type="email" className="glass-input" dir="ltr" value={patientData.email} onChange={(e) => setPatientData(p => ({ ...p, email: e.target.value }))} placeholder="name@example.com" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium mb-2">النوع (اختياري)</label>
                      <select className="glass-input" value={patientData.gender} onChange={(e) => setPatientData(p => ({ ...p, gender: e.target.value }))}>
                        <option value="">اختر</option>
                        <option value="male">ذكر</option>
                        <option value="female">أنثى</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">السن (اختياري)</label>
                      <input type="number" min="1" max="120" className="glass-input" value={patientData.age} onChange={(e) => setPatientData(p => ({ ...p, age: e.target.value }))} placeholder="مثال: 28" />
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-800 p-3 text-xs text-gray-600 dark:text-gray-300 flex items-start gap-2">
                  <Shield className="w-4 h-4 mt-0.5 text-primary-600 flex-shrink-0" />
                  <p>بالمتابعة، سيتم حفظ بياناتك لدى {clinicName} لاستخدامها في التواصل وتأكيد الحجز وإدارة ملفك الطبي.</p>
                </div>

                <div className="flex justify-end">
                  <button type="submit" disabled={submitting} className="btn-primary px-6 py-3 disabled:opacity-50">
                    {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : 'متابعة لاختيار الموعد'}
                  </button>
                </div>
              </form>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div key="step2" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="grid lg:grid-cols-5 gap-4">
              <div className="lg:col-span-3 card-surface p-5 md:p-6">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="w-5 h-5 text-primary-600" />
                    <h2 className="text-xl font-bold">{isQueueMode ? 'اختر يوم الحجز (بالأسبقية)' : 'اختر اليوم والوقت'}</h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => canGoPrevMonth && setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1))} disabled={!canGoPrevMonth} className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 disabled:opacity-40"><ChevronRight className="w-4 h-4" /></button>
                    <span className="text-sm font-medium min-w-[120px] text-center">{currentMonth.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' })}</span>
                    <button type="button" onClick={() => canGoNextMonth && setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))} disabled={!canGoNextMonth} className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 disabled:opacity-40"><ChevronLeft className="w-4 h-4" /></button>
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-xs text-gray-500 mb-2">
                  {['أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'].map(d => <div key={d} className="py-2">{d}</div>)}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {daysInGrid.map((cell, idx) => {
                    const d = new Date(cell.date); d.setHours(0,0,0,0);
                    const api = fmtApiDate(d);
                    const allowed = isDateAllowed(d);
                    const isSelected = selectedDate === api;
                    const isToday = fmtApiDate(today) === api;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={!allowed}
                        onClick={() => { setSelectedDate(api); setSelectedTime(''); }}
                        className={`h-10 rounded-lg text-sm border transition-colors ${
                          isSelected ? 'bg-primary-600 text-white border-primary-600' :
                          allowed ? 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 hover:border-primary-300' :
                          'bg-gray-50 dark:bg-gray-900/40 border-transparent text-gray-300 dark:text-gray-700 cursor-not-allowed'
                        } ${!cell.currentMonth ? 'opacity-60' : ''} ${isToday && !isSelected ? 'ring-1 ring-primary-300' : ''}`}
                      >
                        {d.getDate()}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-6">
                  {isQueueMode ? (
                    <div className="rounded-2xl border p-5 space-y-2" style={{ backgroundColor: 'var(--portal-soft)', borderColor: 'var(--portal-primary)' }}>
                      <div className="flex items-center gap-2 font-extrabold text-base" style={{ color: 'var(--portal-primary)' }}>
                        <Clock className="w-5 h-5" />
                        نظام الحجز بالأسبقية
                      </div>
                      {!selectedDate ? (
                        <p className="text-sm text-gray-600 dark:text-gray-300">اختر يوماً مفتوحاً من التقويم أعلاه لمعرفة رقم دورك المتوقع.</p>
                      ) : loadingSlots ? (
                        <p className="text-sm flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> جارٍ حساب ترتيب الحجز...</p>
                      ) : (
                        <div className="space-y-1">
                          <p className="text-base sm:text-lg font-black" style={{ color: 'var(--portal-text)' }}>
                            حجزك بالأسبقية — رقم الدور المتوقع: <span className="inline-block px-2.5 py-0.5 rounded-lg text-white font-mono" style={{ backgroundColor: 'var(--portal-primary)' }}>#{queueInfo.nextQueueNumber}</span>
                          </p>
                          <p className="text-xs text-gray-600 dark:text-gray-300">
                            الدخول بأسبقية الحضور يوم {fmtDateAr(selectedDate)} • الحجوزات الحالية لهذا اليوم: {queueInfo.count}
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <h3 className="font-semibold flex items-center gap-2"><Clock className="w-4 h-4 text-primary-600" /> المواعيد المتاحة</h3>
                        <span className="text-xs text-gray-500 dark:text-gray-400">مدة الكشف: {slotDuration} دقيقة</span>
                      </div>

                      {!selectedDate ? (
                        <div className="text-sm text-gray-500 dark:text-gray-400 p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50">اختر يومًا أولاً لعرض المواعيد المتاحة.</div>
                      ) : loadingSlots ? (
                        <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 text-sm text-gray-500 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> جارٍ تحميل المواعيد...</div>
                      ) : availableSlots.length === 0 ? (
                        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-900/30 text-sm text-amber-800 dark:text-amber-300">لا توجد مواعيد متاحة في هذا اليوم. جرّب يومًا آخر.</div>
                      ) : (
                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                          {availableSlots.map((slot) => {
                            const selected = selectedTime === slot.time;
                            return (
                              <button
                                key={slot.time}
                                type="button"
                                disabled={!slot.available}
                                onClick={() => setSelectedTime(slot.time)}
                                className={`px-2 py-2.5 rounded-lg text-sm border transition-colors ${
                                  selected ? 'bg-primary-600 text-white border-primary-600' :
                                  slot.available ? 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 hover:border-primary-300' :
                                  'bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-400 cursor-not-allowed line-through'
                                }`}
                                title={slot.available ? 'متاح' : 'محجوز'}
                              >
                                {fmtTimeAr(slot.time)}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="lg:col-span-2 space-y-4">
                <div className="card-surface p-5">
                  <h3 className="font-semibold mb-3 flex items-center gap-2"><Stethoscope className="w-4 h-4 text-primary-600" /> الخدمة (اختياري)</h3>
                  <select className="glass-input" value={selectedService} onChange={(e) => setSelectedService(e.target.value)}>
                    <option value="">حجز عام / كشف</option>
                    {services.map((s) => {
                      const priceInfo = storageEngine.getServicePriceDisplay(s);
                      return (
                        <option key={s.id} value={s.id}>{s.name || s.title || 'خدمة'}{priceInfo.label ? ` - ${priceInfo.label}` : ''}</option>
                      );
                    })}
                  </select>
                  {selectedServiceObj && (
                    <div className="mt-3 text-sm text-gray-600 dark:text-gray-300 space-y-1">
                      {selectedServiceObj.description && <p>{selectedServiceObj.description}</p>}
                      <div className="flex flex-wrap gap-2 text-xs">
                        {selectedServiceObj.duration && <span className="px-2 py-1 rounded bg-gray-100 dark:bg-gray-800">المدة: {selectedServiceObj.duration} دقيقة</span>}
                        {selectedPriceInfo?.label && (
                          <span className="px-2 py-1 rounded bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300">
                            {`السعر: ${selectedPriceInfo.label}`}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="card-surface p-5">
                  <h3 className="font-semibold mb-3 flex items-center gap-2"><FileText className="w-4 h-4 text-primary-600" /> ملاحظة للطبيب (اختياري)</h3>
                  <textarea className="glass-input min-h-[100px]" value={patientData.notes} onChange={(e) => setPatientData(p => ({ ...p, notes: e.target.value }))} placeholder="اكتب أي ملاحظة أو شكوى مختصرة..." />
                </div>
                {/* Medical attachments upload section (Images + PDF, up to 8 files) */}
                <div className="card-surface p-5 bg-primary-50/50 dark:bg-primary-900/10 border-primary-100 dark:border-primary-900/30">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3 className="font-semibold">الملفات الطبية المرفقة</h3>
                    <span className="text-xs font-bold text-primary-600">{patientData.attachments.length} / {attachmentPolicy.maxFiles}</span>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">
                    {attachmentPolicy.allowImages && attachmentPolicy.allowPdf
                      ? `رفع ملفات طبية (صور أو PDF — حتى ${attachmentPolicy.maxFiles} ملفات)`
                      : attachmentPolicy.allowImages
                        ? `رفع صور طبية فقط (حتى ${attachmentPolicy.maxFiles} صور)`
                        : attachmentPolicy.allowPdf
                          ? `رفع تقارير PDF (حتى ${attachmentPolicy.maxFiles} ملفات)`
                          : 'لا توجد ملفات متاحة للإرفاق حالياً'}
                  </p>
                  <div className="flex flex-col gap-2">
                    <input
                      id="booking-attachments-input"
                      type="file"
                      accept={attachmentPolicy.allowImages && attachmentPolicy.allowPdf ? 'image/*,application/pdf,.pdf' : attachmentPolicy.allowImages ? 'image/*' : 'application/pdf,.pdf'}
                      multiple
                      className="hidden"
                      ref={attachmentsRef}
                      onChange={async (e) => {
                        const selectedFiles = Array.from(e.target.files || []);
                        e.target.value = '';
                        if (selectedFiles.length === 0) return;
                        const remaining = attachmentPolicy.maxFiles - (patientData.attachments?.length || 0);
                        if (remaining <= 0) {
                          setError("يرجى اختيار عدد الملفات المعروض في صندوق المرفقات.");
                          return;
                        }
                        setUploadingFiles(true);
                        try {
                          const toProcess = selectedFiles.slice(0, remaining);
                          const processed = [];
                          const keptFiles = [];
                          for (const f of toProcess) {
                            const check = canUploadFile(f, activePlan);
                            if (!check.ok) {
                              throw new Error("يرجى اختيار ملفات ضمن الأنواع والأعداد المعروضة.");
                            }
                            const item = await processMedicalFile(f);
                            processed.push(item);
                            keptFiles.push(f);
                          }
                          setPatientData((p) => ({
                            ...p,
                            attachments: [...(p.attachments || []), ...processed],
                            attachmentFiles: [...(p.attachmentFiles || []), ...keptFiles],
                          }));
                          setError('');
                          if (selectedFiles.length > remaining) {
                            setError("يرجى اختيار عدد الملفات المعروض في صندوق المرفقات.");
                          }
                        } catch (fileErr) {
                          setError(fileErr?.message || 'تعذر معالجة الملف المرفق');
                        } finally {
                          setUploadingFiles(false);
                        }
                      }}
                    />
                    <label htmlFor="booking-attachments-input" className="btn-secondary px-4 py-2.5 rounded-xl text-sm inline-flex items-center justify-center gap-2 cursor-pointer">
                      {uploadingFiles ? <Loader2 className="w-4 h-4 animate-spin" /> : <Image className="w-4 h-4" />}
                      {uploadingFiles ? 'جارٍ معالجة الملفات...' : (attachmentPolicy.allowPdf ? `رفع صور أو PDF (حتى ${attachmentPolicy.maxFiles} ملفات)` : `رفع صور فقط (حتى ${attachmentPolicy.maxFiles} صور)`)}
                    </label>
                    {patientData.attachments.length > 0 && (
                      <div className="grid grid-cols-1 gap-2 mt-1">
                        {patientData.attachments.map((att, i) => {
                          const isPdf = String(att?.type || '').toLowerCase().includes('pdf') || /\.pdf$/i.test(String(att?.name || ''));
                          const previewUrl = att?.dataUrl || att?.url || '';
                          return (
                            <div
                              key={i}
                              onClick={() => setPreviewAttachment(att)}
                              className="flex items-center gap-2.5 p-2 rounded-xl text-xs border border-gray-300 dark:border-gray-700 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 cursor-pointer hover:border-primary-500 transition-colors"
                            >
                              {isPdf ? (
                                <div className="w-10 h-10 rounded-lg bg-red-500/15 border border-red-500/30 flex flex-col items-center justify-center text-red-500 shrink-0">
                                  <FileText className="w-4 h-4" />
                                  <span className="text-[8px] font-black">PDF</span>
                                </div>
                              ) : previewUrl ? (
                                <img src={previewUrl} alt={att.name || 'مرفق'} className="w-10 h-10 rounded-lg object-cover border border-gray-300 dark:border-gray-700 shrink-0" />
                              ) : null}
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-medium flex items-center gap-1.5">
                                  {isPdf && <span className="px-1.5 py-0.5 rounded bg-red-500/15 text-red-500 text-[9px] font-black shrink-0">PDF</span>}
                                  <span className="truncate">{att.name || (isPdf ? 'ملف PDF طبي' : 'صورة طبية')}</span>
                                </p>
                                <p className="text-[10px] text-gray-500">
                                  {att.size > 0 ? `${Math.max(1, Math.round(att.size / 1024))} KB` : 'جاهز للرفع'} • اضغط للمعاينة
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  const newAttachments = patientData.attachments.filter((_, idx) => idx !== i);
                                  const newAttachmentFiles = patientData.attachmentFiles.filter((_, idx2) => idx2 !== i);
                                  setPatientData(p => ({
                                    ...p,
                                    attachments: newAttachments,
                                    attachmentFiles: newAttachmentFiles
                                  }));
                                }}
                                className="text-red-500 hover:text-red-600 text-xs font-semibold px-2 py-1 rounded shrink-0"
                              >
                                حذف
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {patientData.attachments.length > 0 && (
                      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                        تم تجهيز {patientData.attachments.length} / {attachmentPolicy.maxFiles} ملفات مرفقة للطبيب ✓
                      </p>
                    )}
                  </div>
                </div>

                <div className="card-surface p-5 bg-primary-50/50 dark:bg-primary-900/10 border-primary-100 dark:border-primary-900/30">
                  <h3 className="font-semibold mb-3">ملخص الحجز</h3>
                  <div className="space-y-2 text-sm">
                    <p><span className="text-gray-500">الاسم:</span> <span className="font-medium">{patientData.name || '-'}</span></p>
                    <p><span className="text-gray-500">الهاتف:</span> <span className="font-medium" dir="ltr">{patientData.phone || '-'}</span></p>
                    <p><span className="text-gray-500">اليوم:</span> <span className="font-medium">{selectedDate ? fmtDateAr(selectedDate) : 'لم يتم الاختيار'}</span></p>
                    {isQueueMode ? (
                      <p><span className="text-gray-500">الدور:</span> <span className="font-bold text-primary-600">{selectedDate ? `بالأسبقية — الدور المتوقع #${queueInfo.nextQueueNumber}` : 'لم يتم الاختيار'}</span></p>
                    ) : (
                      <p><span className="text-gray-500">الوقت:</span> <span className="font-medium">{selectedTime ? fmtTimeAr(selectedTime) : 'لم يتم الاختيار'}</span></p>
                    )}
                    <p><span className="text-gray-500">الخدمة:</span> <span className="font-medium">{selectedServiceObj ? (selectedServiceObj.name || selectedServiceObj.title) : 'حجز عام / كشف'}</span></p>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button type="button" onClick={() => setStep(1)} className="btn-secondary px-4 py-3">رجوع</button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!selectedDate) { setError('يرجى اختيار اليوم أولاً.'); return; }
                      if (!isQueueMode && !selectedTime) { setError('يرجى اختيار اليوم والوقت أولاً.'); return; }
                      setError('');
                      setStep(3);
                    }}
                    className="btn-primary flex-1 py-3 justify-center"
                  >
                    متابعة للتأكيد
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div key="step3" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="card-surface p-5 md:p-6 max-w-3xl mx-auto">
              <div className="flex items-center gap-2 mb-1">
                <CheckCircle className="w-5 h-5 text-primary-600" />
                <h2 className="text-xl font-bold">تأكيد الحجز</h2>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-5">راجع بيانات الحجز قبل التأكيد. سيتم إرسال الطلب للعيادة بحالة "قيد الانتظار".</p>

              <div className="grid md:grid-cols-2 gap-4 mb-5">
                <div className="rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-800 p-4 space-y-2 text-sm">
                  <h3 className="font-semibold mb-2">بيانات المريض</h3>
                  <p><span className="text-gray-500">الاسم:</span> {patientData.name}</p>
                  <p><span className="text-gray-500">الهاتف:</span> <span dir="ltr">{patientData.phone}</span></p>
                  <p><span className="text-gray-500">البريد:</span> <span dir="ltr">{patientData.email}</span></p>
                  {(patientData.gender || patientData.age) && <p><span className="text-gray-500">بيانات إضافية:</span> {patientData.gender === 'male' ? 'ذكر' : patientData.gender === 'female' ? 'أنثى' : ''}{patientData.gender && patientData.age ? ' - ' : ''}{patientData.age ? `${patientData.age} سنة` : ''}</p>}
                </div>
                <div className="rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-800 p-4 space-y-2 text-sm">
                  <h3 className="font-semibold mb-2">تفاصيل الموعد</h3>
                  <p><span className="text-gray-500">العيادة:</span> {clinicName}</p>
                  <p><span className="text-gray-500">التاريخ:</span> {fmtDateAr(selectedDate)}</p>
                  {isQueueMode ? (
                    <p><span className="text-gray-500">الترتيب:</span> <span className="font-bold text-primary-600">حجزك بالأسبقية — رقم الدور المتوقع: #{queueInfo.nextQueueNumber}</span></p>
                  ) : (
                    <p><span className="text-gray-500">الوقت:</span> {fmtTimeAr(selectedTime)}</p>
                  )}
                  <p><span className="text-gray-500">الخدمة:</span> {selectedServiceObj ? (selectedServiceObj.name || selectedServiceObj.title) : 'حجز عام / كشف'}</p>
                  {selectedPriceInfo?.label && <p><span className="text-gray-500">السعر:</span> {selectedPriceInfo.label}</p>}
                </div>
              </div>

              {patientData.notes && (
                <div className="rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-800 p-4 mb-5 text-sm">
                  <p className="text-gray-500 mb-1">ملاحظة للمريض/الطبيب:</p>
                  <p className="whitespace-pre-line">{patientData.notes}</p>
                </div>
              )}

              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setStep(2)} className="btn-secondary px-5 py-3" disabled={submitting}>تعديل الموعد</button>
                <button type="button" onClick={handleConfirmBooking} className="btn-primary px-6 py-3 disabled:opacity-50" disabled={submitting || !bookingEnabled}>
                  {submitting ? <><Loader2 className="w-5 h-5 animate-spin ml-2" /> جارٍ تأكيد الحجز...</> : 'تأكيد الحجز الآن'}
                </button>
              </div>
            </motion.div>
          )}

          {step === 4 && successAppointment && (
            <motion.div key="step4" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="card-surface p-6 md:p-8 max-w-2xl mx-auto text-center">
              <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/20 text-green-600 flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold mb-2">تم استلام طلب الحجز بنجاح</h2>
              <p className="text-gray-600 dark:text-gray-400 mb-6">تم حفظ الموعد في نظام العيادة بحالة "قيد الانتظار" وسيتم التواصل معك للتأكيد.</p>

              {successAppointment.bookingMode === 'queue' && successAppointment.queueNumber && (
                <QueueTicket appointment={successAppointment} clinicName={successAppointment.clinicName || clinicName}
                  doctorName={successAppointment.doctorName || config?.doctorName || clinicInfo?.ownerName}
                  dateLabel={fmtDateAr(successAppointment.date)} hours={successAppointment.workingHours || selectedHours} />
              )}
              <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/40 p-5 text-right mb-6 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-gray-500 flex items-center gap-2 shrink-0"><Hash className="w-4 h-4" /> رقم مرجعي</span>
                  <span className="font-mono text-xs sm:text-sm font-bold text-primary-700 dark:text-primary-300 break-all text-left" dir="ltr">{successAppointment.id}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-gray-500">التاريخ</span>
                  <span className="font-medium">{fmtDateAr(successAppointment.date)}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-gray-500">{successAppointment.bookingMode === 'queue' || successAppointment.queueNumber ? 'رقم الدور (بالأسبقية)' : 'الوقت'}</span>
                  <span className="font-bold">
                    {successAppointment.bookingMode === 'queue' || successAppointment.queueNumber
                      ? `#${successAppointment.queueNumber} — الدخول بأسبقية الحضور`
                      : fmtTimeAr(successAppointment.time)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-gray-500">الخدمة</span>
                  <span className="font-medium">{successAppointment.serviceName || 'حجز عام / كشف'}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-gray-500">الحالة</span>
                  <span className="px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 text-xs font-semibold">قيد الانتظار</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 justify-center flex-wrap">
                {(() => {
                  const rawWa = String(config?.contact?.whatsapp || config?.contact?.phone || clinicInfo?.phone || '');
                  if (!rawWa.trim()) return null;
                  const timeOrQueue = successAppointment.bookingMode === 'queue' || successAppointment.queueNumber
                    ? `رقم الدور (بالأسبقية): #${successAppointment.queueNumber}`
                    : `الوقت: ${fmtTimeAr(successAppointment.time)}`;
                  const waText = `مرحباً، تم إرسال طلب حجز أونلاين:\nالاسم: ${successAppointment.patientName}\nالهاتف: ${successAppointment.patientPhone}\nالتاريخ: ${successAppointment.date}\n${timeOrQueue}\nرقم مرجعي: ${successAppointment.id}`;
                  const waHref = formatWhatsAppUrl(rawWa, waText);
                  if (!waHref) return null;
                  return (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noreferrer"
                      className="px-6 py-3 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-500 text-white inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <Phone className="w-4 h-4" /> إرسال تأكيد للعيادة عبر واتساب
                    </a>
                  );
                })()}
                <Link to={`/clinic/${clinicInfo?.slug}/dashboard`} className="btn-primary px-6 py-3 justify-center">متابعة مواعيدي</Link>
                <Link to={`/clinic/${clinicInfo?.slug}`} className="btn-secondary px-6 py-3 justify-center">العودة للصفحة الرئيسية</Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <InteractiveLightbox
        item={previewAttachment}
        onClose={() => setPreviewAttachment(null)}
      />
    </div>
  );
}
