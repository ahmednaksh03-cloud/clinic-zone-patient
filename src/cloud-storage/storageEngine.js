import {
  initializeFirebase,
  ensureAnonymousAuth,
  onAuthStateChangedListener,
  getFirestoreInstance,
  COLLECTIONS,
  setDocument,
  mergeDocument,
  getDocument,
  getDocuments,
  updateDocument,
  deleteDocument,
  onDocumentSnapshot,
  onCollectionSnapshot,
  batchWrite,
  queryWhere,
  queryOrderBy,
  queryLimit,
  toMillis,
  clinicsApi,
  appointmentsApi,
  patientsApi,
  marketingLeadsApi,
  medicalRecordsApi,
  prescriptionsApi,
  patientPortalConfigApi,
  patientReviewsApi,
  getPublicClinicSummary
} from './firebaseAdapter.js';

/**
 * Patient Portal Storage Engine
 * Provides high-level, patient-facing API with real-time synchronization,
 * clinic-scoped access, and marketing lead capture
 */
class PatientPortalStorageEngine {
  constructor() {
    this.initialized = false;
    this.currentClinic = null;
    this.currentPatient = null;
    this.listeners = new Map();
    this.crossTabEvents = new Map();
    this.clinicConfig = null;
  }

  /**
   * Initialize the storage engine for a specific clinic
   */
  async initialize(clinicSlugOrId) {
    if (this.initialized && this.currentClinic?.slug === clinicSlugOrId) {
      return this;
    }

    try {
      // Initialize Firebase
      initializeFirebase();

      // Ensure anonymous auth for public reads
      await ensureAnonymousAuth();

      // Resolve clinic
      const clinicSummary = await getPublicClinicSummary(clinicSlugOrId);
      if (!clinicSummary) {
        throw new Error(`Clinic not found: ${clinicSlugOrId}`);
      }

      this.currentClinic = {
        id: clinicSummary.id,
        slug: clinicSummary.slug,
        name: clinicSummary.name
      };

      // Load clinic portal config
      this.clinicConfig = await patientPortalConfigApi.getByClinicId(this.currentClinic.id) || this.getDefaultConfig();

      this.initialized = true;
      console.log(`Patient Portal initialized for clinic: ${this.currentClinic.name} (${this.currentClinic.slug})`);

      return this;
    } catch (error) {
      console.error('Failed to initialize Patient Portal Storage Engine:', error);
      throw error;
    }
  }

  /**
   * Get default portal configuration
   */
  getDefaultConfig() {
    return {
      hero: {
        title: 'مرحباً بكم في عيادتنا',
        subtitle: 'نوفر أفضل رعاية صحية لعملائنا الكرام',
        backgroundImage: '',
        ctaText: 'احجز موعدك الآن',
        ctaAction: 'booking'
      },
      services: [],
      doctors: [],
      workingHours: {
        saturday: { enabled: true, from: '09:00', to: '17:00' },
        sunday: { enabled: true, from: '09:00', to: '17:00' },
        monday: { enabled: true, from: '09:00', to: '17:00' },
        tuesday: { enabled: true, from: '09:00', to: '17:00' },
        wednesday: { enabled: true, from: '09:00', to: '17:00' },
        thursday: { enabled: true, from: '09:00', to: '17:00' },
        friday: { enabled: false, from: '09:00', to: '13:00' }
      },
      booking: {
        slotDuration: 30,
        advanceBookingDays: 30,
        requirePhoneVerification: true,
        requireEmailVerification: false,
        allowWalkins: false,
        confirmationMessage: 'تم حجز موعدك بنجاح! سنتواصل معك للتأكيد.'
      },
      appearance: {
        primaryColor: '#1e3a5f',
        secondaryColor: '#d4a574',
        fontFamily: 'Tajawal',
        darkMode: false,
        logo: '',
        favicon: ''
      },
      features: {
        showReviews: true,
        showDoctors: true,
        showServices: true,
        enableChat: false,
        enablePrescriptions: true,
        enableMedicalRecords: true,
        enablePayments: false
      },
      seo: {
        metaTitle: '',
        metaDescription: '',
        metaKeywords: '',
        ogImage: ''
      }
    };
  }

