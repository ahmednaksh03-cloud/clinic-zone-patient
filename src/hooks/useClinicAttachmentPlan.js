import { useEffect, useState } from 'react';
import { storageEngine } from '../cloud-storage/storageEngine';
import { clinicsApi, subscriptionPlansApi } from '../cloud-storage/firebaseAdapter';
import { DEFAULT_SUBSCRIPTION_PLANS, resolvePlanForClinic } from '../config/pricing';

export default function useClinicAttachmentPlan() {
  const [plans, setPlans] = useState(DEFAULT_SUBSCRIPTION_PLANS);
  const [clinic, setClinic] = useState(() => storageEngine._currentClinicPublicDoc || {});
  const current = storageEngine.getCurrentClinic();
  const clinicId = current?.docId || current?.id;
  useEffect(() => {
    const stopPlans = subscriptionPlansApi.onSnapshot(list => {
      setPlans(Array.isArray(list) && list.length ? list : DEFAULT_SUBSCRIPTION_PLANS);
    });
    const stopClinic = clinicId ? clinicsApi.onSnapshotById(clinicId, doc => {
      if (doc) setClinic(doc);
    }) : () => {};
    return () => { stopPlans?.(); stopClinic?.(); };
  }, [clinicId]);
  return resolvePlanForClinic(plans, clinic);
}
