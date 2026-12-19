import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

// مركز الترجمة الموحد لبوابة المريض (عربي / إنجليزي)
export const PATIENT_I18N_STORAGE_KEY = 'clinic_zone_patient_language';

const ar = {
  'common.save': 'حفظ',
  'common.close': 'إغلاق',
  'common.cancel': 'إلغاء',
  'common.confirm': 'تأكيد',
  'common.loading': 'جارٍ التحميل...',
  'common.optional': '(اختياري)',
  'common.view': 'عرض',
  'common.download': 'تنزيل',
  'common.print': 'طباعة',
  'common.language': 'اللغة',
  'common.back': 'العودة',
  'common.next': 'التالي',
  'common.previous': 'السابق',
  'common.name': 'الاسم',
  'common.phone': 'رقم الهاتف',
  'common.email': 'البريد الإلكتروني',
  'common.date': 'التاريخ',
  'common.time': 'الوقت',
  'common.status': 'الحالة',
  'common.actions': 'الإجراءات',
  'common.delete': 'حذف',
  'common.yes': 'نعم',
  'common.no': 'لا',

  'portal.home': 'الرئيسية',
  'portal.book': 'احجز موعدك',
  'portal.myFile': 'ملفي الطبي',
  'portal.contact': 'تواصل معنا',
  'portal.login': 'دخول المريض',
  'portal.heroBadge': 'عيادتك المفضلة — رعاية طبية متكاملة',
  'portal.heroTitle': 'صحتك تهمنا، احجز موعدك بسهولة',
  'portal.heroSubtitle': 'احجز موعدك مع أفضل الأطباء في وقت يناسبك، وتابع ملفك الطبي وروشتاتك في أي وقت ومن أي جهاز.',
  'portal.bookNow': 'احجز موعدك الآن',
  'portal.ourServices': 'خدماتنا الطبية',
  'portal.servicesSubtitle': 'حلول طبية متكاملة تلبي احتياجاتك',
  'portal.ourDoctors': 'فريق الأطباء',
  'portal.doctorsSubtitle': 'خبراء في مختلف التخصصات الطبية',
  'portal.reviews': 'آراء المرضى',
  'portal.reviewsSubtitle': 'تجارب حقيقية من مرضانا الأعزاء',
  'portal.bookingHours': 'ساعات العمل',
  'portal.location': 'العنوان',
  'portal.quickContact': 'تواصل سريع',
  'portal.experience': 'سنة خبرة',
  'portal.patients': 'مريض',
  'portal.doctors': 'طبيب',
  'portal.footerRights': 'جميع الحقوق محفوظة',

  'booking.title': 'حجز موعد',
  'booking.subtitle': 'خطوات بسيطة لحجز موعدك',
  'booking.step1': 'بياناتك',
  'booking.step2': 'اختر الموعد',
  'booking.step3': 'تأكيد الحجز',
  'booking.fullName': 'الاسم الكامل',
  'booking.phone': 'رقم الهاتف',
  'booking.email': 'البريد الإلكتروني',
  'booking.gender': 'الجنس',
  'booking.male': 'ذكر',
  'booking.female': 'أنثى',
  'booking.birthDate': 'تاريخ الميلاد',
  'booking.area': 'المنطقة',
  'booking.note': 'ملاحظة للطبيب (اختياري)',
  'booking.notePlaceholder': 'اكتب أي ملاحظة تود إخبار الطبيب بها...',
  'booking.attachmentsTitle': 'إرفاق سجل طبي / تحاليل / أشعة سابقة (اختياري)',
  'booking.attachmentsHint': 'يمكنك إرفاق حتى 3 ملفات (صور JPG / PNG / WebP أو PDF) بحجم إجمالي أقل من 3MB بعد الضغط.',
  'booking.chooseFiles': 'اختر ملفات',
  'booking.attachNote': 'ستُحفظ المرفقات مع حجزك وملفك الطبي ليتمكن الطبيب من مراجعتها.',
  'booking.selectDate': 'اختر اليوم',
  'booking.selectTime': 'اختر الوقت',
  'booking.noSlots': 'لا توجد مواعيد متاحة في هذا اليوم',
  'booking.confirm': 'تأكيد الحجز',
  'booking.success': 'تم حجز موعدك بنجاح',
  'booking.error': 'تعذر إتمام الحجز، يرجى المحاولة مرة أخرى',
  'booking.required': 'يرجى إدخال الاسم ورقم الهاتف',
  'booking.phoneInvalid': 'يرجى إدخال رقم هاتف صحيح',
  'booking.fileTooLarge': 'حجم الملف كبير جداً، الحد الأقصى 3MB لكل ملف',
  'booking.maxFiles': 'يمكنك إرفاق 3 ملفات كحد أقصى',
  'booking.fileType': 'يُسمح بصور JPG/PNG/WebP وملفات PDF فقط',

  'dash.title': 'لوحة المريض',
  'dash.welcome': 'مرحباً',
  'dash.myAppointments': 'مواعيدي',
  'dash.myRecords': 'سجلاتي الطبية',
  'dash.myPrescriptions': 'روشتاتي',
  'dash.myAttachments': 'مرفقاتي الطبية',
  'dash.noAppointments': 'لا توجد مواعيد',
  'dash.noRecords': 'لا توجد سجلات طبية',
  'dash.noPrescriptions': 'لا توجد روشتات',
  'dash.cancelAppointment': 'إلغاء الموعد',
  'dash.recoverTitle': 'استرجاع ملفك الطبي',
  'dash.recoverSubtitle': 'أدخل بياناتك لاسترجاع ملفك الطبي الموثق من أي جهاز جديد',
  'dash.recoverButton': 'استرجاع ملفي الطبي',
  'dash.recovering': 'جارٍ البحث في السحابة...',
  'dash.recovered': 'تم استرجاع ملفك الطبي الموثق بنجاح',
  'dash.notFound': 'لم يتم العثور على ملف طبي مطابق. تأكد من الاسم ورقم الهاتف والبريد الإلكتروني.',
  'dash.printFile': 'طباعة / مشاركة ملفي الطبي المعتمد',
  'dash.printTitle': 'الملف الطبي المعتمد',
  'dash.patientData': 'بيانات المريض',
  'dash.clinic': 'العيادة',
  'dash.doctor': 'الطبيب المعالج',
  'dash.visitDate': 'تاريخ الزيارة',
  'dash.diagnosis': 'التشخيص',
  'dash.notes': 'ملاحظات',
  'dash.medication': 'الوصفة',
  'dash.signature': 'توقيع الاعتماد',
};