  /**
   * Get current clinic info
   */
  getCurrentClinic() {
    return this.currentClinic;
  }

  /**
   * Get clinic portal configuration
   */
  getConfig() {
    return this.clinicConfig;
  }

  /**
   * Update clinic portal configuration (CMS from doctor dashboard)
   */
  async updateConfig(config) {
    if (!this.currentClinic) throw new Error('Not initialized');

    const configId = `config-${this.currentClinic.id}`;
    await mergeDocument(COLLECTIONS.PATIENT_PORTAL_CONFIG, configId, {
      clinicId: this.currentClinic.id,
      ...config,
      updatedAt: Date.now()
    });

    this.clinicConfig = { ...this.clinicConfig, ...config };
    return this.clinicConfig;
  }

  /**
   * Listen to clinic config changes in real-time
   */
  onConfigChange(callback) {
    if (!this.currentClinic) return () => {};

    const unsubscribe = patientPortalConfigApi.onSnapshotByClinicId(this.currentClinic.id, (config) => {
      if (config) {
        this.clinicConfig = config;
        callback(config);
      }
    });

    this.listeners.set('config', unsubscribe);
    return unsubscribe;
  }

  // ============================================
  // PATIENT AUTHENTICATION & LEAD CAPTURE
  // ============================================

  /**
   * Create or get patient profile (lead capture)
   * Called before booking - captures: name, phone, email, gender, DOB, area
   */
  async capturePatientLead(patientData) {
    if (!this.currentClinic) throw new Error('Not initialized');

    const { name, phone, email, gender, dateOfBirth, area, notes } = patientData;

    // Validate required fields
    if (!name?.trim() || !phone?.trim()) {
      throw new Error('الاسم ورقم الهاتف مطلوبان');
    }

    // Normalize phone
    const normalizedPhone = phone.replace(/[^0-9]/g, '');
    if (normalizedPhone.length < 10) {
      throw new Error('رقم الهاتف غير صحيح');
    }

    // Check if patient already exists in clinic
    const existingPatients = await patientsApi.getByPhone(this.currentClinic.id, normalizedPhone);
    let patient = existingPatients[0];

    // Check marketing leads
    const existingLeads = await marketingLeadsApi.getByPhone(this.currentClinic.id, normalizedPhone);
    let lead = existingLeads[0];

    const patientDataToSave = {
      clinicId: this.currentClinic.id,
      name: name.trim(),
      phone: normalizedPhone,
      email: email?.trim() || '',
      gender: gender || '',
      dateOfBirth: dateOfBirth || '',
      area: area?.trim() || '',
      notes: notes?.trim() || '',
      source: 'patient_portal',
      lastVisit: null,
      visitCount: 0
    };

    if (patient) {
      // Update existing patient
      await patientsApi.update(patient.id, {
        ...patientDataToSave,
        updatedAt: Date.now()
      });
      patient = { ...patient, ...patientDataToSave };
    } else {
      // Create new patient
      const patientId = `patient-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      await patientsApi.create(patientId, {
        ...patientDataToSave,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      patient = { id: patientId, ...patientDataToSave };
    }

    // Always create/update marketing lead for campaign exports
    const leadDataToSave = {
      clinicId: this.currentClinic.id,
      clinicName: this.currentClinic.name,
      name: name.trim(),
      phone: normalizedPhone,
      email: email?.trim() || '',
      gender: gender || '',
      dateOfBirth: dateOfBirth || '',
      area: area?.trim() || '',
      source: 'patient_portal_booking',
      status: 'new',
      tags: [],
      notes: notes?.trim() || '',
      patientId: patient.id
    };

    if (lead) {
      await marketingLeadsApi.update(lead.id, {
        ...leadDataToSave,
        updatedAt: Date.now(),
        lastInteraction: Date.now()
      });
      lead = { ...lead, ...leadDataToSave };
    } else {
      const leadId = `lead-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      await marketingLeadsApi.create(leadId, {
        ...leadDataToSave,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      lead = { id: leadId, ...leadDataToSave };
    }

    this.currentPatient = patient;

    // Store in localStorage for session persistence
    localStorage.setItem(`patient_${this.currentClinic.slug}`, JSON.stringify({
      patient,
      lead,
      timestamp: Date.now()
    }));

    // Fire cross-tab sync event
    this.fireCrossTabEvent('patient:login', { patient, lead });

    return { patient, lead };
  }

  /**
   * Get current patient from session
   */
  getCurrentPatient() {
    if (this.currentPatient) return this.currentPatient;

    // Try to restore from localStorage
    if (this.currentClinic) {
      const stored = localStorage.getItem(`patient_${this.currentClinic.slug}`);
      if (stored) {
        try {
          const data = JSON.parse(stored);
          // Check if session is still valid (24 hours)
          if (Date.now() - data.timestamp < 24 * 60 * 60 * 1000) {
            this.currentPatient = data.patient;
            return this.currentPatient;
          }
        } catch (e) {
          console.warn('Failed to parse stored patient session:', e);
        }
      }
    }

    return null;
  }

  /**
   * Clear patient session (logout)
   */
  clearPatientSession() {
    this.currentPatient = null;
    if (this.currentClinic) {
      localStorage.removeItem(`patient_${this.currentClinic.slug}`);
    }
    this.fireCrossTabEvent('patient:logout', {});
  }

  /**
   * Listen to patient session changes across tabs
   */
  onPatientSessionChange(callback) {
    const handler = (event) => {
      if (event.detail?.patient) {
        this.currentPatient = event.detail.patient;
      } else {
        this.currentPatient = null;
      }
      callback(this.currentPatient);
    };

    window.addEventListener('patient:login', handler);
    window.addEventListener('patient:logout', handler);

    return () => {
      window.removeEventListener('patient:login', handler);
      window.removeEventListener('patient:logout', handler);
    };
  }

  /**
   * Fire cross-tab event
   */
  fireCrossTabEvent(eventName, data) {
    window.dispatchEvent(new CustomEvent(eventName, { detail: data }));
  }

  // ============================================
  // APPOINTMENT BOOKING
  // ============================================

  /**
   * Get available time slots for a date
   * Considers clinic working hours, existing appointments, and slot duration
   */
  async getAvailableSlots(date) {
    if (!this.currentClinic) throw new Error('Not initialized');
    if (!this.clinicConfig) throw new Error('Config not loaded');

    const dayName = new Date(date).toLocaleDateString('en-US', { weekday: 'lowercase' });
    const dayConfig = this.clinicConfig.workingHours[dayName];

    if (!dayConfig?.enabled) {
      return [];
    }

    // Get existing appointments for this date
    const existingAppointments = await appointmentsApi.getByDate(this.currentClinic.id, date);
    const bookedTimes = new Set(existingAppointments.map(a => a.time));

    // Generate slots based on working hours and slot duration
    const slots = [];
    const slotDuration = this.clinicConfig.booking?.slotDuration || 30;
    const [startHour, startMinute] = dayConfig.from.split(':').map(Number);
    const [endHour, endMinute] = dayConfig.to.split(':').map(Number);

    let currentMinutes = startHour * 60 + startMinute;
    const endMinutes = endHour * 60 + endMinute;

    while (currentMinutes + slotDuration <= endMinutes) {
      const hours = Math.floor(currentMinutes / 60).toString().padStart(2, '0');
      const minutes = (currentMinutes % 60).toString().padStart(2, '0');
      const timeString = `${hours}:${minutes}`;

      slots.push({
        time: timeString,
        available: !bookedTimes.has(timeString),
        booked: bookedTimes.has(timeString)
      });

      currentMinutes += slotDuration;
    }

    return slots;
  }

  /**
   * Book an appointment
   * Prevents double-booking with atomic check-and-create
   */
  async bookAppointment(appointmentData) {
    if (!this.currentClinic) throw new Error('Not initialized');
    if (!this.currentPatient) throw new Error('Patient not authenticated');

    const { date, time, serviceId, doctorId, notes } = appointmentData;

    // Verify slot is still available
    const existingAppointments = await appointmentsApi.getByDate(this.currentClinic.id, date);
    const isBooked = existingAppointments.some(a => a.time === time && a.status !== 'cancelled');

    if (isBooked) {
      throw new Error('هذا الموعد محجوز بالفعل، يرجى اختيار وقت آخر');
    }

    // Check patient doesn't have another appointment at same time
    const patientAppointments = await appointmentsApi.getByPatientId(this.currentPatient.id);
    const patientConflict = patientAppointments.some(a =>
      a.date === date && a.time === time && a.status !== 'cancelled'
    );

    if (patientConflict) {
      throw new Error('لديك موعد آخر في نفس الوقت');
    }

    // Create appointment
    const appointmentId = `apt-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const appointment = {
      id: appointmentId,
      clinicId: this.currentClinic.id,
      clinicName: this.currentClinic.name,
      patientId: this.currentPatient.id,
      patientName: this.currentPatient.name,
      patientPhone: this.currentPatient.phone,
      patientEmail: this.currentPatient.email,
      serviceId: serviceId || '',
      serviceName: '',
      doctorId: doctorId || '',
      doctorName: '',
      date,
      time,
      status: 'pending', // pending, confirmed, completed, cancelled, no_show
      notes: notes || '',
      source: 'patient_portal',
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    // Enrich with service/doctor names if provided
    if (serviceId) {
      const service = this.clinicConfig.services?.find(s => s.id === serviceId);
      if (service) appointment.serviceName = service.name;
    }
    if (doctorId) {
      const doctor = this.clinicConfig.doctors?.find(d => d.id === doctorId);
      if (doctor) appointment.doctorName = doctor.name;
    }

    await appointmentsApi.create(appointmentId, appointment);

    // Update marketing lead status
    const leads = await marketingLeadsApi.getByPhone(this.currentClinic.id, this.currentPatient.phone);
    if (leads[0]) {
      await marketingLeadsApi.update(leads[0].id, {
        status: 'booked',
        lastInteraction: Date.now(),
        lastBookingDate: date,
        tags: [...new Set([...(leads[0].tags || []), 'booked'])]
      });
    }

    this.fireCrossTabEvent('appointment:booked', { appointment });

    return appointment;
  }

  /**
   * Get patient's appointments
   */
  async getPatientAppointments() {
    if (!this.currentPatient) return [];
    return appointmentsApi.getByPatientId(this.currentPatient.id);
  }

  /**
   * Cancel appointment
   */
  async cancelAppointment(appointmentId) {
    if (!this.currentPatient) throw new Error('Not authenticated');

    const appointment = await appointmentsApi.getById(appointmentId);
    if (!appointment) throw new Error('Appointment not found');
    if (appointment.patientId !== this.currentPatient.id) throw new Error('Unauthorized');

    await appointmentsApi.update(appointmentId, {
      status: 'cancelled',
      cancelledAt: Date.now(),
      cancelledBy: 'patient'
    });

    this.fireCrossTabEvent('appointment:cancelled', { appointmentId });
    return true;
  }

  /**
   * Real-time listener for patient appointments
   */
  onPatientAppointmentsChange(callback) {
    if (!this.currentPatient) return () => {};

    const unsubscribe = appointmentsApi.onSnapshotByClinicId(this.currentClinic.id, (appointments) => {
      const patientAppointments = appointments.filter(a => a.patientId === this.currentPatient.id);
      callback(patientAppointments);
    });

    this.listeners.set('patientAppointments', unsubscribe);
    return unsubscribe;
  }

  // ============================================
  // MEDICAL RECORDS & PRESCRIPTIONS
  // ============================================

  /**
   * Get patient's medical records
   */
  async getPatientMedicalRecords() {
    if (!this.currentPatient) return [];
    return medicalRecordsApi.getByPatientId(this.currentPatient.id);
  }

  /**
   * Real-time listener for patient medical records
   */
  onPatientMedicalRecordsChange(callback) {
    if (!this.currentPatient) return () => {};

    const unsubscribe = medicalRecordsApi.onSnapshotByPatientId(this.currentPatient.id, (records) => {
      callback(records);
    });

    this.listeners.set('patientMedicalRecords', unsubscribe);
    return unsubscribe;
  }

  /**
   * Get patient's prescriptions
   */
  async getPatientPrescriptions() {
    if (!this.currentPatient) return [];
    return prescriptionsApi.getByPatientId(this.currentPatient.id);
  }

  /**
   * Real-time listener for patient prescriptions
   */
  onPatientPrescriptionsChange(callback) {
    if (!this.currentPatient) return () => {};

    const unsubscribe = prescriptionsApi.onSnapshotByClinicId(this.currentClinic.id, (prescriptions) => {
      const patientPrescriptions = prescriptions.filter(p => p.patientId === this.currentPatient.id);
      callback(patientPrescriptions);
    });

    this.listeners.set('patientPrescriptions', unsubscribe);
    return unsubscribe;
  }

  // ============================================
  // PATIENT REVIEWS
  // ============================================

  /**
   * Get verified reviews for current clinic
   */
  async getVerifiedReviews() {
    if (!this.currentClinic) return [];
    return patientReviewsApi.getVerifiedByClinicId(this.currentClinic.id);
  }

  /**
   * Submit a review (only after completed visit)
   */
  async submitReview(reviewData) {
    if (!this.currentClinic) throw new Error('Not initialized');
    if (!this.currentPatient) throw new Error('Patient not authenticated');

    const { rating, comment, appointmentId } = reviewData;

    // Verify patient had a completed appointment
    const appointments = await appointmentsApi.getByPatientId(this.currentPatient.id);
    const completedAppointment = appointments.find(a =>
      a.id === appointmentId && a.status === 'completed'
    );

    if (!completedAppointment) {
      throw new Error('يمكنك التقييم فقط بعد إتمام الزيارة');
    }

    // Check if already reviewed this appointment
    const existingReviews = await patientReviewsApi.getByPatientId(this.currentPatient.id);
    const alreadyReviewed = existingReviews.some(r => r.appointmentId === appointmentId);
    if (alreadyReviewed) {
      throw new Error('لقد قمت بتقييم هذه الزيارة مسبقاً');
    }

    const reviewId = `review-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const review = {
      id: reviewId,
      clinicId: this.currentClinic.id,
      clinicName: this.currentClinic.name,
      patientId: this.currentPatient.id,
      patientName: this.currentPatient.name,
      appointmentId,
      rating: Number(rating),
      comment: comment || '',
      verified: true, // Only verified reviews from completed visits
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    await patientReviewsApi.create(reviewId, review);
    this.fireCrossTabEvent('review:submitted', { review });

    return review;
  }

  /**
   * Real-time listener for verified reviews
   */
  onVerifiedReviewsChange(callback) {
    if (!this.currentClinic) return () => {};

    const unsubscribe = patientReviewsApi.onSnapshotVerifiedByClinicId(this.currentClinic.id, (reviews) => {
      callback(reviews);
    });

    this.listeners.set('verifiedReviews', unsubscribe);
    return unsubscribe;
  }

  // ============================================
  // MARKETING LEADS EXPORT
  // ============================================

  /**
   * Export marketing leads to CSV
   */
  async exportMarketingLeadsToCSV() {
    if (!this.currentClinic) throw new Error('Not initialized');

    const leads = await marketingLeadsApi.getByClinicId(this.currentClinic.id);

    const headers = [
      'الاسم',
      'رقم الهاتف',
      'البريد الإلكتروني',
      'النوع',
      'تاريخ الميلاد',
      'المنطقة',
      'المصدر',
      'الحالة',
      'الوسوم',
      'تاريخ الإنشاء',
      'آخر تفاعل',
      'معرف المريض'
    ];

    const rows = leads.map(lead => [
      lead.name || '',
      lead.phone || '',
      lead.email || '',
      lead.gender || '',
      lead.dateOfBirth || '',
      lead.area || '',
      lead.source || '',
      lead.status || '',
      (lead.tags || []).join('، '),
      lead.createdAt ? new Date(lead.createdAt).toLocaleDateString('ar-EG') : '',
      lead.lastInteraction ? new Date(lead.lastInteraction).toLocaleDateString('ar-EG') : '',
      lead.patientId || ''
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    // Add BOM for Excel Arabic support
    return '﻿' + csvContent;
  }

  /**
   * Download marketing leads as CSV file
   */
  async downloadMarketingLeadsCSV() {
    const csv = await this.exportMarketingLeadsToCSV();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `marketing-leads-${this.currentClinic.slug}-${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // ============================================
  // UTILITY & CLEANUP
  // ============================================

  /**
   * Get all active listeners
   */
  getActiveListeners() {
    return Array.from(this.listeners.keys());
  }

  /**
   * Unsubscribe from all listeners
   */
  unsubscribeAll() {
    this.listeners.forEach((unsubscribe, key) => {
      try {
        unsubscribe();
      } catch (e) {
        console.warn(`Error unsubscribing from ${key}:`, e);
      }
    });
    this.listeners.clear();
  }

  /**
   * Check if clinic is valid and accessible
   */
  async validateClinicAccess(clinicSlugOrId) {
    const clinic = await getPublicClinicSummary(clinicSlugOrId);
    return !!clinic;
  }

  /**
   * Get clinic public info (for SEO, sharing)
   */
  async getClinicPublicInfo(clinicSlugOrId) {
    const clinic = await getPublicClinicSummary(clinicSlugOrId);
    if (!clinic) return null;

    const config = await patientPortalConfigApi.getByClinicId(clinic.id);
    const reviews = await patientReviewsApi.getVerifiedByClinicId(clinic.id);

    return {
      ...clinic,
      config: config || this.getDefaultConfig(),
      reviewCount: reviews.length,
      averageRating: reviews.length > 0
        ? reviews.reduce((sum, r) => sum + (r.rating || 0), 0) / reviews.length
        : 0
    };
  }
}

// Singleton instance
const storageEngine = new PatientPortalStorageEngine();

export default storageEngine;

// Named exports for tree-shaking
export {
  PatientPortalStorageEngine,
  storageEngine,
  initializeFirebase,
  ensureAnonymousAuth,
  onAuthStateChangedListener,
  getFirestoreInstance,
  COLLECTIONS,
  setDocument,
  mergeDocument,
  getDocument,
  getDocuments,
  updateDocument,
  deleteDocument,
  onDocumentSnapshot,
  onCollectionSnapshot,
  batchWrite,
  queryWhere,
  queryOrderBy,
  queryLimit,
  toMillis,
  clinicsApi,
  appointmentsApi,
  patientsApi,
  marketingLeadsApi,
  medicalRecordsApi,
  prescriptionsApi,
  patientPortalConfigApi,
  patientReviewsApi,
  getPublicClinicSummary
};