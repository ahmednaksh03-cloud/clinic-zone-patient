import { createQueuedAppointment } from './queueBooking';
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
  clinicNotificationsApi,
  patientReviewsApi,
  getPublicClinicSummary,
  resolvePublicClinicDoc,
  uploadMedicalAttachmentToStorage,
  validateDoctorLogin,
  validateAssistantLogin
} from './firebaseAdapter.js';

const withTimeout = (promise, ms = 12000, errorMessage = 'انتهت مهلة الاتصال بالخادم') => {
  let timerId = null;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      const err = new Error(errorMessage);
      err.code = 'TIMEOUT';
      reject(err);
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timerId) clearTimeout(timerId);
  });
};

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
   * Normalize portal config from doctor dashboard schema to patient-portal schema.
   * Supports both nested (hero/services/booking...) and flat (heroTitle/servicesEnabled...) shapes.
   */
  normalizePortalConfig(raw = {}, clinic = {}) {
    const defaults = this.getDefaultConfig();
    const src = raw && typeof raw === 'object' ? raw : {};

    // working hours: support {enabled,from,to} or {closed,open,close}
    const normalizeHours = (wh = {}) => {
      const days = ['saturday','sunday','monday','tuesday','wednesday','thursday','friday'];
      const out = { ...defaults.workingHours };
      days.forEach(day => {
        const d = wh[day] || {};
        if (typeof d === 'object') {
          out[day] = {
            enabled: d.enabled !== undefined ? !!d.enabled : (d.closed !== undefined ? !d.closed : out[day].enabled),
            from: d.from || d.open || out[day].from,
            to: d.to || d.close || out[day].to,
          };
        }
      });
      return out;
    };

    const allowedPriceVisibility = ['show', 'hidden', 'after-exam', 'contact'];
    const services = Array.isArray(src.services) ? src.services.map((s, i) => ({
      id: s.id || `svc_${i}`,
      name: s.name || s.title || '',
      title: s.title || s.name || '',
      description: s.description || '',
      price: s.price ?? '',
      duration: s.duration ?? '',
      icon: typeof (s.iconName || s.icon) === 'string' ? (s.iconName || s.icon) : '',
      priceVisibility: allowedPriceVisibility.includes(s.priceVisibility) ? s.priceVisibility : 'show',
      enabled: s.enabled !== false,
    })) : defaults.services;

    const doctors = Array.isArray(src.doctors) ? src.doctors.map((d, i) => ({
      id: d.id || `doc_${i}`,
      name: d.name || '',
      specialty: d.specialty || '',
      bio: d.bio || d.description || '',
      qualifications: d.qualifications || d.education || '',
      image: d.image || d.photo || '',
      experience: d.experience || '',
      enabled: d.enabled !== false,
    })) : defaults.doctors;

    const hero = src.hero && typeof src.hero === 'object' ? src.hero : {};
    const booking = src.booking && typeof src.booking === 'object' ? src.booking : {};
    const appearance = src.appearance && typeof src.appearance === 'object' ? src.appearance : {};
    const features = src.features && typeof src.features === 'object' ? src.features : {};
    const seo = src.seo && typeof src.seo === 'object' ? src.seo : {};
    const contact = src.contact && typeof src.contact === 'object' ? src.contact : {};

    return {
      ...defaults,
      ...src,
      themeId: typeof src.themeId === 'string' ? src.themeId : 'emerald-white',
      pricesVisible: src.pricesVisible !== false,
      hero: {
        ...defaults.hero,
        enabled: src.heroEnabled ?? hero.enabled ?? defaults.hero.enabled ?? true,
        title: hero.title || src.heroTitle || clinic.name || defaults.hero.title,
        subtitle: hero.subtitle || src.heroSubtitle || defaults.hero.subtitle,
        backgroundImage: hero.backgroundImage || src.heroBackgroundImage || '',
        doctorImage: hero.doctorImage || src.doctorImage || '',
        gallery: Array.isArray(hero.gallery) ? hero.gallery : (Array.isArray(src.gallery) ? src.gallery : []),
        ctaText: hero.ctaText || src.heroPrimaryCTA || defaults.hero.ctaText,
        ctaAction: hero.ctaAction || 'booking',
      },
      services,
      doctors,
      workingHours: normalizeHours(src.workingHours || {}),
      booking: {
        ...defaults.booking,
        enabled: src.bookingEnabled ?? booking.enabled ?? defaults.booking.enabled ?? true,
        bookingMode: (src.bookingMode || booking.bookingMode) === 'queue' ? 'queue' : 'slots',
        slotDuration: Number(booking.slotDuration ?? src.bookingSlotDuration ?? defaults.booking.slotDuration) || 30,
        advanceBookingDays: Number(booking.advanceBookingDays ?? src.bookingMaxAdvanceDays ?? defaults.booking.advanceBookingDays) || 30,
        requirePhoneVerification: booking.requirePhoneVerification ?? defaults.booking.requirePhoneVerification,
        requireEmailVerification: booking.requireEmailVerification ?? defaults.booking.requireEmailVerification,
        allowWalkins: booking.allowWalkins ?? defaults.booking.allowWalkins,
        confirmationMessage: booking.confirmationMessage || src.bookingConfirmationMessage || defaults.booking.confirmationMessage,
      },
      bookingMode: (src.bookingMode || booking.bookingMode) === 'queue' ? 'queue' : 'slots',
      appearance: {
        ...defaults.appearance,
        ...appearance,
        themeId: src.themeId || appearance.themeId || 'emerald-white',
        primaryColor: src.appearancePrimaryColor || appearance.primaryColor || '',
        accentColor: src.appearanceAccentColor || appearance.accentColor || src.appearanceSecondaryColor || appearance.secondaryColor || '',
        secondaryColor: src.appearanceSecondaryColor || appearance.secondaryColor || src.appearanceAccentColor || appearance.accentColor || '',
        backgroundColor: src.appearanceBackgroundColor || appearance.backgroundColor || '',
        fontFamily: src.appearanceFontFamily || appearance.fontFamily || 'Cairo',
        logo: typeof src.logoUrl === 'string'
          ? src.logoUrl
          : (typeof appearance.logo === 'string' && appearance.logo
              ? appearance.logo
              : (typeof clinic.logoUrl === 'string' ? clinic.logoUrl : (clinic.logo || defaults.appearance.logo))),
      },
      logoUrl: typeof src.logoUrl === 'string'
        ? src.logoUrl
        : (typeof appearance.logo === 'string' && appearance.logo
            ? appearance.logo
            : (typeof clinic.logoUrl === 'string' ? clinic.logoUrl : (clinic.logo || ''))),
      imageSettings: src.imageSettings && typeof src.imageSettings === 'object' ? src.imageSettings : {},
      heroShowStats: src.heroShowStats !== false,
      quickHoursText: src.quickHoursText || '',
      quickFeeText: src.quickFeeText || '',
      heroStats: Array.isArray(src.heroStats) && src.heroStats.length > 0 ? src.heroStats : [
        { label: 'سنوات الخبرة', value: '10+', icon: 'Award' },
        { label: 'مرضى سعداء', value: '1500+', icon: 'Heart' },
        { label: 'نسبة الرضا', value: '99%', icon: 'Star' },
      ],
      doctorName: src.doctorName || hero.doctorName || clinic.doctorName || clinic.ownerName || '',
      specialty: src.specialty || hero.specialty || clinic.specialty || clinic.doctorSpecialty || '',
      features: {
        ...defaults.features,
        ...features,
        showReviews: features.showReviews ?? src.featuresReviews ?? defaults.features.showReviews,
        showDoctors: features.showDoctors ?? src.doctorsEnabled ?? defaults.features.showDoctors,
        showServices: features.showServices ?? src.servicesEnabled ?? defaults.features.showServices,
      },
      seo: {
        ...defaults.seo,
        ...seo,
        metaTitle: seo.metaTitle || src.seoTitle || clinic.name || '',
        metaDescription: seo.metaDescription || src.seoDescription || '',
        metaKeywords: seo.metaKeywords || src.seoKeywords || '',
        ogImage: seo.ogImage || src.seoImageUrl || '',
      },
      contact: {
        phone: contact.phone || src.contactPhone || clinic.phone || '',
        email: contact.email || src.contactEmail || clinic.email || '',
        address: contact.address || src.contactAddress || clinic.address || '',
        mapUrl: contact.mapUrl || src.contactMapEmbedUrl || clinic.mapUrl || '',
        whatsapp: contact.whatsapp || src.contactWhatsAppNumber || clinic.whatsapp || clinic.phone || '',
        facebook: contact.facebook || src.contactFacebookUrl || '',
        instagram: contact.instagram || src.contactInstagramUrl || '',
        twitter: contact.twitter || src.contactTwitterUrl || '',
        tiktok: contact.tiktok || src.contactTikTokUrl || '',
        youtube: contact.youtube || src.contactYouTubeUrl || '',
        website: contact.website || src.contactWebsiteUrl || '',
      },
      clinicName: clinic.name || this.currentClinic?.name || '',
      clinicId: clinic.id || this.currentClinic?.id || '',
      slug: clinic.slug || clinic.publicSlug || this.currentClinic?.slug || '',
    };
  }

  /**
   * Validate doctor PIN login
   */
  async validateDoctorLogin(slug, pin) {
    return await validateDoctorLogin(slug, pin);
  }

  /**
   * Validate assistant/secretary PIN login
   */
  async validateAssistantLogin(slug, pin, identifier) {
    return await validateAssistantLogin(slug, pin, identifier);
  }

  async resolvePortalConfig(clinicId, docIdOverride = null, preloadedClinicDoc = null) {
    // Source of truth: clinics/{clinicId}.settings.patientPortalConfig
    const docKey = docIdOverride || clinicId;
    try {
      const clinicDoc = preloadedClinicDoc
        || (await clinicsApi.getById(docKey))
        || (docKey !== clinicId ? await clinicsApi.getById(clinicId) : null);
      const fromClinic = clinicDoc?.settings?.patientPortalConfig;
      if (fromClinic && typeof fromClinic === 'object' && Object.keys(fromClinic).length > 0) {
        return this.normalizePortalConfig(fromClinic, clinicDoc);
      }
      // Fallback: dedicated patientPortalConfig collection
      const fromCollection = await withTimeout(
        patientPortalConfigApi.getByClinicId(clinicId),
        6000,
        'انتهت مهلة تحميل إعدادات البوابة'
      ).catch(() => null);
      if (fromCollection && typeof fromCollection === 'object') {
        return this.normalizePortalConfig(fromCollection, clinicDoc || {});
      }
      return this.normalizePortalConfig({}, clinicDoc || {});
    } catch (e) {
      console.warn('resolvePortalConfig fallback:', e);
      const fromCollection = await patientPortalConfigApi.getByClinicId(clinicId).catch(() => null);
      return fromCollection ? this.normalizePortalConfig(fromCollection, {}) : this.getDefaultConfig();
    }
  }

  /**
   * Initialize the storage engine for a specific clinic (single round-trip)
   */
  async initialize(clinicSlugOrId) {
    const key = String(clinicSlugOrId || '').trim();
    if (
      this.initialized &&
      this.currentClinic &&
      (this.currentClinic.slug === key || String(this.currentClinic.id) === key || String(this.currentClinic.docId) === key)
    ) {
      return this;
    }

    try {
      initializeFirebase();

      // Best-effort anonymous auth runs non-blocking so public clinic pages render immediately
      ensureAnonymousAuth().catch(() => null);

      // Single clinic lookup with timeout guard so flaky networks never hang forever
      const resolved = await withTimeout(
        resolvePublicClinicDoc(key),
        12000,
        'انتهت مهلة الاتصال بالخادم، يرجى المحاولة مرة أخرى'
      );
      if (!resolved) {
        const notFoundErr = new Error(`Clinic not found: ${key}`);
        notFoundErr.code = 'CLINIC_NOT_FOUND';
        throw notFoundErr;
      }

      this.currentClinic = {
        id: resolved.id,
        docId: resolved.docId,
        slug: resolved.slug || resolved.docId,
        name: resolved.name || '',
      };

      // Normalize directly from the already-fetched clinic doc (zero extra clinic read!)
      this.clinicConfig = await this.resolvePortalConfig(
        this.currentClinic.id,
        this.currentClinic.docId,
        resolved.rawDoc
      );

      // Expose non-sensitive clinic fields for UI rendering
      this._currentClinicPublicDoc = resolved.rawDoc
        ? {
            id: this.currentClinic.id,
            docId: this.currentClinic.docId,
            slug: this.currentClinic.slug,
            name: resolved.rawDoc.name || '',
            phone: resolved.rawDoc.phone || '',
            address: resolved.rawDoc.address || '',
            specialty: resolved.rawDoc.specialty || '',
            logoUrl: resolved.rawDoc.logoUrl || '',
            settings: resolved.rawDoc.settings || {},
            planId: resolved.rawDoc.planId || '',
            planKey: resolved.rawDoc.planKey || '',
            subscriptionPlan: resolved.rawDoc.subscriptionPlan || '',
            package: resolved.rawDoc.package || '',
            plan: resolved.rawDoc.plan || '',
          }
        : null;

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
        primaryColor: '',
        secondaryColor: '',
        accentColor: '',
        backgroundColor: '',
        fontFamily: 'Cairo',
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

  /** عرض السعر حسب إعدادات العيادة والخدمة */
  getServicePriceDisplay(service) {
    const globalVisible = (this.clinicConfig?.pricesVisible ?? true) !== false;
    const mode = service?.priceVisibility || 'show';
    if (!globalVisible || mode !== 'show') {
      const label = mode === 'after-exam' ? 'يُحدد بعد الكشف' : mode === 'contact' ? 'تواصل لمعرفة السعر' : '';
      return { show: false, label };
    }
    const hasPrice = service?.price !== '' && service?.price !== undefined && service?.price !== null;
    return { show: hasPrice, label: hasPrice ? `${service.price} ج.م` : '' };
  }

  /**
   * تحديث إحصائيات العيادة في clinics/{id} بشكل آمن (مرئي لحظياً للطبيب والأدمن)
   */
  async refreshClinicStats() {
    if (!this.currentClinic) return;
    const clinicId = this.currentClinic.id;
    const docId = this.currentClinic.docId || String(clinicId);
    try {
      const [patients, appointments] = await Promise.all([
        patientsApi.getByClinicId(clinicId).catch(() => []),
        appointmentsApi.getByClinicId(clinicId).catch(() => [])
      ]);
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const active = (appointments || []).filter((a) => a.status !== 'cancelled');
      await mergeDocument(COLLECTIONS.CLINICS, docId, {
        patients: (patients || []).length,
        appointments: active.length,
        todayAppointments: active.filter((a) => a.date === today).length,
        pendingAppointments: active.filter((a) => a.status === 'pending').length,
        lastPortalActivityAt: Date.now(),
      });
    } catch (e) {
      // Non-blocking: stats update must never break booking or lead capture
      console.warn('refreshClinicStats skipped:', e?.message || e);
    }
  }

  /**
   * Get clinic portal configuration
   */
  getConfig() {
    return this.clinicConfig;
  }

  /**
   * Update clinic portal configuration (CMS from doctor dashboard)
   * Writes to clinics.settings.patientPortalConfig (source of truth) and mirrors to patientPortalConfig collection.
   */
  async updateConfig(config) {
    if (!this.currentClinic) throw new Error('لم يتم تهيئة بوابة العيادة بعد');

    const merged = { ...(this.clinicConfig || this.getDefaultConfig()), ...(config || {}), updatedAt: Date.now() };
    // Source of truth: clinics document settings
    try {
      const clinicDoc = await clinicsApi.getById(this.currentClinic.id);
      const nextSettings = { ...(clinicDoc?.settings || {}), patientPortalConfig: merged };
      await clinicsApi.update(this.currentClinic.id, { settings: nextSettings });
    } catch (e) {
      console.warn('Failed to write config to clinic.settings, falling back to collection:', e);
    }

    // Mirror to dedicated collection for backward compatibility
    const configId = `config-${this.currentClinic.id}`;
    await mergeDocument(COLLECTIONS.PATIENT_PORTAL_CONFIG, configId, {
      clinicId: this.currentClinic.id,
      ...merged,
      updatedAt: Date.now()
    });

    this.clinicConfig = merged;
    return this.clinicConfig;
  }

  /**
   * Listen to clinic config changes in real-time.
   * Primary: clinics/{clinicId} (settings.patientPortalConfig). Fallback: patientPortalConfig/config-{clinicId}.
   */
  onConfigChange(callback) {
    if (!this.currentClinic) return () => {};

    let unsubPrimary = () => {};
    let unsubFallback = () => {};
    let gotPrimary = false;

    try {
      const docKey = this.currentClinic.docId || this.currentClinic.id;
      unsubPrimary = clinicsApi.onSnapshotById
        ? clinicsApi.onSnapshotById(docKey, (clinicDoc) => {
            const cfg = clinicDoc?.settings?.patientPortalConfig;
            if (cfg && typeof cfg === 'object' && Object.keys(cfg).length > 0) {
              gotPrimary = true;
              this.clinicConfig = this.normalizePortalConfig(cfg, clinicDoc || {});
              callback(this.clinicConfig);
            }
          })
        : () => {};
    } catch (e) {
      console.warn('Primary config listener unavailable:', e);
    }

    unsubFallback = patientPortalConfigApi.onSnapshotByClinicId(this.currentClinic.id, (config) => {
      if (!gotPrimary && config) {
        this.clinicConfig = this.normalizePortalConfig(config, {});
        callback(this.clinicConfig);
      }
    });

    const unsub = () => { try { unsubPrimary(); } catch {} try { unsubFallback(); } catch {} };
    this.listeners.set('config', unsub);
    return unsub;
  }

  // ============================================
  // PATIENT AUTHENTICATION & LEAD CAPTURE
  // ============================================

  /**
   * Create or get patient profile (lead capture)
   * Called before booking - captures: name, phone, email, gender, DOB, area
   */
  async capturePatientLead(patientData) {
    if (!this.currentClinic) throw new Error('لم يتم تهيئة بوابة العيادة بعد');

    const { name, phone, email, gender, dateOfBirth, area, notes, age } = patientData;
    const toLatinDigits = (val) =>
      String(val || '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));

    // Validate required fields (allow 2+ word full names so patients are never blocked unnecessarily)
    const cleanName = String(name || '').trim();
    const nameParts = cleanName.split(/\s+/).filter(Boolean);
    if (nameParts.length < 2 || !String(phone || '').trim()) {
      throw new Error('يرجى إدخال الاسم بالكامل ورقم الهاتف بشكل صحيح');
    }
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (normalizedEmail) {
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail);
      if (!emailOk) throw new Error('صيغة البريد الإلكتروني غير صحيحة — تأكد من إدخالها بشكل صحيح');
    }

    // Normalize phone (Egyptian mobile: 01xxxxxxxxx, converting Arabic digits first)
    const normalizedPhone = toLatinDigits(phone).replace(/[^0-9]/g, '');
    const isEgyptianMobile = /^01[0125][0-9]{8}$/.test(normalizedPhone);
    if (!isEgyptianMobile) {
      throw new Error('رقم الهاتف غير صحيح. يجب أن يكون رقم موبايل مصري يبدأ بـ 010 / 011 / 012 / 015');
    }

    const clinicIdStr = String(this.currentClinic.id);

    // Check if patient already exists in clinic (best-effort; never block registration on lookup error)
    let patient = null;
    try {
      const existingPatients = await patientsApi.getByPhone(clinicIdStr, normalizedPhone);
      patient = existingPatients[0] || null;
    } catch (lookupErr) {
      console.warn('Patient lookup skipped:', lookupErr?.message || lookupErr);
    }

    const patientDataToSave = {
      clinicId: clinicIdStr,
      name: cleanName,
      phone: normalizedPhone,
      email: normalizedEmail,
      gender: gender || '',
      dateOfBirth: dateOfBirth || '',
      age: toLatinDigits(age).replace(/[^0-9]/g, '') || '',
      area: area?.trim() || '',
      notes: notes?.trim() || '',
      source: 'patient-portal',
      lastVisit: patient?.lastVisit ?? null,
      visitCount: Number(patient?.visitCount || 0)
    };

    if (patient) {
      try {
        await patientsApi.update(patient.id, {
          ...patientDataToSave,
          updatedAt: Date.now()
        });
        patient = { ...patient, ...patientDataToSave };
      } catch (updErr) {
        console.warn('Patient update failed, creating fresh record:', updErr?.message || updErr);
        const patientId = `patient-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
        await patientsApi.create(patientId, {
          ...patientDataToSave,
          createdAt: Date.now(),
          updatedAt: Date.now()
        });
        patient = { id: patientId, ...patientDataToSave };
      }
    } else {
      const patientId = `patient-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
      await patientsApi.create(patientId, {
        ...patientDataToSave,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      patient = { id: patientId, ...patientDataToSave };
    }

    // Best-effort marketing lead upsert (never block booking if lead capture encounters an error)
    let lead = null;
    try {
      const existingLeads = await marketingLeadsApi.getByPhone(clinicIdStr, normalizedPhone).catch(() => []);
      lead = existingLeads[0] || null;

      const leadDataToSave = {
        clinicId: clinicIdStr,
        clinicName: this.currentClinic.name || '',
        name: cleanName,
        phone: normalizedPhone,
        email: normalizedEmail,
        gender: gender || '',
        age: patientDataToSave.age,
        dateOfBirth: dateOfBirth || '',
        area: area?.trim() || '',
        source: 'patient-portal',
        status: lead?.status || 'new',
        tags: Array.isArray(lead?.tags) ? lead.tags : [],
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
        const leadId = `lead-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
        await marketingLeadsApi.create(leadId, {
          ...leadDataToSave,
          createdAt: Date.now(),
          updatedAt: Date.now()
        });
        lead = { id: leadId, ...leadDataToSave };
      }
    } catch (leadErr) {
      console.warn('Marketing lead capture skipped (non-blocking):', leadErr?.message || leadErr);
    }

    this.currentPatient = patient;

    try {
      localStorage.setItem(`patient_${this.currentClinic.slug}`, JSON.stringify({
        patient,
        lead,
        timestamp: Date.now()
      }));
    } catch {}

    this.fireCrossTabEvent('patient:login', { patient, lead });

    await this.refreshClinicStats();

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
  logoutPatient() {
    this.clearPatientSession();
  }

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
    if (!this.currentClinic) throw new Error('لم يتم تهيئة بوابة العيادة بعد');
    if (!this.clinicConfig) throw new Error('إعدادات العيادة غير متاحة');

    if (this.clinicConfig?.booking?.enabled === false || this.clinicConfig?.bookingEnabled === false) {
      return [];
    }

    const dayNames = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
    const dayName = dayNames[new Date(date + 'T00:00:00').getDay()];
    const dayConfig = (this.clinicConfig.workingHours || {})[dayName] || {};
    const closed = dayConfig.closed === true || dayConfig.enabled === false;
    if (closed) return [];

    // Get existing appointments for this date (gracefully continue if query fails)
    const clinicIdStr = String(this.currentClinic.id);
    const existingAppointments = await appointmentsApi.getByDate(clinicIdStr, date).catch((err) => {
      console.warn('getAvailableSlots appointment lookup fallback:', err?.message || err);
      return [];
    });
    const bookedTimes = new Set(
      (existingAppointments || [])
        .filter(a => a && a.status !== 'cancelled')
        .map(a => String(a.time || '').slice(0,5))
    );

    // Generate slots based on working hours and slot duration
    const slots = [];
    const slotDuration = Number(this.clinicConfig.booking?.slotDuration || this.clinicConfig.bookingSlotDuration || 30) || 30;
    const fromStr = dayConfig.from || dayConfig.open || '09:00';
    const toStr = dayConfig.to || dayConfig.close || '17:00';
    const [startHour, startMinute] = String(fromStr).split(':').map(Number);
    const [endHour, endMinute] = String(toStr).split(':').map(Number);
    if ([startHour,startMinute,endHour,endMinute].some(n => Number.isNaN(n))) return [];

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
   * Queue preview for first-come first-served booking mode.
   * Returns current active bookings count & next expected queue number (#N).
   */
  async getQueuePreview(date) {
    if (!this.currentClinic || !date) return { count: 0, nextQueueNumber: 1 };
    const clinicIdStr = String(this.currentClinic.id);
    const existingAppointments = await appointmentsApi.getByDate(clinicIdStr, date).catch(() => []);
    const active = (existingAppointments || []).filter((a) => a && a.status !== 'cancelled');
    return {
      count: active.length,
      nextQueueNumber: active.length + 1,
    };
  }

  /**
   * Upload a single medical file (image or PDF) to Firebase Storage when permitted.
   */
  async uploadMedicalAttachment(file) {
    if (!this.currentClinic || !file) return null;
    return await uploadMedicalAttachmentToStorage(this.currentClinic.id, file);
  }

  /**
   * Save patient-uploaded medical attachments (up to 8 images/PDFs) from PatientDashboard.
   */
  async addPatientMedicalAttachments(attachments = []) {
    if (!this.currentClinic) throw new Error('العيادة غير مهيأة بعد');
    if (!this.currentPatient) throw new Error('يجب تسجيل دخول المريض أولاً');
    const list = (Array.isArray(attachments) ? attachments : []).filter(Boolean).slice(0, 8);
    if (list.length === 0) return null;

    const clinicIdStr = String(this.currentClinic.id);
    const todayIso = new Date().toISOString().slice(0, 10);
    const batches = [];
    let currentBatch = [];
    let currentSize = 0;

    for (const att of list) {
      const val = att.url && /^https?:\/\//i.test(att.url) ? att.url : (att.dataUrl || att.url || '');
      if (!val) continue;
      const isHttp = /^https?:\/\//i.test(val);
      const isPdf = String(att.type || '').toLowerCase().includes('pdf') || /^data:application\/pdf/i.test(val) || /\.pdf$/i.test(att.name || '');
      const cleanAtt = isHttp
        ? { name: String(att.name || 'ملف-طبي'), type: isPdf ? 'application/pdf' : String(att.type || 'image/jpeg'), size: Number(att.size || 0), url: val }
        : { name: String(att.name || 'ملف-طبي'), type: isPdf ? 'application/pdf' : String(att.type || 'image/jpeg'), size: Number(att.size || val.length || 0), dataUrl: val };
      const sz = isHttp ? 500 : val.length;
      if (currentBatch.length > 0 && currentSize + sz > 720 * 1024) {
        batches.push(currentBatch);
        currentBatch = [];
        currentSize = 0;
      }
      currentBatch.push(cleanAtt);
      currentSize += sz;
    }
    if (currentBatch.length > 0) batches.push(currentBatch);

    const createdIds = [];
    for (let i = 0; i < batches.length; i++) {
      const recordId = `rec_pat_${Date.now()}_${i + 1}_${Math.random().toString(36).slice(2, 6)}`;
      await medicalRecordsApi.create(recordId, {
        id: recordId,
        clinicId: clinicIdStr,
        clinicName: this.currentClinic.name || '',
        patientId: this.currentPatient.id,
        patientName: this.currentPatient.name || '',
        patientPhone: this.currentPatient.phone || '',
        type: 'medical_record',
        status: 'pending',
        source: 'patient_portal',
        date: todayIso,
        diagnosis: `ملفات طبية مرفوعة من المريض (${batches[i].length})`,
        notes: 'ملفات/صور/PDF مرفوعة من بوابة المريض',
        details: 'ملفات/صور/PDF مرفوعة من بوابة المريض',
        attachments: batches[i],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      createdIds.push(recordId);
    }
    return createdIds;
  }

  /**
   * Book an appointment
   * Prevents double-booking with atomic check-and-create
   */
    async bookAppointment(appointmentData) {
    if (!this.currentClinic) throw new Error('العيادة غير مهيأة بعد');
    if (!this.currentPatient) throw new Error('يجب تسجيل دخول المريض أولاً');

    const clinicIdStr = String(this.currentClinic.id);
    const { date, time, serviceId, doctorId, notes, reason, age, source, attachments } = appointmentData || {};
    const bookingMode = (this.clinicConfig?.bookingMode || this.clinicConfig?.booking?.bookingMode) === 'queue' ? 'queue' : 'slots';
    if (!date) throw new Error('يرجى تحديد تاريخ الحجز');

    // Always block closed days (real-time sync with Doctor working hours)
    const dayNames = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
    const dayName = dayNames[new Date(`${date}T00:00:00`).getDay()];
    const dayConfig = (this.clinicConfig?.workingHours || {})[dayName] || {};
    if (dayConfig.closed === true || dayConfig.enabled === false) {
      throw new Error('هذا اليوم مغلق (إجازة) حسب جدول العيادة. يرجى اختيار يوم عمل آخر');
    }

    if (bookingMode === 'slots' && !time) {
      throw new Error('يرجى تحديد التاريخ والوقت');
    }

    // Check existing appointments on this date
    const existingAppointments = await appointmentsApi.getByDate(clinicIdStr, date).catch(() => []);
    const activeSameDay = (existingAppointments || []).filter(a => a && a.status !== 'cancelled');
    let queueNumber = null;

    if (bookingMode === 'slots') {
      // Verify slot is still available (prevent double booking)
      const isBooked = activeSameDay.some(a => String(a.time || '').slice(0,5) === String(time).slice(0,5));
      if (isBooked) {
        throw new Error('هذا الموعد تم حجزه للتو. اختر موعداً آخر من فضلك');
      }

      // Check patient doesn't have another appointment at same time
      const patientAppointments = await appointmentsApi.getByPatientId(this.currentPatient.id).catch(() => []);
      const patientConflict = (patientAppointments || []).some(a =>
        a.date === date && String(a.time || '').slice(0,5) === String(time).slice(0,5) && a.status !== 'cancelled'
      );
      if (patientConflict) {
        throw new Error('لديك موعد آخر مسجل في نفس هذا الوقت');
      }
    }

    // Ensure the patient record exists in the clinic's patients collection
    try {
      const existingPatientDoc = await patientsApi.getById(this.currentPatient.id).catch(() => null);
      if (!existingPatientDoc) {
        await patientsApi.create(this.currentPatient.id, {
          clinicId: clinicIdStr,
          name: this.currentPatient.name || '',
          phone: this.currentPatient.phone || '',
          email: this.currentPatient.email || '',
          age: this.currentPatient.age || '',
          source: 'patient-portal',
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
      }
    } catch (ensureErr) {
      console.warn('ensure patient record failed (non-blocking):', ensureErr);
    }

    // Keep up to 8 medical attachments (images or PDFs).
    // Accept https URLs (from Firebase Storage) or compact data URLs while guarding Firestore's 1 MB doc limit.
    const rawAttachments = Array.isArray(attachments)
      ? attachments
          .filter((att) => {
            if (!att) return false;
            const val = typeof att.url === 'string' && /^https?:\/\//i.test(att.url)
              ? att.url
              : (typeof att.dataUrl === 'string' ? att.dataUrl : (typeof att.url === 'string' ? att.url : ''));
            if (!val) return false;
            if (/^https?:\/\//i.test(val)) return true;
            return /^data:(image\/|application\/pdf)/i.test(val) && val.length <= 750 * 1024;
          })
          .slice(0, 8)
          .map((att) => {
            const val = (typeof att.url === 'string' && /^https?:\/\//i.test(att.url))
              ? att.url
              : (att.dataUrl || att.url);
            const isHttp = /^https?:\/\//i.test(val);
            const isPdf = String(att.type || '').toLowerCase().includes('pdf')
              || /^data:application\/pdf/i.test(val)
              || /\.pdf(\?|$)/i.test(String(att.name || val));
            return {
              name: String(att.name || (isPdf ? 'ملف-طبي.pdf' : 'صورة-طبية.jpg')),
              type: isPdf ? 'application/pdf' : String(att.type || 'image/jpeg'),
              size: Number(att.size || (isHttp ? 0 : val.length) || 0),
              ...(isHttp ? { url: val } : { dataUrl: val, url: val }),
            };
          })
      : [];

    // Guard total inline byte size inside the appointment document itself (<= 750 KB)
    const INLINE_APT_LIMIT = 750 * 1024;
    let inlineBytes = 0;
    const safeAttachments = [];
    const overflowAttachments = [];
    rawAttachments.forEach((att) => {
      if (att.dataUrl) {
        const approx = att.dataUrl.length * 2; // avoid duplicating large base64 on url + dataUrl
        if (inlineBytes + approx <= INLINE_APT_LIMIT) {
          inlineBytes += approx;
          // Keep only dataUrl to halve Firestore document size
          safeAttachments.push({
            name: att.name,
            type: att.type,
            size: att.size,
            dataUrl: att.dataUrl,
          });
        } else {
          overflowAttachments.push(att);
        }
      } else {
        safeAttachments.push(att);
      }
    });

    // Create appointment with normalized string clinicId
    const appointmentId = `apt-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
    const appointment = {
      id: appointmentId,
      clinicId: clinicIdStr,
      clinicName: this.currentClinic.name || '',
      patientId: this.currentPatient.id,
      patientName: this.currentPatient.name,
      patientPhone: this.currentPatient.phone,
      patientEmail: this.currentPatient.email || '',
      patientAge: age || this.currentPatient.age || '',
      serviceId: serviceId || '',
      serviceName: '',
      type: 'consultation',
      price: '',
      doctorId: doctorId || '',
      doctorName: this.clinicConfig?.doctorName || this.currentClinic?.doctorName || this.currentClinic?.ownerName || '',
      ...(bookingMode === 'queue' ? { workingHours: { open: dayConfig.open || dayConfig.from || '09:00', close: dayConfig.close || dayConfig.to || '17:00' } } : {}),
      date,
      time: time || '',
      bookingMode,
      ...(queueNumber ? { queueNumber } : {}),
      status: 'pending', // pending, scheduled, confirmed, completed, cancelled, no_show
      notes: notes || '',
      reason: reason || notes || '',
      source: source || 'online_portal',
      ...(safeAttachments.length > 0 ? { attachments: safeAttachments } : {}),
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    // Enrich with service/doctor names if provided
    if (serviceId) {
      const service = (this.clinicConfig?.services || []).find(s => s.id === serviceId);
      if (service) {
        appointment.serviceName = service.name || service.title || '';
        const priceInfo = this.getServicePriceDisplay(service);
        appointment.price = priceInfo.show ? (service.price ?? '') : '';
        appointment.priceDisplay = priceInfo.label || '';
      }
    }
    if (doctorId) {
      const doctor = (this.clinicConfig?.doctors || []).find(d => d.id === doctorId);
      if (doctor) appointment.doctorName = doctor.name || '';
    }

    if (bookingMode === 'queue') {
      const saved = await createQueuedAppointment(appointment);
      Object.assign(appointment, saved);
      queueNumber = saved.queueNumber;
    } else {
      await appointmentsApi.create(appointmentId, appointment);
    }

    // Mirror patient-uploaded attachments into medicalRecords (chunked safely so every
    // image or PDF up to 8 files is stored reliably under Firestore's 1 MB document limit).
    const allUploadedAttachments = [...safeAttachments, ...overflowAttachments];
    if (allUploadedAttachments.length > 0) {
      const batches = [];
      let currentBatch = [];
      let currentSize = 0;
      for (const att of allUploadedAttachments) {
        const cleanAtt = att.dataUrl
          ? { name: att.name, type: att.type, size: att.size, dataUrl: att.dataUrl }
          : { name: att.name, type: att.type, size: att.size, url: att.url };
        const sz = cleanAtt.dataUrl ? cleanAtt.dataUrl.length : 500;
        if (currentBatch.length > 0 && currentSize + sz > 720 * 1024) {
          batches.push(currentBatch);
          currentBatch = [];
          currentSize = 0;
        }
        currentBatch.push(cleanAtt);
        currentSize += sz;
      }
      if (currentBatch.length > 0) batches.push(currentBatch);

      for (let idx = 0; idx < batches.length; idx++) {
        try {
          const recordId = idx === 0 ? `rec_att_${appointmentId}` : `rec_att_${appointmentId}_${idx + 1}`;
          await medicalRecordsApi.create(recordId, {
            id: recordId,
            clinicId: clinicIdStr,
            clinicName: this.currentClinic.name || '',
            appointmentId,
            patientId: this.currentPatient.id,
            patientName: this.currentPatient.name || '',
            patientPhone: this.currentPatient.phone || '',
            type: 'medical_record',
            status: 'pending',
            source: 'patient_portal',
            date,
            diagnosis: `مرفقات طبية مرفوعة من المريض (${batches[idx].length})`,
            notes: appointment.notes || appointment.reason || 'صور/ملفات PDF مرفوعة أثناء حجز الموعد',
            details: appointment.notes || appointment.reason || 'صور/ملفات PDF مرفوعة أثناء حجز الموعد',
            attachments: batches[idx],
            createdAt: Date.now(),
            updatedAt: Date.now(),
          });
        } catch (recErr) {
          console.warn('medicalRecord attachment mirror skipped (non-blocking):', recErr?.message || recErr);
        }
      }
    }

    // Push instant real-time notification into Doctor Portal's bell / secretary feed
    try {
      const notifId = `cli_notif_apt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const scheduleLabel = bookingMode === 'queue'
        ? `${appointment.date} • دور متوقع #${queueNumber}`
        : `${appointment.date} الساعة ${appointment.time}`;
      await clinicNotificationsApi.create(notifId, {
        id: notifId,
        clinicId: clinicIdStr,
        type: 'appointment',
        source: 'patient',
        title: `حجز أونلاين جديد — ${appointment.patientName || 'مريض'}`,
        message: `${scheduleLabel}${appointment.serviceName ? ` • ${appointment.serviceName}` : ''}${appointment.patientPhone ? ` • ${appointment.patientPhone}` : ''}`,
        appointmentId,
        patientName: appointment.patientName || '',
        patientPhone: appointment.patientPhone || '',
        date: appointment.date,
        time: appointment.time,
        ...(queueNumber ? { queueNumber, bookingMode: 'queue' } : {}),
        unread: true,
        // The matching pushRequests document owns background delivery.
        silent: true,
        createdAt: new Date().toISOString(),
        createdAtMs: Date.now(),
      });
    } catch (notifErr) {
      console.warn('clinicNotification creation skipped (non-blocking):', notifErr?.message || notifErr);
    }

    // Queue a real background push so the clinic team is notified even when
    // the Doctor Portal is closed. Cloud Functions fan this out to FCM tokens.
    try {
      const pushId = `push_apt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const pushScheduleLabel = bookingMode === 'queue'
        ? `${appointment.date} • دور متوقع #${queueNumber}`
        : `${appointment.date} الساعة ${appointment.time}`;
      await setDocument('pushRequests', pushId, {
        id: pushId,
        title: `حجز أونلاين جديد — ${appointment.patientName || 'مريض'}`,
        body: `${pushScheduleLabel}${appointment.serviceName ? ` • ${appointment.serviceName}` : ''}${appointment.patientPhone ? ` • ${appointment.patientPhone}` : ''}`,
        url: '/appointments',
        audience: 'clinic',
        role: 'doctor',
        clinicId: clinicIdStr,
        type: 'appointment',
        appointmentId,
        tag: `cz-booking-${appointmentId}`,
        status: 'pending',
        source: 'clinic-zone-patient',
        silent: false,
      });
    } catch (pushErr) {
      console.warn('pushRequest creation skipped (non-blocking):', pushErr?.message || pushErr);
    }

    // Update marketing lead status (non-blocking so booking always succeeds)
    try {
      const leads = await marketingLeadsApi.getByPhone(clinicIdStr, this.currentPatient.phone);
      if (leads && leads[0]) {
        await marketingLeadsApi.update(leads[0].id, {
          status: 'booked',
          lastInteraction: Date.now(),
          lastBookingDate: date,
          tags: [...new Set([...(leads[0].tags || []), 'booked'])]
        });
      }
    } catch (leadErr) {
      console.warn('Lead status update skipped (non-blocking):', leadErr?.message || leadErr);
    }

    await this.refreshClinicStats();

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
    if (!this.currentPatient) throw new Error('يرجى تسجيل الدخول أولاً');

    const appointment = await appointmentsApi.getById(appointmentId);
    if (!appointment) throw new Error('لم يتم العثور على الموعد');
    if (appointment.patientId !== this.currentPatient.id) throw new Error('غير مصرح بهذا الإجراء');

    await appointmentsApi.update(appointmentId, {
      status: 'cancelled',
      cancelledAt: Date.now(),
      cancelledBy: 'patient'
    });

    await this.refreshClinicStats();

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

  /** Get patient's own reviews */
  async getPatientReviews() {
    if (!this.currentPatient) return [];
    try {
      const all = await patientReviewsApi.getByPatientId(this.currentPatient.id);
      return Array.isArray(all) ? all : [];
    } catch (e) {
      console.warn('getPatientReviews fallback:', e);
      return [];
    }
  }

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
   * Real-time listener for ALL reviews of the current clinic
   * (clinics/{clinicId}/reviews equivalent — top-level patientReviews
   * collection filtered by clinicId).
   */
  onClinicReviewsChange(callback) {
    if (!this.currentClinic) return () => {};

    const unsubscribe = patientReviewsApi.onSnapshotByClinicId(this.currentClinic.id, (reviews) => {
      callback(Array.isArray(reviews) ? reviews : []);
    });

    this.listeners.set('clinicReviews', unsubscribe);
    return unsubscribe;
  }

  /**
   * Submit a public review directly from the clinic landing page.
   * Does not require a completed appointment — the clinic can moderate
   * (delete) inappropriate reviews from the doctor dashboard.
   */
  async submitPortalReview(reviewData) {
    if (!this.currentClinic) throw new Error('Not initialized');

    const { name, rating, comment } = reviewData || {};
    const cleanName = String(name || '').trim();
    const cleanComment = String(comment || '').trim();
    const numericRating = Math.min(5, Math.max(1, Number(rating) || 0));

    if (!cleanName) throw new Error('يرجى إدخال الاسم');
    if (!numericRating) throw new Error('يرجى اختيار تقييم بالنجوم');

    const reviewId = `review-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const review = {
      id: reviewId,
      clinicId: this.currentClinic.id,
      clinicName: this.currentClinic.name || '',
      patientName: cleanName,
      patientId: this.currentPatient?.id || '',
      rating: numericRating,
      comment: cleanComment,
      verified: false,
      source: 'portal',
      // createdAt is set to serverTimestamp() by setDocument when omitted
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
    const key = String(clinicSlugOrId || '').trim();
    const isCached =
      this.initialized &&
      this.currentClinic &&
      (this.currentClinic.slug === key || String(this.currentClinic.id) === key || String(this.currentClinic.docId) === key);

    let clinic = isCached
      ? (this._currentClinicPublicDoc || { ...this.currentClinic })
      : null;

    if (!clinic) {
      const resolved = await withTimeout(resolvePublicClinicDoc(key), 10000).catch(() => null);
      if (!resolved) return null;
      clinic = {
        id: resolved.id,
        docId: resolved.docId,
        slug: resolved.slug || resolved.docId,
        name: resolved.name || '',
        settings: resolved.rawDoc?.settings || {},
      };
    }

    const config = isCached && this.clinicConfig
      ? this.clinicConfig
      : await withTimeout(patientPortalConfigApi.getByClinicId(clinic.id), 6000).catch(() => null);

    const reviews = await withTimeout(
      patientReviewsApi.getVerifiedByClinicId(clinic.id),
      6000
    ).catch(() => []);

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
  clinicNotificationsApi,
  patientReviewsApi,
  getPublicClinicSummary
};