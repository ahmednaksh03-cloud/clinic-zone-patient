import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Clock,
  User,
  FileText,
  Pill,
  Star,
  Shield,
  ArrowRight,
  Loader2,
  X,
  CheckCircle,
  AlertCircle,
  LogOut,
  Phone,
  Mail,
  Stethoscope,
  Printer,
  Share2,
  Upload,
  Paperclip,
  Download,
} from 'lucide-react';
import { storageEngine } from '../cloud-storage/storageEngine';
import useClinicAttachmentPlan from '../hooks/useClinicAttachmentPlan';
import { canUploadFile, getAttachmentPolicy, PLAN_LIMIT_MESSAGE_AR } from '../config/pricing';
import { applyPortalTheme } from '../utils/portalTheme';
import InteractiveLightbox, { triggerAttachmentDownload } from '../components/InteractiveLightbox';



const readDashboardFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(String(e.target?.result || ''));
    reader.onerror = () => reject(new Error('تعذر قراءة الملف'));
    reader.readAsDataURL(file);
  });

const compressDashboardImage = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new window.Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > 800 || height > 800) {
          const ratio = Math.min(800 / width, 800 / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        let best = '';
        for (const q of [0.78, 0.62, 0.48, 0.36]) {
          const out = canvas.toDataURL('image/jpeg', q);
          if (!best || out.length < best.length) best = out;
          if (out.length <= 80 * 1024) {
            resolve({ name: file.name, type: 'image/jpeg', size: out.length, dataUrl: out });
            return;
          }
        }
        resolve({ name: file.name, type: 'image/jpeg', size: best.length, dataUrl: best });
      };
      img.onerror = () => reject(new Error('تعذر قراءة الصورة'));
      img.src = e.target?.result;
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الملف'));
    reader.readAsDataURL(file);
  });

const TABS = [
  { id: 'appointments', label: 'مواعيدي', icon: Calendar },
  { id: 'records', label: 'السجل الطبي', icon: FileText },
  { id: 'prescriptions', label: 'الروشتات', icon: Pill },
];

