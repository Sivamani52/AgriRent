import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import {
  Tractor,
  ArrowLeft,
  Calendar,
  MapPin,
  Tag,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  User,
  Phone,
  Loader2,
  Video,
  Clock,
  Star,
  Navigation,
} from 'lucide-react'
import useLanguage from '../../hooks/useLanguage'
import equipmentService from '../../services/equipmentService'
import ratingService from '../../services/ratingService'
import { StarRatingDisplay } from '../../components/common/StarRating'
import BookingModal from '../../components/farmer/BookingModal'
import BookingProgressSteps from '../../components/farmer/BookingProgressSteps'
import SpeakButton from '../../components/common/SpeakButton'
import { getFriendlyEquipmentStatus } from '../../i18n/statusLabels'

export default function EquipmentDetails() {
  const { equipmentId } = useParams()
  const navigate = useNavigate()
  const { language, t } = useLanguage()

  const [equipment, setEquipment] = useState(null)
  const [ratingsData, setRatingsData] = useState({ averageRating: 0, totalReviews: 0, reviews: [] })
  const [selectedMediaIndex, setSelectedMediaIndex] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false)

  useEffect(() => {
    let isMounted = true

    const fetchDetails = async () => {
      try {
        setIsLoading(true)
        setError(null)
        const [res, ratRes] = await Promise.all([
          equipmentService.getEquipmentById(equipmentId),
          ratingService.getEquipmentRatings(equipmentId).catch(() => null),
        ])
        if (!isMounted) return
        if (res?.success && res.data) {
          setEquipment(res.data)
        } else {
          setEquipment(null)
          setError(res?.message || 'Equipment not found.')
        }
        if (ratRes?.success && ratRes.data) {
          setRatingsData(ratRes.data)
        }
      } catch (err) {
        if (!isMounted) return
        setEquipment(null)
        setError(err.message || t('common.retry'))
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    fetchDetails()
    return () => {
      isMounted = false
    }
  }, [equipmentId, t])

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center text-slate-400">
        <Loader2 className="w-10 h-10 animate-spin text-[#166534] mb-3" />
        <p className="text-sm font-bold text-slate-600">{t('common.loading')}</p>
      </div>
    )
  }

  if (error || !equipment) {
    return (
      <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center space-y-4 max-w-lg mx-auto my-12">
        <div className="w-14 h-14 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h3 className="text-lg font-bold text-slate-900">
          {language === 'te' ? 'యంత్రం వివరాలు లేవు' : 'Equipment Unavailable'}
        </h3>
        <p className="text-sm text-slate-600 leading-relaxed">{error || 'Equipment not found.'}</p>
        <Link
          to="/farmer/equipment"
          className="inline-flex items-center px-5 py-3 bg-[#166534] text-white rounded-2xl text-sm font-bold hover:bg-[#14532d] transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          <span>{t('common.backToList')}</span>
        </Link>
      </div>
    )
  }

  const mediaList = Array.isArray(equipment.media) ? equipment.media : []
  const activeMedia = mediaList[selectedMediaIndex] || null
  const isAvailable = equipment.status === 'AVAILABLE' && equipment.verification_status === 'VERIFIED'

  const formattedDayPrice = Number(equipment.price_per_day || 0).toLocaleString('en-IN')
  const formattedHourPrice = equipment.price_per_hour
    ? Number(equipment.price_per_hour).toLocaleString('en-IN')
    : null
  const friendlyEqStatus = getFriendlyEquipmentStatus(equipment.status, language)

  const spokenSummary =
    language === 'te'
      ? `${equipment.name}. రోజుకు అద్దె ${formattedDayPrice} రూపాయలు. ప్రాంతం ${equipment.village || ''}, ${equipment.mandal || ''}. బుక్ చేయడానికి కింద ఉన్న ఇప్పుడే బుక్ చేయండి బటన్ నొక్కండి.`
      : `${equipment.name}. Price per day is ${formattedDayPrice} rupees. Located at ${equipment.village || ''}, ${equipment.mandal || ''}. Press Book Now to select dates and request rental.`

  const handleBookingSuccess = () => {
    setTimeout(() => {
      navigate('/farmer/bookings')
    }, 1500)
  }

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/farmer/equipment"
          className="inline-flex items-center text-sm font-bold text-[#166534] hover:underline min-h-[40px]"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" />
          <span>{t('common.backToList')}</span>
        </Link>

        <SpeakButton text={spokenSummary} />
      </div>

      {/* Simple 8-step guide showing Step 2 ready */}
      <BookingProgressSteps currentStep={isBookingModalOpen ? 2 : 1} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="h-72 sm:h-96 bg-slate-900 relative flex items-center justify-center">
              {activeMedia ? (
                activeMedia.media_type === 'VIDEO' ? (
                  <video src={activeMedia.file_url} controls className="w-full h-full object-contain" />
                ) : (
                  <img src={activeMedia.file_url} alt={equipment.name} className="w-full h-full object-contain" />
                )
              ) : (
                <div className="flex flex-col items-center justify-center text-slate-300 p-8">
                  <div className="w-20 h-20 rounded-3xl bg-slate-800 text-emerald-400 flex items-center justify-center mb-3">
                    <Tractor className="w-12 h-12" />
                  </div>
                  <span className="text-sm font-semibold">{equipment.category_name || equipment.equipment_type}</span>
                </div>
              )}

              <div className="absolute top-4 left-4 flex flex-wrap gap-2">
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-white/95 text-slate-800 shadow-xs">
                  <Tag className="w-3.5 h-3.5 mr-1.5 text-[#166534]" />
                  {equipment.category_name || equipment.equipment_type}
                </span>
                {equipment.verification_status === 'VERIFIED' && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold text-white bg-[#166534] shadow-xs">
                    <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                    {t('farmer.search.verifiedBadge')}
                  </span>
                )}
              </div>
            </div>

            {mediaList.length > 1 && (
              <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center space-x-2 overflow-x-auto">
                {mediaList.map((m, idx) => (
                  <button
                    key={m.id || idx}
                    type="button"
                    onClick={() => setSelectedMediaIndex(idx)}
                    className={`relative w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                      selectedMediaIndex === idx
                        ? 'border-[#166534] shadow-xs scale-105'
                        : 'border-slate-200 opacity-70 hover:opacity-100'
                    }`}
                  >
                    {m.media_type === 'VIDEO' ? (
                      <div className="w-full h-full bg-slate-800 text-white flex items-center justify-center">
                        <Video className="w-5 h-5 text-emerald-400" />
                      </div>
                    ) : (
                      <img src={m.file_url} alt="Thumbnail" className="w-full h-full object-cover" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-3">
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
              {language === 'te' ? 'యంత్రం వివరాలు' : 'About This Equipment'}
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {equipment.description ||
                (language === 'te'
                  ? 'ఈ వ్యవసాయ యంత్రం స్థానిక ఏరియా అడ్మిన్ ద్వారా పరిశీలించి ఆమోదించబడింది.'
                  : 'This farm equipment has been checked and approved by your local Area Administrator.')}
            </p>
          </div>

          {/* 5-Star Ratings & Reviews Section */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Star className="w-5 h-5 text-amber-500 fill-amber-400" />
                <span>{language === 'te' ? 'రైతుల రేటింగ్‌లు & సమీక్షలు' : 'Farmer Ratings & Reviews'}</span>
              </h3>
              <StarRatingDisplay
                averageRating={ratingsData.averageRating || equipment.average_rating || 0}
                totalReviews={ratingsData.totalReviews || equipment.total_reviews || 0}
                isTe={language === 'te'}
              />
            </div>

            {Array.isArray(ratingsData.reviews) && ratingsData.reviews.length > 0 ? (
              <div className="space-y-3">
                {ratingsData.reviews.map((rev) => (
                  <div key={rev.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">{rev.farmer_name || 'Farmer'}</span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-black">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                        {rev.rating} / 5
                      </span>
                    </div>
                    {rev.review_text && (
                      <p className="text-sm text-slate-700 leading-relaxed">{rev.review_text}</p>
                    )}
                    <p className="text-xs text-slate-500">
                      {new Date(rev.created_at).toLocaleDateString(language === 'te' ? 'te-IN' : 'en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-sm text-slate-600">
                {language === 'te'
                  ? 'ఇంకా రేటింగ్‌లు లేవు. మొదట సమీక్ష ఇచ్చిన రైతు అవ్వండి!'
                  : 'No ratings yet. Be the first to review!'}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-5">
            <div className="space-y-2">
              <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold ${friendlyEqStatus.tone}`}>
                {friendlyEqStatus.label}
              </span>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">{equipment.name}</h1>
              <StarRatingDisplay
                averageRating={ratingsData.averageRating || equipment.average_rating || 0}
                totalReviews={ratingsData.totalReviews || equipment.total_reviews || 0}
                isTe={language === 'te'}
              />
            </div>

            <div className="p-4 sm:p-5 bg-[#f0fdf4] border border-green-300 rounded-2xl flex items-baseline justify-between">
              <div>
                <span className="text-xs sm:text-sm text-[#166534] font-bold block">{t('farmer.search.pricePerDay')}</span>
                <div className="text-3xl font-black text-slate-900 mt-0.5">
                  ₹{formattedDayPrice}
                  <span className="text-sm font-semibold text-slate-600 ml-1">/ {t('common.perDay')}</span>
                </div>
              </div>

              {formattedHourPrice && (
                <div className="text-right">
                  <span className="text-xs text-slate-600 font-semibold block">{t('common.perHour')}</span>
                  <span className="text-base font-bold text-slate-900">₹{formattedHourPrice}</span>
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-bold text-slate-700 block">Optional Owner Driver Service</span>
                <span className="text-slate-600">
                  {equipment.driver_service_available
                    ? `Driver Available (+₹${Number(equipment.driver_charge || 0).toLocaleString('en-IN')} ${
                        equipment.driver_charge_type === 'PER_BOOKING' ? 'per booking' : 'per day'
                      })`
                    : 'Driver service is not provided by this Owner (Equipment Only).'}
                </span>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full font-bold text-[10px] shrink-0 ${
                  equipment.driver_service_available
                    ? 'bg-emerald-100 text-[#166534]'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {equipment.driver_service_available ? 'Driver Option' : 'Equipment Only'}
              </span>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                {language === 'te' ? 'యంత్రం ఉన్న ప్రాంతం' : 'Equipment Location'}
              </span>
              <div className="flex items-start space-x-2.5 text-sm text-slate-800">
                <MapPin className="w-5 h-5 text-[#166534] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-slate-900">
                    {equipment.village}, {equipment.mandal}
                  </div>
                  <div className="text-slate-600 text-xs sm:text-sm mt-0.5">
                    {equipment.district}, {equipment.state}
                    {equipment.pin_code ? ` • PIN ${equipment.pin_code}` : ''}
                  </div>
                  {equipment.distance_km !== null &&
                    equipment.distance_km !== undefined &&
                    Number.isFinite(Number(equipment.distance_km)) && (
                      <div className="mt-1.5 inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#f0fdf4] text-[#166534] border border-green-300 text-xs font-bold">
                        <Navigation className="w-3.5 h-3.5 mr-1" />
                        {language === 'te'
                          ? `${Number(equipment.distance_km).toFixed(1)} కి.మీ దూరం`
                          : `${Number(equipment.distance_km).toFixed(1)} km from your location`}
                      </div>
                    )}
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                {language === 'te' ? 'యంత్రం యజమాని' : 'Equipment Owner'}
              </span>
              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between text-sm">
                <div className="flex items-center space-x-3">
                  <div className="w-9 h-9 rounded-full bg-[#166534] text-white font-bold flex items-center justify-center shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-slate-900 block">
                      {equipment.owner_name || 'Equipment Owner'}
                    </span>
                    <span className="text-xs text-[#166534] font-semibold flex items-center">
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                      {language === 'te' ? 'ఆమోదించబడిన యజమాని' : 'Verified Owner'}
                    </span>
                  </div>
                </div>

                {equipment.owner_phone && (
                  <a
                    href={`tel:${equipment.owner_phone}`}
                    className="inline-flex items-center text-xs sm:text-sm font-bold text-[#166534] bg-[#f0fdf4] border border-green-200 px-3 py-2 rounded-xl"
                  >
                    <Phone className="w-4 h-4 mr-1" />
                    <span>{language === 'te' ? 'కాల్ చేయండి' : 'Call'}</span>
                  </a>
                )}
              </div>
            </div>

            <div className="pt-2">
              {isAvailable ? (
                <button
                  type="button"
                  onClick={() => setIsBookingModalOpen(true)}
                  className="w-full py-4 bg-[#166534] hover:bg-[#14532d] text-white font-extrabold rounded-2xl shadow-md transition-all flex items-center justify-center space-x-2 text-base min-h-[54px] cursor-pointer"
                >
                  <Calendar className="w-5 h-5 text-white" />
                  <span>{t('farmer.search.bookNow')}</span>
                </button>
              ) : (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-center text-sm text-amber-900">
                  <AlertCircle className="w-5 h-5 text-amber-600 mx-auto mb-1.5" />
                  <span>
                    {language === 'te'
                      ? `ఈ యంత్రం ప్రస్తుతం ${friendlyEqStatus.label} — కొత్త బుకింగ్‌కు అందుబాటులో లేదు.`
                      : `This equipment is currently "${friendlyEqStatus.label}" and not open for new bookings.`}
                  </span>
                </div>
              )}

              <p className="text-xs text-slate-500 text-center mt-2.5 flex items-center justify-center">
                <Clock className="w-3.5 h-3.5 mr-1 shrink-0" />
                <span>
                  {language === 'te'
                    ? 'యజమాని ఆమోదించిన తర్వాత మాత్రమే 20% అడ్వాన్స్ చెల్లించాలి.'
                    : 'Pay 20% advance only after the owner accepts your booking.'}
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>

      <BookingModal
        equipment={equipment}
        isOpen={isBookingModalOpen}
        onClose={() => setIsBookingModalOpen(false)}
        onSuccess={handleBookingSuccess}
      />
    </div>
  )
}
