import { Link } from 'react-router-dom'
import { Tractor, MapPin, Tag, ArrowRight, CheckCircle2, Navigation, ShieldCheck } from 'lucide-react'
import useLanguage from '../../hooks/useLanguage'
import { getFriendlyEquipmentStatus } from '../../i18n/statusLabels'
import { StarRatingDisplay } from '../common/StarRating'

export default function EquipmentCard({ equipment }) {
  const { language, t } = useLanguage()

  const {
    id,
    name,
    category_name,
    equipment_type,
    price_per_day,
    price_per_hour,
    status,
    verification_status,
    district,
    mandal,
    village,
    pin_code,
    distance_km,
    thumbnail_url,
    average_rating,
    total_reviews,
  } = equipment

  const hasDistance =
    distance_km !== null &&
    distance_km !== undefined &&
    Number.isFinite(Number(distance_km))
  const formattedDistance = hasDistance ? `${Number(distance_km).toFixed(1)} km` : null

  const formattedDayPrice = Number(price_per_day || 0).toLocaleString('en-IN')
  const formattedHourPrice = price_per_hour ? Number(price_per_hour).toLocaleString('en-IN') : null
  const friendlyStatus = getFriendlyEquipmentStatus(status || 'AVAILABLE', language)

  return (
    <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xs hover:shadow-md hover:border-[#166534] transition-all flex flex-col justify-between group text-left">
      <div>
        {/* Large Equipment Visual */}
        <div className="h-48 sm:h-52 bg-slate-100 relative overflow-hidden flex items-center justify-center">
          {thumbnail_url ? (
            <img
              src={thumbnail_url}
              alt={name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              loading="lazy"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-slate-400 p-4">
              <div className="w-16 h-16 rounded-2xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center mb-2 shadow-xs">
                <Tractor className="w-9 h-9" />
              </div>
              <span className="text-xs font-bold text-slate-600">{category_name || equipment_type || 'AgriRent'}</span>
            </div>
          )}

          <div className="absolute top-2.5 left-2.5 right-2.5 flex items-start justify-between gap-1.5 flex-wrap">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/95 text-slate-800 shadow-xs border border-slate-200/70 max-w-full truncate">
              <Tag className="w-3 h-3 mr-1 text-[#166534] shrink-0" />
              <span className="truncate">{category_name || equipment_type || 'Machine'}</span>
            </span>

            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold shadow-xs shrink-0 ${friendlyStatus.tone}`}>
              <CheckCircle2 className="w-3 h-3 mr-1 shrink-0" />
              {friendlyStatus.label}
            </span>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-5 space-y-2.5">
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 line-clamp-2 group-hover:text-[#166534] transition-colors">
            {name}
          </h3>

          <StarRatingDisplay
            averageRating={average_rating}
            totalReviews={total_reviews}
            compact
            isTe={language === 'te'}
          />

          <div className="space-y-1.5">
            <div className="flex items-start text-xs sm:text-sm text-slate-600">
              <MapPin className="w-4 h-4 mr-1.5 text-[#166534] shrink-0 mt-0.5" />
              <span>
                {village ? `${village}, ` : ''}
                {mandal ? `${mandal}, ` : ''}
                {district || 'Local Area'}
                {pin_code ? ` (${pin_code})` : ''}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              {formattedDistance ? (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#f0fdf4] text-[#166534] border border-green-300 font-bold">
                  <Navigation className="w-3.5 h-3.5 mr-1 text-[#166534]" />
                  {language === 'te' ? `${formattedDistance} దూరం` : `Distance: ${formattedDistance}`}
                </span>
              ) : (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 font-semibold">
                  <Navigation className="w-3.5 h-3.5 mr-1 text-slate-400" />
                  {t('farmer.search.distanceMissing')}
                </span>
              )}

              {verification_status === 'VERIFIED' && (
                <span className="inline-flex items-center text-xs font-bold text-[#166534]">
                  <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                  {t('farmer.search.verifiedBadge')}
                </span>
              )}
            </div>
          </div>

          {/* Price Box */}
          <div className="pt-3 border-t border-slate-100 flex items-baseline justify-between">
            <div>
              <span className="text-xs text-slate-600 font-semibold block">{t('farmer.search.pricePerDay')}</span>
              <div className="text-xl font-black text-slate-900">
                ₹{formattedDayPrice}
                <span className="text-xs font-semibold text-slate-500 ml-1">/ {t('common.perDay')}</span>
              </div>
            </div>

            {formattedHourPrice && (
              <div className="text-right">
                <span className="text-[11px] text-slate-500 block font-semibold">{t('common.perHour')}</span>
                <span className="text-sm font-bold text-slate-800">₹{formattedHourPrice}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Large Action Buttons */}
      <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-1 flex gap-2">
        <Link
          to={`/farmer/equipment/${id}`}
          className="flex-1 inline-flex items-center justify-center px-4 py-3 rounded-2xl bg-[#166534] hover:bg-[#14532d] text-white text-sm font-extrabold transition-all shadow-xs min-h-[46px]"
        >
          <span>{t('farmer.search.viewEquipment')} / {t('farmer.search.bookNow')}</span>
          <ArrowRight className="w-4 h-4 ml-1.5 shrink-0" />
        </Link>
      </div>
    </div>
  )
}
