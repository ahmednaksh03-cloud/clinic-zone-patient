import { useRef } from 'react';

export default function QueueTicket({ appointment, clinicName, doctorName, dateLabel, hours }) {
  const ticket = useRef(null);
  const printTicket = () => {
    document.body.classList.add('printing-queue-ticket');
    const cleanup = () => document.body.classList.remove('printing-queue-ticket');
    window.addEventListener('afterprint', cleanup, { once: true });
    try { window.print(); } finally { cleanup(); }
  };
  return (
    <section className="my-6">
      <style>{`
        .queue-ticket { background:#101d35; color:#fff; border:2px solid #c9a64d; border-radius:22px; padding:26px; text-align:center; }
        .queue-ticket h3 { color:#e6c36a; font-size:1.25rem; font-weight:800; }
        .queue-ticket .number { font-size:3.5rem; color:#f0cb69; font-weight:900; line-height:1.3; }
        .queue-ticket .details { border-top:1px dashed #c9a64d; margin-top:14px; padding-top:14px; }
        @media print {
          body.printing-queue-ticket * { visibility:hidden !important; }
          body.printing-queue-ticket .queue-ticket, body.printing-queue-ticket .queue-ticket * { visibility:visible !important; }
          body.printing-queue-ticket .queue-ticket { position:absolute; top:0; right:0; width:100%; color:#101d35; background:white; print-color-adjust:exact; }
          body.printing-queue-ticket .queue-ticket h3, body.printing-queue-ticket .queue-ticket .number { color:#101d35; }
        }
      `}</style>
      <div ref={ticket} className="queue-ticket" dir="rtl">
        <h3>{clinicName}</h3>
        <p>{doctorName || 'الطبيب المالك'}</p>
        <p className="mt-3">نظام الحجز: أسبقية الحضور</p>
        <p className="mt-2">رقم الدور</p>
        <div className="number" dir="ltr">#{appointment.queueNumber}</div>
        <div className="details space-y-1">
          <p>{dateLabel}</p>
          <p>مواعيد العمل: من {hours.open} إلى {hours.close}</p>
        </div>
      </div>
      <button type="button" onClick={printTicket} className="btn-secondary mt-3 px-5 py-2">طباعة / حفظ التذكرة</button>
    </section>
  );
}
