import { useMemo } from 'react';
import { Sparkles, MapPin, Stethoscope, CalendarCheck, MousePointerClick, ArrowLeft } from 'lucide-react';
import {
  FEATURED_CLINIC_ADDON_ID,
  isAddonActivationActive,
  getBrandedClinicUrls,
} from '../config/standaloneAddons';
import { getPatientPortalUrl } from '../config/urls';

/**
 * «عيادات مميزة وشريكة على كلينيك زون»
 * Auto-lists clinics with an active featuredClinic add-on activation, with a
 * simple click/visit counter recorded by the host app via `onRecordClick`.
 */
export default function FeaturedClinicsSection({
  clinics = [],
  activations = [],
  stats = [],
  onRecordClick,
  variant = 'dark',
}) {
  const statsMap = useMemo(() => {
    const map = new Map();
    (Array.isArray(stats) ? stats : []).forEach(s => {
      map.set(String(s?.clinicId || s?.id), Number(s?.clicks || 0));
    });
    return map;
  }, [stats]);

  const featured = useMemo(() => {
    const clinicById = new Map();
    (Array.isArray(clinics) ? clinics : []).forEach(c => {
      clinicById.set(String(c.id), c);
      if (c.docId) clinicById.set(String(c.docId), c);
    });
    const activeByClinic = new Map();
    const brandedSlugByClinic = new Map();
    (Array.isArray(activations) ? activations : []).forEach(act => {
      const addonId = String(act?.addonId || act?.addonSlug || act?.id || '');
      const cid = String(act?.clinicId || '');
      if (!cid || !isAddonActivationActive(act)) return;
      if (addonId === 'brandedLink' && act.brandedSlug) {
        brandedSlugByClinic.set(cid, act.brandedSlug);
      }
      if (addonId !== FEATURED_CLINIC_ADDON_ID) return;
      const existing = activeByClinic.get(cid);
      if (!existing || Number(act.expiresAt || 0) > Number(existing.expiresAt || 0)) {
        activeByClinic.set(cid, act);
      }
    });
    return Array.from(activeByClinic.entries()).map(([cid, act]) => {
      const clinic = clinicById.get(cid);
      if (!clinic) return null;
      const effectiveBrandedSlug = brandedSlugByClinic.get(cid) || clinic.brandedSlug || '';
      const slug = String(effectiveBrandedSlug || clinic.slug || clinic.publicSlug || clinic.clinicCode || clinic.id || '');
      const branded = getBrandedClinicUrls(effectiveBrandedSlug);
      const bookingUrl = branded
        ? branded.bookingUrl
        : `${getPatientPortalUrl(slug)}/booking`;
      return {
        id: cid,
        activationId: act.id || `${FEATURED_CLINIC_ADDON_ID}_${cid}`,
        name: String(clinic.name || clinic.clinicName || 'عيادة').trim(),
        doctorName: String(clinic.doctorName || clinic.owner || clinic.ownerName || '').trim(),
        specialty: String(clinic.specialty || '').trim(),
        city: String(clinic.city || clinic.address || '').trim(),
        logoUrl: String(clinic.logoUrl || clinic.clinicLogo || '').trim(),
        bookingUrl,
        clicks: statsMap.get(cid) || Number(act.clicks || 0) || 0,
      };
    }).filter(Boolean);
  }, [clinics, activations, statsMap]);

  if (featured.length === 0) return null;

  const isLight = variant === 'light';
  return (
    <section
      id="featured-clinics"
      dir="rtl"
      className={isLight ? 'py-12 px-4' : 'py-14 px-4'}
      style={{ color: isLight ? '#162338' : '#F8FAFC' }}
    >
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <span
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold"
            style={{
              background: isLight ? 'rgba(212,175,55,0.14)' : 'rgba(212,175,55,0.16)',
              color: isLight ? '#9A7412' : '#F5D061',
              border: '1px solid rgba(212,175,55,0.35)',
            }}
          >
            <Sparkles size={14} /> إعلان مميز • شريك كلينيك زون
          </span>
          <h2 className="text-2xl sm:text-3xl font-black">
            عيادات مميزة وشريكة على كلينيك زون
          </h2>
          <p className="text-sm opacity-65">
            اختر عيادتك المفضلة واحجز موعدك مباشرة بخطوات بسيطة
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {featured.map(clinic => (
            <article
              key={clinic.id}
              className="rounded-2xl p-5 flex flex-col gap-3 transition hover:-translate-y-1"
              style={{
                background: isLight ? '#FFFFFF' : 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(212,175,55,0.32)',
                boxShadow: '0 10px 30px rgba(0,0,0,0.12)',
              }}
            >
              <div className="flex items-start gap-3">
                <div
                  className="w-14 h-14 rounded-xl overflow-hidden flex items-center justify-center shrink-0 font-black text-lg"
                  style={{ background: isLight ? '#F6F1E1' : 'rgba(212,175,55,0.15)', color: '#B48B1A' }}
                >
                  {clinic.logoUrl ? (
                    <img src={clinic.logoUrl} alt={clinic.name} className="w-full h-full object-cover" />
                  ) : (
                    clinic.name.slice(0, 1)
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="font-black text-base leading-snug truncate">{clinic.name}</h3>
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0"
                      style={{ background: 'rgba(245,208,97,0.22)', color: isLight ? '#9A7412' : '#F5D061' }}
                    >
                      عيادة مميزة
                    </span>
                  </div>
                  {clinic.doctorName && (
                    <p className="text-xs opacity-75 mt-0.5">د. {clinic.doctorName}</p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs opacity-70">
                {clinic.specialty && (
                  <span className="inline-flex items-center gap-1">
                    <Stethoscope size={13} /> {clinic.specialty}
                  </span>
                )}
                {clinic.city && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={13} /> {clinic.city}
                  </span>
                )}
              </div>

              <div className="mt-auto flex items-center justify-between gap-2 pt-2" style={{ borderTop: '1px solid rgba(148,163,184,0.2)' }}>
                <span className="inline-flex items-center gap-1 text-[11px] opacity-55">
                  <MousePointerClick size={12} /> {clinic.clicks} زيارة
                </span>
                <a
                  href={clinic.bookingUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => onRecordClick?.(clinic.id, clinic.activationId)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition hover:brightness-110"
                  style={{ background: 'linear-gradient(135deg,#F5D061,#D4AF37)', color: '#0A0A0C' }}
                >
                  <CalendarCheck size={14} /> احجز موعدك الآن <ArrowLeft size={13} />
                </a>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
