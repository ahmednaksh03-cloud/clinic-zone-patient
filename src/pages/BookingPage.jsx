import { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { storageEngine } from '../cloud-storage/storageEngine';
import {
  Calendar,
  Clock,
  User,
  Phone,
  Mail,
  ArrowLeft,
  ChevronRight,
  ChevronLeft,
  CheckCircle,
  AlertCircle,
  Loader2,
  X,
  CalendarDays,
  UserPlus,
  Shield,
  Star
} from 'lucide-react';

function BookingPage({ clinicInfo }) {
  const navigate = useNavigate();
  const [step, setStep] = useState(1); // 1: patient info, 2: date/time, 3: confirm
  const [patientData, setPatientData] = useState({
    name: '',
    phone: '',
    email: '',
    gender: '',
    dateOfBirth: '',
    area: '',
    notes: ''
  });
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [selectedService, setSelectedService] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [availableSlots, setAvailableSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [appointment, setAppointment] = useState(null);
  const [config, setConfig] = useState(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const calendarRef = useRef(null);

  // Load config on mount
  useEffect(() => {
    const loadConfig = async () => {
      try {
        const portalConfig = await storageEngine.getConfig();
        setConfig(portalConfig);
      } catch (error) {
        console.error('Failed to load config:', error);
      }
    };
    loadConfig();

    const unsubscribe = storageEngine.onConfigChange((newConfig) => {
      setConfig(newConfig);
    });

    return () => unsubscribe();
  }, [clinicInfo]);

  const effectiveConfig = config || clinicInfo?.config || storageEngine.getDefaultConfig();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const maxDate = new Date(today);
  maxDate.setDate(maxDate.getDate() + (effectiveConfig.booking?.advanceBookingDays || 30));

  // Format date for display
  const formatDateForDisplay = (date) => {
    return new Date(date).toLocaleDateString('ar-SA', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  // Format date for API (YYYY-MM-DD)
  const formatDateForAPI = (date) => {
    return date.toISOString().split('T')[0];
  };

  // Get days in month
  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1).getDay(); // 0 = Sunday
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const days = [];

    // Previous month days
    for (let i = firstDay - 1; i >= 0; i--) {
      const day = daysInPrevMonth - i;
      const d = new Date(year, month - 1, day);
      days.push({ date: d, currentMonth: false, today: false, past: d < today, future: d > maxDate });
    }

    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      const isToday = d.toDateString() === today.toDateString();
      const isSelected = selectedDate === formatDateForAPI(d);
      days.push({
        date: d,
        currentMonth: true,
        today: isToday,
        selected: isSelected,
        past: d < today && !isToday,
        future: d > maxDate
      });
    }

    // Next month days to fill grid
    const remaining = 42 - days.length;
    for (let day = 1; day <= remaining; day++) {
      const d = new Date(year, month + 1, day);
      days.push({ date: d, currentMonth: false, today: false, past: false, future: d > maxDate });
    }

    return days;
  };

  // Load available slots when date changes
  useEffect(() => {
    if (selectedDate) {
      const loadSlots = async () => {
        setLoadingSlots(true);
        setError('');
        try {
          const slots = await storageEngine.getAvailableSlots(selectedDate);
          setAvailableSlots(slots);
        } catch (err) {
          setError('فشل في تحميل المواعيد المتاحة');
          console.error(err);
        } finally {
          setLoadingSlots(false);
        }
      };
      loadSlots();
    }
  }, [selectedDate]);

  // Handle patient info form submit
  const handlePatientInfoSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Validate required fields
    if (!patientData.name.trim() || !patientData.phone.trim()) {
      setError('الاسم ورقم الهاتف مطلوبان');
      return;
    }

    // Validate phone
    const normalizedPhone = patientData.phone.replace(/[^0-9]/g, '');
    if (normalizedPhone.length < 10) {
      setError('رقم الهاتف غير صحيح');
      return;
    }

    try {
      // Capture patient lead
      await storageEngine.capturePatientLead(patientData);
      setStep(2);

      // Set default date to tomorrow if not selected
      if (!selectedDate) {
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);
        setSelectedDate(formatDateForAPI(tomorrow));
      }
    } catch (err) {
      setError(err.message || 'فشل في حفظ البيانات، يرجى المحاولة مرة أخرى');
      console.error(err);
    }
  };

  // Handle date selection
  const handleDateSelect = (day) => {
    if (day.past || day.future) return;
    setSelectedDate(formatDateForAPI(day.date));
    setSelectedTime(''); // Reset time when date changes
  };

  // Handle time slot selection
  const handleTimeSelect = (time) => {
    setSelectedTime(time);
  };

  // Handle booking submission
  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    if (!selectedTime) {
      setError('يرجى اختيار وقت للموعد');
      setSubmitting(false);
      return;
    }

    try {
      const newAppointment = await storageEngine.bookAppointment({
        date: selectedDate,
        time: selectedTime,
        serviceId: selectedService,
        doctorId: selectedDoctor,
        notes: patientData.notes
      });

      setAppointment(newAppointment);
      setStep(3);
      setSuccess(true);
    } catch (err) {
      setError(err.message || 'فشل في حجز الموعد، يرجى المحاولة مرة أخرى');
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  // Reset booking
  const handleReset = () => {
    setStep(1);
    setSelectedDate('');
    setSelectedTime('');
    setSelectedService('');
    setSelectedDoctor('');
    setAvailableSlots([]);
    setError('');
    setSuccess(false);
    setAppointment(null);
  };

  // Get month name in Arabic
  const getMonthName = (date) => {
    return date.toLocaleDateString('ar-SA', { month: 'long', year: 'numeric' });
  };

  // Navigation
  const goToPrevMonth = () => {
    setCurrentMonth(prev => {
      const next = new Date(prev);
      next.setMonth(next.getMonth() - 1);
      return next;
    });
  };

  const goToNextMonth = () => {
    const next = new Date(currentMonth);
    next.setMonth(next.getMonth() + 1);
    if (next <= maxDate) {
      setCurrentMonth(next);
    }
  };

  const days = getDaysInMonth(currentMonth);
  const weekDays = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Progress Indicator */}
      <div className="fixed top-0 left-0 right-0 z-40 bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm border-b border-gray-200/50 dark:border-gray-700/50">
        <div className="max-w-3xl mx-auto px-4">
          <div className="flex items-center justify-between h-12">
            <Link
              to={`/clinic/${clinicInfo?.slug}`}
              className="text-gray-600 dark:text-gray-400 hover:text-primary-600 dark:hover:text-gold-400"
              aria-label="رجوع"
            >
              <ArrowLeft className="w-6 h-6" />
            </Link>
            <div className="flex items-center gap-2">
              {[1, 2, 3].map((s) => (
                <motion.div
                  key={s}
                  className="flex items-center gap-1"
                >
                  <motion.div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all ${
                      step >= s ? 'bg-primary-600 text-white' : 'bg-gray-200 dark:bg-gray-700 text-gray-500'
                    }`}
                  >
                    {step > s ? <CheckCircle className="w-5 h-5" /> : s}
                  </motion.div>
                  {s < 3 && (
                    <motion.div
                      className={`h-1 w-12 rounded transition-all ${
                        step > s ? 'bg-primary-600' : 'bg-gray-200 dark:bg-gray-700'
                      }`}
                    />
                  )}
                </motion.div>
              ))}
            </div>
            <div className="w-12" />
          </div>
          <div className="px-4 pb-3 text-center">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {step === 1 && 'معلومات المريض'}
              {step === 2 && 'اختيار الموعد'}
              {step === 3 && 'تأكيد الحجز'}
            </p>
          </div>
        </div>
      </div>

      <main className="pt-20 pb-12 px-4">
        <div className="max-w-3xl mx-auto">
          {/* Step 1: Patient Information */}
          {step === 1 && (
            <motion.div
              className="space-y-6"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <div className="text-center mb-8">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-100 to-gold-100 dark:from-primary-900/30 dark:to-gold-900/30 mb-4">
                  <UserPlus className="w-8 h-8 text-primary-600 dark:text-gold-400" />
                </div>
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                  معلومات الحجز
                </h1>
                <p className="text-gray-600 dark:text-gray-400">
                  يرجى إدخال بياناتك لحجز الموعد
                </p>
              </div>

              {error && (
                <motion.div
                  className="flex items-center gap-3 p-4 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-xl text-red-700 dark:text-red-300"
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <AlertCircle className="w-5 h-5 flex-shrink-0" />
                  <span>{error}</span>
                </motion.div>
              )}

              <form onSubmit={handlePatientInfoSubmit} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      الاسم الكامل <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={patientData.name}
                      onChange={(e) => setPatientData({ ...patientData, name: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                      placeholder="أحمد محمد علي"
                      required
                      autoComplete="name"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      رقم الهاتف <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      value={patientData.phone}
                      onChange={(e) => setPatientData({ ...patientData, phone: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                      placeholder="05XXXXXXXX"
                      required
                      autoComplete="tel"
                      dir="ltr"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      البريد الإلكتروني
                    </label>
                    <input
                      type="email"
                      value={patientData.email}
                      onChange={(e) => setPatientData({ ...patientData, email: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                      placeholder="ahmed@example.com"
                      autoComplete="email"
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      الجنس
                    </label>
                    <select
                      value={patientData.gender}
                      onChange={(e) => setPatientData({ ...patientData, gender: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                    >
                      <option value="">اختر الجنس</option>
                      <option value="male">ذكر</option>
                      <option value="female">أنثى</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      تاريخ الميلاد
                    </label>
                    <input
                      type="date"
                      value={patientData.dateOfBirth}
                      onChange={(e) => setPatientData({ ...patientData, dateOfBirth: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                      max={new Date().toISOString().split('T')[0]}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      المنطقة/الحي
                    </label>
                    <input
                      type="text"
                      value={patientData.area}
                      onChange={(e) => setPatientData({ ...patientData, area: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                      placeholder="مثال: النسيم، الملز، العليا"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    ملاحظات إضافية
                  </label>
                  <textarea
                    value={patientData.notes}
                    onChange={(e) => setPatientData({ ...patientData, notes: e.target.value })}
                    rows={3}
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all resize-none"
                    placeholder="أي معلومات إضافية تود مشاركتها مع الطبيب..."
                  />
                </div>

                <div className="flex items-center gap-3 p-4 bg-primary-50 dark:bg-primary-900/30 border border-primary-200 dark:border-primary-800 rounded-xl">
                  <Shield className="w-5 h-5 text-primary-600 dark:text-gold-400 flex-shrink-0" />
                  <p className="text-sm text-primary-700 dark:text-gold-300">
                    بياناتك محمية ولا يتم مشاركتها مع طرف ثالث. سيتم استخدامها فقط لحجز الموعد والتواصل الطبي.
                  </p>
                </div>

                <button
                  type="submit"
                  className="w-full py-4 bg-gradient-to-r from-primary-600 to-gold-500 text-white rounded-xl font-bold text-lg hover:from-primary-700 hover:to-gold-600 transition-all shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
                >
                  المتابعة لاختيار الموعد
                  <ChevronRight className="w-5 h-5 inline-block ml-2" />
                </button>
              </form>
            </motion.div>
          )}

          {/* Step 2: Date & Time Selection */}
          {step === 2 && (
            <motion.div
              className="space-y-6"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <div className="text-center mb-4">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                  اختر موعدك
                </h1>
                <p className="text-gray-600 dark:text-gray-400">
                  المواعيد المتاحة لل الأيام القادمة
                </p>
              </div>

              {/* Service & Doctor Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    الخدمة المطلوبة
                  </label>
                  <select
                    value={selectedService}
                    onChange={(e) => setSelectedService(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                  >
                    <option value="">اختر الخدمة (اختياري)</option>
                    {(effectiveConfig.services || []).map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    الطبيب المفضل
                  </label>
                  <select
                    value={selectedDoctor}
                    onChange={(e) => setSelectedDoctor(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                  >
                    <option value="">أي طبيب متاح</option>
                    {(effectiveConfig.doctors || []).map((d) => (
                      <option key={d.id} value={d.id}>{d.name} - {d.specialty}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Calendar */}
              <div className="glass-strong p-6 rounded-2xl border border-gray-200/50 dark:border-gray-700/50">
                {/* Month Navigation */}
                <div className="flex items-center justify-between mb-6">
                  <button
                    onClick={goToPrevMonth}
                    disabled={currentMonth.getMonth() === today.getMonth() && currentMonth.getFullYear() === today.getFullYear()}
                    className="p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    aria-label="الشهر السابق"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white text-center">
                    {getMonthName(currentMonth)}
                  </h2>
                  <button
                    onClick={goToNextMonth}
                    disabled={currentMonth.getMonth() === maxDate.getMonth() && currentMonth.getFullYear() === maxDate.getFullYear()}
                    className="p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    ariaLabel="الشهر التالي"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                </div>

                {/* Week Days */}
                <div className="grid grid-cols-7 gap-1 mb-2">
                  {weekDays.map((day) => (
                    <div key={day} className="text-center text-xs font-medium text-gray-500 dark:text-gray-400 py-2">
                      {day}
                    </div>
                  ))}
                </div>

                {/* Days Grid */}
                <div className="grid grid-cols-7 gap-1" ref={calendarRef}>
                  {days.map((day, index) => (
                    <button
                      key={index}
                      onClick={() => handleDateSelect(day)}
                      disabled={day.past || day.future}
                      className={`aspect-square rounded-xl text-sm font-medium transition-all duration-200 ${
                        !day.currentMonth
                          ? 'text-gray-300 dark:text-gray-600'
                          : day.past
                          ? 'text-gray-300 dark:text-gray-600 cursor-not-allowed'
                          : day.future
                          ? 'text-gray-300 dark:text-gray-600 cursor-not-allowed'
                          : day.today
                          ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-gold-400'
                          : day.selected
                          ? 'bg-primary-600 text-white shadow-lg'
                          : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
                      }`}
                      aria-label={day.date.toLocaleDateString('ar-SA')}
                      aria-selected={day.selected}
                      aria-disabled={day.past || day.future}
                    >
                      {day.date.getDate()}
                    </button>
                  ))}
                </div>
              </div>

              {/* Selected Date Display */}
              {selectedDate && (
                <motion.div
                  className="flex items-center justify-between p-4 bg-primary-50 dark:bg-primary-900/30 border border-primary-200 dark:border-primary-800 rounded-xl"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <div className="flex items-center gap-3">
                    <Calendar className="w-6 h-6 text-primary-600 dark:text-gold-400" />
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">
                        {formatDateForDisplay(selectedDate)}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        الموعد المحدد
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedDate('')}
                    className="text-sm text-primary-600 dark:text-gold-400 hover:underline"
                  >
                    تغيير
                  </button>
                </motion.div>
              )}

              {/* Time Slots */}
              {selectedDate && (
                <div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                    <Clock className="w-5 h-5 text-primary-600 dark:text-gold-400" />
                    الأوقات المتاحة
                  </h3>
                  {loadingSlots ? (
                    <div className="flex items-center justify-center py-12">
                      <Loader2 className="w-8 h-8 text-primary-600 dark:text-gold-400 animate-spin" />
                    </div>
                  ) : availableSlots.length === 0 ? (
                    <motion.div
                      className="text-center py-12"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                    >
                      <Clock className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                      <h4 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                        لا توجد مواعيد متاحة
                      </h4>
                      <p className="text-gray-600 dark:text-gray-400">
                        جميع المواعيد محجوزة لهذا اليوم، يرجى اختيار يوم آخر
                      </p>
                    </motion.div>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                      {availableSlots.map((slot) => (
                        <button
                          key={slot.time}
                          onClick={() => handleTimeSelect(slot.time)}
                          disabled={!slot.available}
                          className={`px-4 py-3 rounded-xl font-medium text-sm transition-all duration-200 ${
                            !slot.available
                              ? 'bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500 cursor-not-allowed line-through'
                              : selectedTime === slot.time
                              ? 'bg-primary-600 text-white shadow-lg'
                              : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-600 hover:border-primary-500 dark:hover:border-gold-500 hover:shadow-md'
                          }`}
                          aria-selected={selectedTime === slot.time}
                          aria-disabled={!slot.available}
                        >
                          {slot.time}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Navigation Buttons */}
              <div className="flex gap-4 pt-4">
                <button
                  onClick={() => setStep(1)}
                  className="flex-1 py-4 px-6 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl font-medium hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                >
                  <ArrowLeft className="w-5 h-5 inline-block ml-1" />
                  رجوع
                </button>
                <button
                  onClick={handleBookingSubmit}
                  disabled={!selectedDate || !selectedTime}
                  className="flex-1 py-4 px-6 bg-gradient-to-r from-primary-600 to-gold-500 text-white rounded-xl font-bold hover:from-primary-700 hover:to-gold-600 transition-all shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  تأكيد الحجز
                  <ChevronRight className="w-5 h-5 inline-block ml-2" />
                </button>
              </div>
            </motion.div>
          )}

          {/* Step 3: Confirmation */}
          {step === 3 && (
            <motion.div
              className="space-y-6 text-center"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <motion.div
                className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-green-100 dark:bg-green-900/30 mb-6"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 200, damping: 15 }}
              >
                <CheckCircle className="w-12 h-12 text-green-600 dark:text-green-400" />
              </motion.div>

              <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                تم حجز موعدك بنجاح!
              </h1>
              <p className="text-gray-600 dark:text-gray-400 mb-8">
                {effectiveConfig.booking?.confirmationMessage || 'تم حجز موعدك بنجاح! سنتواصل معك للتأكيد.'}
              </p>

              {/* Appointment Details Card */}
              {appointment && (
                <div className="glass-strong p-6 rounded-2xl border border-gray-200/50 dark:border-gray-700/50 text-right">
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                    <CalendarDays className="w-5 h-5 text-primary-600 dark:text-gold-400" />
                    تفاصيل الموعد
                  </h3>
                  <div className="space-y-3">
                    <AppointmentDetailRow label="العيادة" value={clinicInfo?.name} />
                    <AppointmentDetailRow label="التاريخ" value={formatDateForDisplay(appointment.date)} />
                    <AppointmentDetailRow label="الوقت" value={appointment.time} />
                    {appointment.serviceName && (
                      <AppointmentDetailRow label="الخدمة" value={appointment.serviceName} />
                    )}
                    {appointment.doctorName && (
                      <AppointmentDetailRow label="الطبيب" value={appointment.doctorName} />
                    )}
                    <AppointmentDetailRow label="رقم الحجز" value={appointment.id.slice(-8).toUpperCase()} />
                  </div>
                </div>
              )}

              {/* Patient Info Summary */}
              <div className="glass-strong p-6 rounded-2xl border border-gray-200/50 dark:border-gray-700/50 text-right">
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                  <User className="w-5 h-5 text-primary-600 dark:text-gold-400" />
                  بيانات المريض
                </h3>
                <div className="space-y-2">
                  <AppointmentDetailRow label="الاسم" value={patientData.name} />
                  <AppointmentDetailRow label="الهاتف" value={patientData.phone} />
                  {patientData.email && <AppointmentDetailRow label="البريد" value={patientData.email} />}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-4">
                <Link
                  to={`/clinic/${clinicInfo?.slug}/dashboard`}
                  className="flex-1 py-4 px-6 bg-gradient-to-r from-primary-600 to-gold-500 text-white rounded-xl font-bold hover:from-primary-700 hover:to-gold-600 transition-all shadow-lg text-center"
                >
                  الانتقال للوحة التحكم
                </Link>
                <button
                  onClick={handleReset}
                  className="flex-1 py-4 px-6 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl font-medium hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                >
                  حجز موعد آخر
                </button>
              </div>

              <div className="flex items-center justify-center gap-4 text-sm text-gray-600 dark:text-gray-400">
                <div className="flex items-center gap-1">
                  <Star className="w-4 h-4 fill-current text-gold-400" />
                  <span>سيتم إرسال تذكير قبل الموعد بـ 24 ساعة</span>
                </div>
                <div className="flex items-center gap-1">
                  <Shield className="w-4 h-4 text-primary-600 dark:text-gold-400" />
                  <span>يمكنك إلغاء أو تعديل الموعد من لوحة التحكم</span>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </main>
    </div>
  );
}

function AppointmentDetailRow({ label, value }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-gray-100 dark:border-gray-800 last:border-0">
      <span className="text-gray-600 dark:text-gray-400">{label}</span>
      <span className="font-medium text-gray-900 dark:text-white">{value}</span>
    </div>
  );
}

export default BookingPage;