function isValidEgyptPhone(phone) {
  return /^01[0-2,5][0-9]{8}$/.test(String(phone || '').replace(/[^0-9]/g, ''));
}
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}
function fmtDate(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(`${String(dateStr).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}
function fmtTime(timeStr) {
  if (!timeStr) return '-';
  const [h, m] = String(timeStr).split(':').map(Number);
  if (Number.isNaN(h)) return String(timeStr);
  const suffix = h >= 12 ? 'م' : 'ص';
  const hour12 = h % 12 || 12;
  return `${hour12}:${String(m || 0).padStart(2, '0')} ${suffix}`;
}
function statusBadge(status) {
  const map = {
    pending: { label: 'قيد الانتظار', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300', Icon: Clock },
    confirmed: { label: 'مؤكد', cls: 'bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-300', Icon: CheckCircle },
    completed: { label: 'مكتمل', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300', Icon: CheckCircle },
    cancelled: { label: 'ملغي', cls: 'bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-300', Icon: X },
    no_show: { label: 'لم يحضر', cls: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300', Icon: AlertCircle },
  };
  return map[status] || map.pending;
}

function escapeHtml(v){ return String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function openPrintWindow(html, title='طباعة') {
  const w = window.open('', '_blank');
  if (!w) { alert('تعذر فتح نافذة الطباعة'); return; }
  w.document.open(); w.document.write(html); w.document.close(); w.focus();
}
function printMedicalRecord(record) {
  const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"/><title>سجل طبي</title>
  <style>@page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{font-family:Tahoma,Arial,sans-serif;color:#111;background:#fff;margin:0;line-height:1.7}.sheet{max-width:800px;margin:0 auto}
  .header{border-bottom:2px solid #111;padding-bottom:10px;margin-bottom:12px}.brand{font-size:22px;font-weight:800}.muted{font-size:12px;color:#333}
  .title{text-align:center;font-size:18px;font-weight:800;border:1px solid #111;padding:6px;margin:10px 0}
  .box{border:1px solid #444;padding:8px 10px;border-radius:4px;margin-bottom:8px}.label{font-size:11px;color:#333;font-weight:700;margin-bottom:2px}
  .actions{margin:10px 0;display:flex;gap:8px}.actions button{padding:8px 12px;border:1px solid #111;background:#fff;cursor:pointer;font-weight:700}
  @media print{.actions{display:none!important}}</style></head><body><div class="sheet">
  <div class="actions"><button onclick="window.print()">طباعة / حفظ PDF</button><button onclick="window.close()">إغلاق</button></div>
  <div class="header"><div class="brand">${escapeHtml(record.clinicName || 'Clinic Zone')}</div><div class="muted">سجل طبي رسمي</div></div>
  <div class="title">سجل طبي / Medical Record</div>
  <div class="box"><div class="label">اسم المريض</div><div>${escapeHtml(record.patientName || '-')}</div></div>
  <div class="box"><div class="label">التاريخ</div><div>${escapeHtml(fmtDate(record.date || record.createdAt))}</div></div>
  ${record.doctorName ? `<div class="box"><div class="label">الطبيب</div><div>د. ${escapeHtml(String(record.doctorName).replace(/^د\.?\s*/i,'').trim())}</div></div>` : ''}
  <div class="box"><div class="label">التشخيص / الشكوى</div><div>${escapeHtml(record.diagnosis || record.title || '-')}</div></div>
  ${record.complaint ? `<div class="box"><div class="label">الشكوى</div><div>${escapeHtml(record.complaint)}</div></div>` : ''}
  ${record.notes || record.details ? `<div class="box"><div class="label">ملاحظات</div><div style="white-space:pre-wrap">${escapeHtml(record.notes || record.details)}</div></div>` : ''}
  <div class="muted" style="margin-top:20px;border-top:1px solid #111;padding-top:8px">تم إنشاء هذا السجل عبر Clinic Zone</div>
  </div></body></html>`;
  openPrintWindow(html);
}

function printPrescriptionRecord(record, clinicName='Clinic Zone') {
  const doctor = String(record.doctorName || record.doctor || '').replace(/^د\.?\s*/i,'').trim();
  const date = fmtDate(record.date || record.createdAt);
  const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"/><title>روشتة طبية</title>
  <style>
    @page{size:A5 portrait;margin:10mm}
    *{box-sizing:border-box} body{font-family:Tahoma,Arial,sans-serif;color:#111;background:#fff;margin:0;line-height:1.7}
    .sheet{max-width:148mm;margin:0 auto}
    .header{display:flex;justify-content:space-between;gap:10px;border-bottom:2px solid #111;padding-bottom:8px;margin-bottom:10px}
    .brand{font-size:20px;font-weight:800}.muted{font-size:12px;color:#333}
    .title{text-align:center;font-size:18px;font-weight:800;border:1px solid #111;padding:6px;margin:8px 0}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:6px 10px;margin-bottom:8px}
    .box{border:1px solid #444;padding:8px 10px;border-radius:4px;min-height:38px}
    .label{font-size:11px;color:#333;font-weight:700;margin-bottom:2px}
    .rx{font-size:28px;font-weight:800;margin:6px 0}
    .med{border:1px solid #111;padding:10px;border-radius:4px;min-height:110px;white-space:pre-wrap}
    .footer{margin-top:16px;display:flex;justify-content:space-between;gap:12px;font-size:12px}
    .sign{border-top:1px solid #111;min-width:150px;padding-top:6px;text-align:center;margin-top:20px}
    .actions{margin:10px 0;display:flex;gap:8px;flex-wrap:wrap}
    .actions button,.actions a{padding:8px 12px;border:1px solid #111;background:#fff;cursor:pointer;font-weight:700;text-decoration:none;color:#111;font-size:13px}
    @media print{.actions{display:none!important}}
  </style></head><body><div class="sheet">
    <div class="actions">
      <button onclick="window.print()">طباعة / حفظ PDF</button>
      <button onclick="window.close()">إغلاق</button>
    </div>
    <div class="header">
      <div><div class="brand">${escapeHtml(clinicName || 'Clinic Zone')}</div><div class="muted">روشتة طبية</div></div>
      <div style="text-align:left"><div class="muted">التاريخ: ${escapeHtml(date||'-')}</div><div class="muted">الرقم: ${escapeHtml(record.id||'-')}</div></div>
    </div>
    <div class="title">روشتة طبية</div>
    <div class="grid">
      <div class="box"><div class="label">اسم المريض</div><div>${escapeHtml(record.patientName||'-')}</div></div>
      <div class="box"><div class="label">الهاتف</div><div>${escapeHtml(record.patientPhone||record.patientId||'-')}</div></div>
      <div class="box"><div class="label">التشخيص</div><div>${escapeHtml(record.diagnosis||'-')}</div></div>
      <div class="box"><div class="label">الطبيب</div><div>${doctor ? 'د. '+escapeHtml(doctor) : '-'}</div></div>
    </div>
    <div class="rx">Rx</div>
    <div class="med">
      <div><strong>${escapeHtml(record.medicationName || record.medication || '')}</strong></div>
      ${record.dosage ? `<div>الجرعة: ${escapeHtml(record.dosage)}</div>` : ''}
      ${record.frequency ? `<div>التكرار: ${escapeHtml(record.frequency)}</div>` : ''}
      ${record.duration ? `<div>المدة: ${escapeHtml(record.duration)}</div>` : ''}
      ${record.instructions ? `<div style="margin-top:8px">التعليمات: ${escapeHtml(record.instructions)}</div>` : ''}
      ${(record.notes || record.details) ? `<div style="margin-top:8px">ملاحظات: ${escapeHtml(record.notes || record.details)}</div>` : ''}
    </div>
    <div class="footer">
      <div class="muted">Clinic Zone</div>
      <div class="sign">الطبيب المعالج${doctor ? `<br/>د. ${escapeHtml(doctor)}` : ''}</div>
    </div>
  </div></body></html>`;
  openPrintWindow(html);
}

function shareMedicalRecord(record) {
  const text = `${record?.diagnosis || record?.title || 'سجل طبي'}\nالمريض: ${record?.patientName || ''}\nالتاريخ: ${fmtDate(record?.date || record?.createdAt)}`;
  if (navigator.share) { navigator.share({ title: 'سجل طبي', text }).catch(() => {}); return; }
  navigator.clipboard?.writeText(text).then(() => alert('تم نسخ بيانات السجل')).catch(() => {});
}

export default function PatientDashboard({ clinicInfo }) {
  const activePlan = useClinicAttachmentPlan();
  const attachmentPolicy = getAttachmentPolicy(activePlan);
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('appointments');
  const [patient, setPatient] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [records, setRecords] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [loginForm, setLoginForm] = useState({ name: '', phone: '', email: '', gender: '', age: '' });
  const [lightboxItem, setLightboxItem] = useState(null);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [uploadSuccessMsg, setUploadSuccessMsg] = useState('');

  const handleUploadMedicalFiles = async (e) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (!selected.length) return;
    setError('');
    setUploadSuccessMsg('');
    if (selected.length > attachmentPolicy.maxFiles) {
      setError(PLAN_LIMIT_MESSAGE_AR.max_files(attachmentPolicy.maxFiles));
      return;
    }
    for (const file of selected) {
      const check = canUploadFile(file, activePlan);
      if (!check.ok) {
        setError(PLAN_LIMIT_MESSAGE_AR[check.reason] || PLAN_LIMIT_MESSAGE_AR.type_not_allowed);
        return;
      }
    }
    setUploadingFiles(true);
    try {
      const processed = [];
      for (const file of selected) {
        const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
        if (isPdf) {
          const uploaded = await storageEngine.uploadMedicalAttachment(file).catch(() => null);
          if (uploaded?.url) {
            processed.push({ name: file.name, type: 'application/pdf', size: Number(file.size || 0), url: uploaded.url });
          } else {
            const dataUrl = await readDashboardFileAsDataUrl(file);
            if (dataUrl.length > 650 * 1024) {
              throw new Error(`ملف PDF "${file.name}" كبير جداً (الحد الأقصى ~450KB بدون Storage).`);
            }
            processed.push({ name: file.name, type: 'application/pdf', size: Number(file.size || dataUrl.length), dataUrl });
          }
        } else if (file.type?.startsWith('image/')) {
          processed.push(await compressDashboardImage(file));
        }
      }
      if (processed.length === 0) {
        setError('يرجى اختيار صور أو ملفات PDF صالحة');
        return;
      }
      await storageEngine.addPatientMedicalAttachments(processed);
      const recs = await storageEngine.getPatientMedicalRecords().catch(() => []);
      setRecords(Array.isArray(recs) ? recs : []);
      setUploadSuccessMsg(`تم رفع ${processed.length} ملف طبي بنجاح وإرساله للطبيب ✓`);
    } catch (err) {
      setError(err?.message || 'تعذر رفع الملفات الطبية');
    } finally {
      setUploadingFiles(false);
    }
  };

  const loadAll = async (currentPatient) => {
    const [apts, recs, rx] = await Promise.all([
      storageEngine.getPatientAppointments().catch(() => []),
      storageEngine.getPatientMedicalRecords().catch(() => []),
      storageEngine.getPatientPrescriptions().catch(() => []),
    ]);
    setAppointments(Array.isArray(apts) ? apts : []);
    setRecords(Array.isArray(recs) ? recs : []);
    setPrescriptions(Array.isArray(rx) ? rx : []);
    setPatient(currentPatient);
  };

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      setLoading(true);
      setError('');
      try {
        const current = storageEngine.getCurrentPatient();
        if (!mounted) return;
        if (!current) {
          setPatient(null);
          setLoading(false);
          return;
        }
        await loadAll(current);
      } catch (e) {
        console.error(e);
        if (mounted) setError('تعذر تحميل بيانات الملف الطبي.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    init();

    const applyTheme = (cfg) => applyPortalTheme(cfg || {});
    applyTheme(storageEngine.getConfig());
    const unsubTheme = storageEngine.onConfigChange(applyTheme);

    // listeners (safe if no session; engine returns noop)
    const unsubA = storageEngine.onPatientAppointmentsChange ? storageEngine.onPatientAppointmentsChange((list) => mounted && setAppointments(Array.isArray(list) ? list : [])) : () => {};
    const unsubR = storageEngine.onPatientMedicalRecordsChange ? storageEngine.onPatientMedicalRecordsChange((list) => mounted && setRecords(Array.isArray(list) ? list : [])) : () => {};
    const unsubP = storageEngine.onPatientPrescriptionsChange ? storageEngine.onPatientPrescriptionsChange((list) => mounted && setPrescriptions(Array.isArray(list) ? list : [])) : () => {};
    const unsubS = storageEngine.onPatientSessionChange ? storageEngine.onPatientSessionChange((p) => {
      if (!mounted) return;
      setPatient(p);
      if (!p) { setAppointments([]); setRecords([]); setPrescriptions([]); }
    }) : () => {};

    return () => {
      mounted = false;
      try { unsubA?.(); } catch {}
      try { unsubR?.(); } catch {}
      try { unsubP?.(); } catch {}
      try { unsubS?.(); } catch {}
      try { unsubTheme?.(); } catch {}
    };
  }, [clinicInfo?.slug]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    const name = loginForm.name.trim();
    const phone = loginForm.phone.replace(/[^0-9]/g, '');
    const email = loginForm.email.trim().toLowerCase();
    if (name.split(/\s+/).filter(Boolean).length < 2) return setError('يرجى إدخال الاسم كاملاً.');
    if (!isValidEgyptPhone(phone)) return setError('يرجى إدخال رقم هاتف مصري صحيح (01xxxxxxxxx).');
    if (email && !isValidEmail(email)) return setError('يرجى إدخال بريد إلكتروني صحيح.');
    setBusy(true);
    try {
      const { patient: p } = await storageEngine.capturePatientLead({ ...loginForm, name, phone, email });
      await loadAll(p);
    } catch (err) {
      console.error(err);
      setError(err.message || 'فشل حفظ البيانات. حاول مرة أخرى.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelAppointment = async (appointmentId) => {
    if (!appointmentId) return;
    if (!window.confirm('هل أنت متأكد من إلغاء هذا الموعد؟')) return;
    setBusy(true);
    setError('');
    try {
      await storageEngine.cancelAppointment(appointmentId);
      // realtime listener should update; fallback refresh
      const apts = await storageEngine.getPatientAppointments().catch(() => []);
      setAppointments(Array.isArray(apts) ? apts : []);
    } catch (err) {
      console.error(err);
      setError(err.message || 'تعذر إلغاء الموعد.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = () => {
    try { storageEngine.logoutPatient(); } catch { storageEngine.clearPatientSession?.(); }
    setPatient(null);
    setAppointments([]); setRecords([]); setPrescriptions([]);
    setShowLogoutConfirm(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center px-4">
        <div className="text-center">
          <Loader2 className="w-10 h-10 animate-spin text-primary-600 mx-auto mb-3" />
          <p className="text-gray-600 dark:text-gray-300">جارٍ تحميل الملف الطبي...</p>
        </div>
      </div>
    );
  }

  // Login / lead capture gate
  if (!patient) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950 px-4 py-8">
        <div className="max-w-lg mx-auto">
          <Link to={`/clinic/${clinicInfo?.slug}`} className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300 hover:text-primary-600 mb-4">
            <ArrowRight className="w-4 h-4" /> العودة لصفحة العيادة
          </Link>
          <div className="card-surface p-6">
            <div className="w-14 h-14 rounded-2xl bg-primary-50 dark:bg-primary-900/20 text-primary-600 flex items-center justify-center mb-4">
              <User className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">دخول الملف الطبي</h1>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-5">سجّل بياناتك الأساسية لمتابعة مواعيدك وروشتاتك وسجلك الطبي لدى {clinicInfo?.name || 'العيادة'}.</p>

            {error && <div className="mb-4 rounded-xl border border-red-200 bg-red-50 dark:bg-red-900/10 dark:border-red-900/40 p-3 text-sm text-red-700 dark:text-red-300">{error}</div>}

            <form onSubmit={handleLogin} className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1.5">الاسم الثلاثي *</label>
                <input className="glass-input" value={loginForm.name} onChange={(e) => setLoginForm(p => ({ ...p, name: e.target.value }))} placeholder="الاسم الأول + الأب + العائلة" required />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">رقم الموبايل (مصر) *</label>
                <input className="glass-input" dir="ltr" value={loginForm.phone} onChange={(e) => setLoginForm(p => ({ ...p, phone: e.target.value }))} placeholder="01xxxxxxxxx" required />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">البريد الإلكتروني *</label>
                <input type="email" className="glass-input" dir="ltr" value={loginForm.email} onChange={(e) => setLoginForm(p => ({ ...p, email: e.target.value }))} placeholder="name@example.com" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1.5">النوع (اختياري)</label>
                  <select className="glass-input" value={loginForm.gender} onChange={(e) => setLoginForm(p => ({ ...p, gender: e.target.value }))}>
                    <option value="">اختر</option>
                    <option value="male">ذكر</option>
                    <option value="female">أنثى</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5">السن (اختياري)</label>
                  <input type="number" min="1" max="120" className="glass-input" value={loginForm.age} onChange={(e) => setLoginForm(p => ({ ...p, age: e.target.value }))} placeholder="مثال: 28" />
                </div>
              </div>
              <button type="submit" disabled={busy} className="btn-primary w-full justify-center py-3 disabled:opacity-50">
                {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : 'دخول / تسجيل ومتابعة'}
              </button>
            </form>

            <p className="mt-4 text-xs text-gray-500 dark:text-gray-400 leading-6">بتسجيل بياناتك، يتم حفظها بأمان لدى العيادة لتسهيل الحجز والمتابعة. يمكنك أيضًا الحجز مباشرة من صفحة الحجز.</p>
            <Link to={`/clinic/${clinicInfo?.slug}/booking`} className="mt-3 inline-flex text-sm text-primary-600 dark:text-primary-400 hover:underline">الذهاب إلى صفحة الحجز</Link>
          </div>
        </div>
      </div>
    );
  }

  const sortedAppointments = [...appointments].sort((a, b) => {
    const da = new Date(`${a.date || '1970-01-01'}T${a.time || '00:00'}`).getTime();
    const db = new Date(`${b.date || '1970-01-01'}T${b.time || '00:00'}`).getTime();
    return db - da;
  });

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-gray-950/90 backdrop-blur border-b border-gray-200 dark:border-gray-800">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link to={`/clinic/${clinicInfo?.slug}`} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="العودة">
              <ArrowRight className="w-5 h-5" />
            </Link>
            <div className="min-w-0">
              <p className="font-bold truncate">{clinicInfo?.name || 'العيادة'}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">الملف الطبي للمريض</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link to={`/clinic/${clinicInfo?.slug}/booking`} className="btn-primary px-3 py-2 text-sm">حجز موعد</Link>
            <button onClick={() => setShowLogoutConfirm(true)} className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="تسجيل الخروج">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-5">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-900/10 dark:border-red-900/40 p-3 text-sm text-red-700 dark:text-red-300">{error}</div>}

        <div className="card-surface p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary-100 to-gold-100 dark:from-primary-900/30 dark:to-gold-900/20 flex items-center justify-center">
                <User className="w-7 h-7 text-primary-600 dark:text-gold-400" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900 dark:text-white">{patient.name}</h1>
                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-sm text-gray-600 dark:text-gray-400">
                  {patient.phone && <span className="inline-flex items-center gap-1"><Phone className="w-3.5 h-3.5" /><span dir="ltr">{patient.phone}</span></span>}
                  {patient.email && <span className="inline-flex items-center gap-1"><Mail className="w-3.5 h-3.5" /><span dir="ltr">{patient.email}</span></span>}
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-300 w-fit">
              <Shield className="w-3.5 h-3.5" /> حساب مريض موثق بالعيادة
            </span>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const count = tab.id === 'appointments' ? appointments.length : tab.id === 'records' ? records.length : prescriptions.length;
            return (
              <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium whitespace-nowrap ${activeTab === tab.id ? 'bg-primary-600 text-white border-primary-600' : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300'}`}>
                <Icon className="w-4 h-4" />
                {tab.label}
                <span className={`px-1.5 py-0.5 rounded-md text-[11px] ${activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'}`}>{count}</span>
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          {activeTab === 'appointments' && (
            <motion.div key="appointments" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-3">
              {sortedAppointments.length === 0 ? (
                <div className="card-surface p-8 text-center">
                  <Calendar className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                  <h3 className="font-semibold text-lg mb-1">لا توجد مواعيد بعد</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">احجز موعدك الأول وسيظهر هنا مع حالته.</p>
                  <Link to={`/clinic/${clinicInfo?.slug}/booking`} className="btn-primary px-5 py-2.5 inline-flex">حجز موعد الآن</Link>
                </div>
              ) : sortedAppointments.map((apt) => {
                const st = statusBadge(apt.status);
                const StatusIcon = st.Icon;
                const canCancel = ['pending', 'confirmed'].includes(apt.status);
                return (
                  <div key={apt.id} className="card-surface p-4 md:p-5">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <div className="w-11 h-11 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-600 flex items-center justify-center flex-shrink-0">
                          <Calendar className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <h3 className="font-bold text-gray-900 dark:text-white">{apt.serviceName || 'كشف / موعد عام'}</h3>
                            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${st.cls}`}>
                              <StatusIcon className="w-3.5 h-3.5" /> {st.label}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600 dark:text-gray-400">
                            <span className="inline-flex items-center gap-1"><Calendar className="w-4 h-4" />{fmtDate(apt.date)}</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-4 h-4" />
                              {apt.bookingMode === 'queue' || apt.queueNumber
                                ? `بالأسبقية — الدور #${apt.queueNumber || 1}`
                                : fmtTime(apt.time)}
                            </span>
                            {apt.doctorName && <span className="inline-flex items-center gap-1"><Stethoscope className="w-4 h-4" />{apt.doctorName}</span>}
                          </div>
                          {apt.notes && <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">ملاحظة: {apt.notes}</p>}
                          {Array.isArray(apt.attachments) && apt.attachments.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap gap-2">
                              {apt.attachments.map((att, idx) => {
                                const src = att?.dataUrl || att?.url || '';
                                if (!src) return null;
                                const isPdf = String(att?.type || '').toLowerCase().includes('pdf') || /^data:application\/pdf/i.test(src) || /\.pdf(\?|$)/i.test(String(att?.name || src));
                                return (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => setLightboxItem(att)}
                                    className="inline-flex items-center gap-1.5 p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 hover:border-amber-400 transition-colors cursor-pointer"
                                    title={`معاينة ${att?.name || 'مرفق طبي'}`}
                                  >
                                    {isPdf ? (
                                      <div className="w-10 h-10 rounded bg-red-500/15 text-red-500 flex flex-col items-center justify-center shrink-0">
                                        <FileText className="w-4 h-4" />
                                        <span className="text-[8px] font-black">PDF</span>
                                      </div>
                                    ) : (
                                      <img src={src} alt={att?.name || 'مرفق'} className="w-10 h-10 rounded object-cover" />
                                    )}
                                    <span className="text-[11px] px-1 max-w-[120px] truncate">{att?.name || `مرفق ${idx + 1}`}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                          <p className="mt-2 text-xs text-gray-400">رقم مرجعي: <span dir="ltr" className="font-mono">{apt.id}</span></p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {canCancel && (
                          <button onClick={() => handleCancelAppointment(apt.id)} disabled={busy} className="px-3 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900/40 dark:hover:bg-red-900/10 text-sm disabled:opacity-50">
                            إلغاء الموعد
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </motion.div>
          )}

          {activeTab === 'records' && (
            <motion.div key="records" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-3">
              {/* Patient Medical Files Upload Card (Images + PDF, up to 8 files) */}
              <div className="card-surface p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-sm sm:text-base">الملفات الطبية المرفقة</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    رفع ملفات طبية ({attachmentPolicy.allowPdf ? "صور أو PDF" : "صور فقط"} — حتى {attachmentPolicy.maxFiles} ملفات) ليطّلع عليها الطبيب في ملفك
                  </p>
                  {uploadSuccessMsg && (
                    <p className="text-xs text-emerald-600 font-bold mt-1">{uploadSuccessMsg}</p>
                  )}
                </div>
                <div className="shrink-0">
                  <input
                    id="dashboard-attachments-input"
                    type="file"
                    accept={attachmentPolicy.allowPdf ? "image/*,application/pdf,.pdf" : "image/*"}
                    multiple
                    className="hidden"
                    onChange={handleUploadMedicalFiles}
                  />
                  <label
                    htmlFor="dashboard-attachments-input"
                    className="btn-primary px-4 py-2.5 text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
                  >
                    {uploadingFiles ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    {uploadingFiles ? 'جارٍ الرفع...' : `رفع ملفات طبية (${attachmentPolicy.allowPdf ? 'صور أو PDF' : 'صور فقط'} — حتى ${attachmentPolicy.maxFiles} ملفات)`}
                  </label>
                </div>
              </div>

              {records.length === 0 ? (
                <div className="card-surface p-8 text-center">
                  <FileText className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                  <h3 className="font-semibold text-lg mb-1">لا يوجد سجل طبي بعد</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">عند إضافة زيارات أو تشخيصات من العيادة ستظهر هنا.</p>
                </div>
              ) : records.map((rec) => (
                <div key={rec.id} className="card-surface p-4 md:p-5">
                  <div className="flex items-start gap-3">
                    <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 flex items-center justify-center flex-shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <h3 className="font-bold">{rec.diagnosis || rec.title || 'سجل زيارة طبية'}</h3>
                        <span className="text-xs text-gray-500 dark:text-gray-400">{fmtDate(rec.date || rec.createdAt)}</span>
                      </div>
                      {rec.doctorName && <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">الطبيب: {rec.doctorName}</p>}
                      {rec.complaint && <p className="text-sm text-gray-700 dark:text-gray-300"><span className="text-gray-500">الشكوى:</span> {rec.complaint}</p>}
                      {rec.notes && <p className="text-sm text-gray-700 dark:text-gray-300 mt-1"><span className="text-gray-500">ملاحظات:</span> {rec.notes}</p>}
                      {Array.isArray(rec.vitals) && rec.vitals.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {rec.vitals.map((v, i) => <span key={i} className="text-xs px-2 py-1 rounded bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">{typeof v === 'string' ? v : JSON.stringify(v)}</span>)}
                        </div>
                      )}
                      {Array.isArray(rec.attachments) && rec.attachments.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {rec.attachments.map((att, idx) => {
                            const src = att?.dataUrl || att?.url || '';
                            if (!src) return null;
                            const isPdf = String(att?.type || '').toLowerCase().includes('pdf') || /^data:application\/pdf/i.test(src) || /\.pdf(\?|$)/i.test(String(att?.name || src));
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setLightboxItem(att)}
                                className="inline-flex items-center gap-2 p-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 hover:border-primary-500 transition-colors cursor-pointer"
                                title={`معاينة ${att?.name || 'مرفق طبي'}`}
                              >
                                {isPdf ? (
                                  <div className="w-10 h-10 rounded-lg bg-red-500/15 text-red-500 flex flex-col items-center justify-center shrink-0">
                                    <FileText className="w-4 h-4" />
                                    <span className="text-[8px] font-black">PDF</span>
                                  </div>
                                ) : (
                                  <img src={src} alt={att?.name || 'مرفق'} className="w-10 h-10 rounded-lg object-cover shrink-0" />
                                )}
                                <span className="text-xs px-1 max-w-[140px] truncate">{att?.name || `مرفق ${idx + 1}`}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {/* Print/Share actions */}
                      {rec.diagnosis && (
                        <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-800">
                          <div className="flex gap-2 text-sm">
                            <button
                              onClick={() => printMedicalRecord(rec)}
                              className="px-3 py-1.5 rounded text-xs bg-primary-600 text-white hover:bg-primary-500 dark:bg-primary-900/30 dark:hover:bg-primary-400"
                              title="طباعة السجل الطبي"
                            >
                              <Printer className="w-3.5 h-3.5 mr-1" /> طباعة
                            </button>
                            <button
                              onClick={() => shareMedicalRecord(rec)}
                              className="px-3 py-1.5 rounded text-xs bg-green-600 text-white hover:bg-green-500 dark:bg-green-900/30 dark:hover:bg-green-400"
                              title="مشاركة السجل الطبي"
                            >
                              <Share2 className="w-3.5 h-3.5 mr-1" /> مشاركة
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </motion.div>
          )}

          {activeTab === 'prescriptions' && (
            <motion.div key="prescriptions" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-3">
              {prescriptions.length === 0 ? (
                <div className="card-surface p-8 text-center">
                  <Pill className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                  <h3 className="font-semibold text-lg mb-1">لا توجد روشتات بعد</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">الروشتات التي يكتبها الطبيب ستظهر هنا.</p>
                </div>
              ) : prescriptions.map((rx) => (
                <div key={rx.id} className="card-surface p-4 md:p-5">
                  <div className="flex items-start gap-3">
                    <div className="w-11 h-11 rounded-xl bg-green-50 dark:bg-green-900/20 text-green-600 flex items-center justify-center flex-shrink-0">
                      <Pill className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <h3 className="font-bold">{rx.title || rx.diagnosis || 'روشتة طبية'}</h3>
                        <span className="text-xs text-gray-500 dark:text-gray-400">{fmtDate(rx.date || rx.createdAt)}</span>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-2 mb-2">
                        <button onClick={() => printPrescriptionRecord(rx, clinicInfo?.name || rx.clinicName || 'Clinic Zone')} className="btn-secondary text-xs py-2 px-3 inline-flex items-center gap-2">
                          <Printer className="w-4 h-4" /> طباعة / حفظ PDF
                        </button>
                      </div>
                      {rx.doctorName && <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">الطبيب: {rx.doctorName}</p>}
                      {Array.isArray(rx.medications) && rx.medications.length > 0 && (
                        <div className="space-y-2">
                          {rx.medications.map((med, i) => (
                            <div key={i} className="rounded-lg bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-800 p-3 text-sm">
                              <p className="font-medium text-gray-800 dark:text-gray-100">{med.name || med.medicine || `دواء ${i + 1}`}</p>
                              <p className="text-gray-600 dark:text-gray-400 mt-0.5">
                                {[med.dosage || med.dose, med.frequency, med.duration].filter(Boolean).join(' • ') || 'تعليمات الاستخدام حسب إرشادات الطبيب'}
                              </p>
                              {med.notes && <p className="text-xs text-gray-500 mt-1">{med.notes}</p>}
                            </div>
                          ))}
                        </div>
                      )}
                      {rx.notes && <p className="text-sm text-gray-600 dark:text-gray-400 mt-3"><span className="text-gray-500">ملاحظات:</span> {rx.notes}</p>}
                      {(rx.details || rx.instructions) && (
                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-2"><span className="text-gray-500">تفاصيل الطبيب:</span> {rx.details || rx.instructions}</p>
                      )}
                      {Array.isArray(rx.attachments) && rx.attachments.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
                          <p className="text-xs font-bold text-primary-600 mb-2 flex items-center gap-1.5">
                            <Paperclip className="w-3.5 h-3.5" /> مرفقات الروشتة (أشعة / تقرير PDF) — {rx.attachments.length}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {rx.attachments.map((att, idx) => {
                              const src = att?.dataUrl || att?.url || '';
                              if (!src) return null;
                              const isPdf = String(att?.type || '').toLowerCase().includes('pdf') || /^data:application\/pdf/i.test(src) || /\.pdf(?:[?#]|$)/i.test(String(att?.name || src));
                              return (
                                <div key={idx} className="inline-flex items-center gap-1.5 p-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
                                  <button
                                    type="button"
                                    onClick={() => setLightboxItem(att)}
                                    className="inline-flex items-center gap-2 cursor-pointer"
                                    title={`معاينة ${att?.name || 'مرفق الروشتة'}`}
                                  >
                                    {isPdf ? (
                                      <div className="w-10 h-10 rounded-lg bg-red-500/15 text-red-500 flex flex-col items-center justify-center shrink-0">
                                        <FileText className="w-4 h-4" />
                                        <span className="text-[8px] font-black">PDF</span>
                                      </div>
                                    ) : (
                                      <img src={src} alt={att?.name || 'مرفق'} className="w-10 h-10 rounded-lg object-cover shrink-0" />
                                    )}
                                    <span className="text-xs px-1 max-w-[140px] truncate">{att?.name || `مرفق ${idx + 1}`}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => triggerAttachmentDownload({ ...att, isPdf })}
                                    className="p-1.5 rounded-lg bg-primary-500/15 text-primary-600 hover:bg-primary-500/25 shrink-0"
                                    title={`تحميل ${att?.name || 'المرفق'}`}
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <AnimatePresence>
        {showLogoutConfirm && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-black/50 p-4 flex items-center justify-center" onClick={() => setShowLogoutConfirm(false)}>
            <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.96, opacity: 0 }} className="bg-white dark:bg-gray-900 rounded-2xl p-6 max-w-sm w-full border border-gray-200 dark:border-gray-800" onClick={(e) => e.stopPropagation()}>
              <h3 className="text-lg font-bold mb-2">تسجيل الخروج</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-5">سيتم إنهاء الجلسة على هذا الجهاز فقط. يمكنك الدخول مرة أخرى بنفس بياناتك.</p>
              <div className="flex gap-2 justify-end">
                <button onClick={() => setShowLogoutConfirm(false)} className="btn-secondary px-4 py-2">إلغاء</button>
                <button onClick={handleLogout} className="px-4 py-2 rounded-xl bg-red-600 text-white hover:bg-red-700">تسجيل الخروج</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <InteractiveLightbox
        item={lightboxItem}
        onClose={() => setLightboxItem(null)}
      />
    </div>
  );
}