const en: Record<string, string> = {
  'common.save': 'Save',
  'common.close': 'Close',
  'common.cancel': 'Cancel',
  'common.confirm': 'Confirm',
  'common.loading': 'Loading...',
  'common.optional': '(optional)',
  'common.view': 'View',
  'common.download': 'Download',
  'common.print': 'Print',
  'common.language': 'Language',
  'common.back': 'Back',
  'common.next': 'Next',
  'common.previous': 'Previous',
  'common.name': 'Name',
  'common.phone': 'Phone',
  'common.email': 'Email',
  'common.date': 'Date',
  'common.time': 'Time',
  'common.status': 'Status',
  'common.actions': 'Actions',
  'common.delete': 'Delete',
  'common.yes': 'Yes',
  'common.no': 'No',

  'portal.home': 'Home',
  'portal.book': 'Book Appointment',
  'portal.myFile': 'My Medical File',
  'portal.contact': 'Contact Us',
  'portal.login': 'Patient Login',
  'portal.heroBadge': 'Your clinic — integrated medical care',
  'portal.heroTitle': 'Your health matters, book easily',
  'portal.heroSubtitle': 'Book with the best doctors at a time that suits you, and follow your medical file and prescriptions anytime, from any device.',
  'portal.bookNow': 'Book now',
  'portal.ourServices': 'Our Medical Services',
  'portal.servicesSubtitle': 'Integrated healthcare solutions for you',
  'portal.ourDoctors': 'Our Doctors',
  'portal.doctorsSubtitle': 'Experts across medical specialties',
  'portal.reviews': 'Patient Reviews',
  'portal.reviewsSubtitle': 'Real stories from our patients',
  'portal.bookingHours': 'Working Hours',
  'portal.location': 'Address',
  'portal.quickContact': 'Quick Contact',
  'portal.experience': 'years experience',
  'portal.patients': 'patients',
  'portal.doctors': 'doctors',
  'portal.footerRights': 'All rights reserved',

  'booking.title': 'Book an Appointment',
  'booking.subtitle': 'A few simple steps to book',
  'booking.step1': 'Your details',
  'booking.step2': 'Choose a slot',
  'booking.step3': 'Confirm booking',
  'booking.fullName': 'Full name',
  'booking.phone': 'Phone number',
  'booking.email': 'Email address',
  'booking.gender': 'Gender',
  'booking.male': 'Male',
  'booking.female': 'Female',
  'booking.birthDate': 'Date of birth',
  'booking.area': 'Area',
  'booking.note': 'Note for the doctor (optional)',
  'booking.notePlaceholder': 'Write anything you want the doctor to know...',
  'booking.attachmentsTitle': 'Attach previous medical records / labs / scans (optional)',
  'booking.attachmentsHint': 'Up to 3 files (JPG / PNG / WebP images or PDF), under 3MB total after compression.',
  'booking.chooseFiles': 'Choose files',
  'booking.attachNote': 'Attachments are saved with your booking and medical file for the doctor to review.',
  'booking.selectDate': 'Choose a day',
  'booking.selectTime': 'Choose a time',
  'booking.noSlots': 'No slots available on this day',
  'booking.confirm': 'Confirm booking',
  'booking.success': 'Your appointment was booked successfully',
  'booking.error': 'Booking failed, please try again',
  'booking.required': 'Please enter your name and phone number',
  'booking.phoneInvalid': 'Please enter a valid phone number',
  'booking.fileTooLarge': 'File too large, max 3MB per file',
  'booking.maxFiles': 'You can attach up to 3 files',
  'booking.fileType': 'Only JPG/PNG/WebP images and PDF files are allowed',

  'dash.title': 'Patient Dashboard',
  'dash.welcome': 'Welcome',
  'dash.myAppointments': 'My Appointments',
  'dash.myRecords': 'Medical Records',
  'dash.myPrescriptions': 'Prescriptions',
  'dash.myAttachments': 'Medical Attachments',
  'dash.noAppointments': 'No appointments',
  'dash.noRecords': 'No medical records',
  'dash.noPrescriptions': 'No prescriptions',
  'dash.cancelAppointment': 'Cancel appointment',
  'dash.recoverTitle': 'Recover my medical file',
  'dash.recoverSubtitle': 'Enter your details to retrieve your verified medical file from any new device',
  'dash.recoverButton': 'Recover my medical file',
  'dash.recovering': 'Searching the cloud...',
  'dash.recovered': 'Your verified medical file was recovered successfully',
  'dash.notFound': 'No matching file found. Check the name, phone and email.',
  'dash.printFile': 'Print / share my verified medical file',
  'dash.printTitle': 'Verified Medical File',
  'dash.patientData': 'Patient details',
  'dash.clinic': 'Clinic',
  'dash.doctor': 'Treating doctor',
  'dash.visitDate': 'Visit date',
  'dash.diagnosis': 'Diagnosis',
  'dash.notes': 'Notes',
  'dash.medication': 'Prescription',
  'dash.signature': 'Verification signature',
};

