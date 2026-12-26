import { doc, getDoc } from 'firebase/firestore';

// Only fixed descriptions are published to the public ntfy service.
export async function notifyNtfy(db, event, clinicId) {
  const messages = {
    subscription: 'وصل طلب اشتراك أو تجديد جديد',
    registration: 'وصل طلب تسجيل عيادة جديدة',
    representative: 'وصل طلب تسجيل مندوب جديد',
    addon: 'وصل طلب إضافة جديد',
    rating: 'وصل تقييم طبيب جديد للمراجعة',
    support: 'وصلت رسالة دعم فني جديدة من عيادة',
    booking: 'وصل حجز أونلاين جديد',
    message: 'وصلت رسالة جديدة من مريض',
  };
  if (!messages[event]) return;
  try {
    const target = ['booking', 'message'].includes(event)
      ? (clinicId ? doc(db, 'clinics', String(clinicId)) : null)
      : doc(db, 'platformSettings', 'ntfy');
    if (!target) return;
    const snapshot = await getDoc(target);
    const data = snapshot.data();
    const topic = ['booking', 'message'].includes(event)
      ? data?.settings?.notifications?.ntfyTopic : data?.topic;
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(String(topic || ''))) return;
    const title = 'Clinic Zone';
    const response = await fetch('https://cliniczone-ntfy.ahmednaksh03.workers.dev/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: String(topic),
        title,
        message: String(messages[event]),
        priority: 'high',
      }),
    });
    if (!response.ok) console.warn('ntfy delivery failed', response.status);
  } catch (error) {
    console.warn('ntfy delivery failed', error);
  }
}
