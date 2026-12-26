import { collection, doc, runTransaction } from 'firebase/firestore';
import { appointmentsApi, getFirestoreInstance } from './firebaseAdapter';

// Allocate a permanent daily number and save the appointment in one transaction.
// Existing appointments establish the starting number for clinics using older data.
export async function createQueuedAppointment(appointment, existingId = '') {
  const db = getFirestoreInstance();
  const clinicId = String(appointment.clinicId || '');
  const date = String(appointment.date || '');
  if (!clinicId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('بيانات الدور غير مكتملة');
  const previous = await appointmentsApi.getByDate(clinicId, date);
  const seed = Math.max(previous.length, ...previous.map(a => Number(a.queueNumber) || 0));
  const counter = doc(db, 'appointmentQueueCounters', encodeURIComponent(clinicId) + '_' + date);
  const appointmentRef = existingId || appointment.id
    ? doc(db, 'appointments', String(existingId || appointment.id))
    : doc(collection(db, 'appointments'));
  return runTransaction(db, async transaction => {
    const snapshot = await transaction.get(counter);
    const queueNumber = Math.max(seed, Number(snapshot.data()?.lastNumber) || 0) + 1;
    const saved = { ...appointment, id: appointmentRef.id, clinicId, bookingMode: 'queue', queueNumber };
    transaction.set(counter, { clinicId, date, lastNumber: queueNumber }, { merge: true });
    transaction.set(appointmentRef, saved, { merge: true });
    return saved;
  });
}