const dictionaries = { ar, en };

function readInitialLang() {
  if (typeof window === 'undefined') return 'ar';
  try {
    const saved = window.localStorage.getItem(PATIENT_I18N_STORAGE_KEY);
    if (saved === 'ar' || saved === 'en') return saved;
  } catch { /* ignore */ }
  return 'ar';
}

const I18nContext = createContext(null);

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(readInitialLang);

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    document.documentElement.dataset.lang = lang;
  }, [lang]);

  const setLang = useCallback((next) => {
    const value = next === 'en' ? 'en' : 'ar';
    setLangState(value);
    try { window.localStorage.setItem(PATIENT_I18N_STORAGE_KEY, value); } catch { /* ignore */ }
  }, []);

  const toggleLang = useCallback(() => setLang(lang === 'ar' ? 'en' : 'ar'), [lang, setLang]);

  const t = useCallback((key, fallback) => {
    const dict = dictionaries[lang] || ar;
    if (dict[key] !== undefined) return dict[key];
    return fallback ?? key;
  }, [lang]);

  const value = useMemo(() => ({ lang, dir: lang === 'ar' ? 'rtl' : 'ltr', setLang, toggleLang, t }), [lang, setLang, toggleLang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) return { lang: 'ar', dir: 'rtl', setLang: () => {}, toggleLang: () => {}, t: (key, fb) => fb ?? key };
  return ctx;
}

export function LanguageSwitcher({ className = '' }) {
  const { lang, setLang } = useI18n();
  return (
    <div
      dir="ltr"
      className={`inline-flex items-center gap-0.5 rounded-full p-1 border border-[var(--portal-border,#c9eadb)] bg-[var(--portal-surface,#fff)]/80 backdrop-blur ${className}`}
      role="group"
      aria-label="Language / اللغة"
    >
      <button
        type="button"
        onClick={() => setLang('ar')}
        className={`px-2.5 py-1 rounded-full text-xs font-bold transition ${lang === 'ar' ? 'bg-[var(--portal-primary,#059669)] text-white' : 'text-[var(--portal-text,#123a2d)] opacity-70 hover:opacity-100'}`}
      >
        عربي
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`px-2.5 py-1 rounded-full text-xs font-bold transition ${lang === 'en' ? 'bg-[var(--portal-primary,#059669)] text-white' : 'text-[var(--portal-text,#123a2d)] opacity-70 hover:opacity-100'}`}
      >
        EN
      </button>
    </div>
  );
}

export default I18nProvider;
