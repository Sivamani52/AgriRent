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
} from 'lucide-react'
import equipmentService from '../../services/equipmentService'
import BookingModal from '../../components/farmer/BookingModal'

export default function EquipmentDetails() {
  const { equipmentId } = useParams()
  const navigate = useNavigate()

  const [equipment, setEquipment] = useState(null)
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
        const res = await equipmentService.getEquipmentById(equipmentId)
        if (isMounted && res.success && res.data) {
          setEquipment(res.data)
        } else {
          setError('Equipment not found.')
        }
      } catch (err) {
        if (isMounted) {
          setError(err.message || 'Failed to load equipment details.')
        }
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
  }, [equipmentId])

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center text-slate-400">
        <Loader2 className="w-10 h-10 animate-spin text-emerald-600 mb-3" />
        <p className="text-sm font-semibold text-slate-600">Loading equipment specifications...</p>
      </div>
    )
  }

  if (error || !equipment) {
    return (
      <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center space-y-4 max-w-lg mx-auto my-12">
        <div className="w-14 h-14 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h3 className="text-lg font-bold text-slate-900">Equipment Unavailable</h3>
        <p className="text-xs text-slate-500 leading-relaxed">{error || 'This machinery listing could not be found.'}</p>
        <Link
          to="/farmer/equipment"
          className="inline-flex items-center px-4 py-2 bg-emerald-700 text-white rounded-xl text-xs font-bold hover:bg-emerald-800 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
          <span>Back to Equipment Catalog</span>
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

  const handleBookingSuccess = () => {
    // Navigate to bookings list after brief delay
    setTimeout(() => {
      navigate('/farmer/bookings')
    }, 1500)
  }

  return (
    <div className="space-y-6">
      {/* Back Link */}
      <div className="flex items-center justify-between">
        <Link
          to="/farmer/equipment"
          className="inline-flex items-center text-xs font-semibold text-slate-600 hover:text-emerald-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" />
          <span>Back to All Equipment</span>
        </Link>

        <span className="text-xs text-slate-400 font-mono">
          REF: #EQ-{String(equipment.id).padStart(5, '0')}
        </span>
      </div>

      {/* Main Grid: Gallery on Left, Details & Booking on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Media Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
            {/* Primary Media Display */}
            <div className="h-72 sm:h-96 bg-slate-900 relative flex items-center justify-center">
              {activeMedia ? (
                activeMedia.media_type === 'VIDEO' ? (
                  <video
                    src={activeMedia.file_url}
                    controls
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <img
                    src={activeMedia.file_url}
                    alt={equipment.name}
                    className="w-full h-full object-contain"
                  />
                )
              ) : (
                <div className="flex flex-col items-center justify-center text-slate-400 p-8">
                  <div className="w-20 h-20 rounded-3xl bg-slate-800 text-emerald-400 flex items-center justify-center mb-3">
                    <Tractor className="w-12 h-12" />
                  </div>
                  <span className="text-xs text-slate-300 font-medium">
                    Verified Agricultural Equipment Listing
                  </span>
                </div>
              )}

              {/* Badges Overlay */}
              <div className="absolute top-4 left-4 flex flex-wrap gap-2">
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-white/95 text-slate-800 backdrop-blur-xs shadow-xs">
                  <Tag className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
                  {equipment.category_name || equipment.equipment_type}
                </span>
                <span
                  className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold text-white shadow-xs ${
                    equipment.verification_status === 'VERIFIED'
                      ? 'bg-emerald-600'
                      : equipment.verification_status === 'REJECTED'
                        ? 'bg-red-600'
                        : 'bg-amber-600'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                  {equipment.verification_status === 'VERIFIED'
                    ? 'Admin Verified'
                    : equipment.verification_status === 'REJECTED'
                      ? 'Verification Rejected'
                      : 'Pending Verification'}
                </span>
              </div>
            </div>

            {/* Thumbnails Row if multiple media exist */}
            {mediaList.length > 1 && (
              <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center space-x-2 overflow-x-auto">
                {mediaList.map((m, idx) => (
                  <button
                    key={m.id || idx}
                    type="button"
                    onClick={() => setSelectedMediaIndex(idx)}
                    className={`relative w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                      selectedMediaIndex === idx
                        ? 'border-emerald-600 shadow-xs scale-105'
                        : 'border-slate-200 opacity-70 hover:opacity-100'
                    }`}
                  >
                    {m.media_type === 'VIDEO' ? (
                      <div className="w-full h-full bg-slate-800 text-white flex items-center justify-center">
                        <Video className="w-5 h-5 text-emerald-400" />
                      </div>
                    ) : (
                      <img
                        src={m.file_url}
                        alt="Thumbnail"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Description Card */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-3">
            <h3 className="text-base font-bold text-slate-900">Equipment Description & Specs</h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
              {equipment.description ||
                'This agricultural machinery has been physically inspected and verified by the local Area Administrator. Ready for field operations upon booking confirmation.'}
            </p>
          </div>
        </div>

        {/* Right Column: Pricing, Location, Owner & Booking Action */}
        <div className="lg:col-span-5 space-y-5">
          {/* Main Pricing & Info Card */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-5">
            <div>
              <div className="flex items-center space-x-2 mb-1">
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                  {equipment.category_name || 'Machinery'}
                </span>
                <span className="text-xs text-slate-400">•</span>
                <span className="text-xs text-slate-500 font-medium">{equipment.equipment_type}</span>
              </div>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">{equipment.name}</h1>
            </div>

            {/* Price Highlights */}
            <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl flex items-baseline justify-between">
              <div>
                <span className="text-xs text-emerald-800 font-medium">Daily Rental Rate</span>
                <div className="text-2xl font-black text-slate-900 mt-0.5">
                  ₹{formattedDayPrice}
                  <span className="text-xs font-semibold text-slate-500 ml-1">/ day</span>
                </div>
              </div>

              {formattedHourPrice && (
                <div className="text-right">
                  <span className="text-[11px] text-slate-500 font-medium block">Hourly Rate</span>
                  <span className="text-sm font-bold text-slate-800">₹{formattedHourPrice} / hr</span>
                </div>
              )}
            </div>

            {/* Location Hierarchy */}
            <div className="space-y-2 pt-1 border-t border-slate-100">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                Equipment Base Location
              </span>
              <div className="flex items-start space-x-2 text-xs text-slate-800">
                <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-slate-900">
                    {equipment.village}, {equipment.mandal} Mandal
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    {equipment.district} District, {equipment.state}
                    {equipment.panchayat && ` (${equipment.panchayat} Panchayat)`}
                  </div>
                </div>
              </div>
            </div>

            {/* Owner Information */}
            <div className="space-y-2 pt-3 border-t border-slate-100">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                Equipment Owner
              </span>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-full bg-emerald-700 text-white font-bold flex items-center justify-center text-xs">
                    <User className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-slate-900 block">
                      {equipment.owner_name || 'Equipment Owner'}
                    </span>
                    <span className="text-[11px] text-emerald-700 font-semibold flex items-center">
                      <CheckCircle2 className="w-3 h-3 mr-1" />
                      Verified AgriRent Partner
                    </span>
                  </div>
                </div>

                {equipment.owner_phone && (
                  <div className="text-right">
                    <a
                      href={`tel:${equipment.owner_phone}`}
                      className="inline-flex items-center text-xs font-semibold text-emerald-700 hover:text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg"
                    >
                      <Phone className="w-3 h-3 mr-1" />
                      <span>Contact</span>
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Booking CTA Button */}
            <div className="pt-2">
              {isAvailable ? (
                <button
                  type="button"
                  onClick={() => setIsBookingModalOpen(true)}
                  className="w-full py-3.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-2xl shadow-md transition-all flex items-center justify-center space-x-2 text-sm"
                >
                  <Calendar className="w-4 h-4 text-white" />
                  <span>Request Rental Booking</span>
                </button>
              ) : (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-center text-xs text-amber-800">
                  <AlertCircle className="w-4 h-4 text-amber-600 mx-auto mb-1" />
                  <span>
                    This equipment is currently <strong>{equipment.status}</strong> and not available for new reservations.
                  </span>
                </div>
              )}

              <p className="text-[11px] text-slate-400 text-center mt-2 flex items-center justify-center">
                <Clock className="w-3 h-3 mr-1" />
                20% advance required only after owner accepts your booking.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Booking Modal */}
      <BookingModal
        equipment={equipment}
        isOpen={isBookingModalOpen}
        onClose={() => setIsBookingModalOpen(false)}
        onSuccess={handleBookingSuccess}
      />
    </div>
  )
}
