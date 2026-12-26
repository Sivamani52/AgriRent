import { useState } from 'react'
import { MapPin, Navigation, Edit3, Loader2, ShieldCheck, ExternalLink } from 'lucide-react'
import toast from 'react-hot-toast'
import useLanguage from '../../hooks/useLanguage'

/**
 * Reusable Equipment Pickup Location selector for AddEquipment and EditEquipment.
 * Supports:
 *  1) Use Current Location (GPS via browser geolocation API)
 *  2) Enter Address Manually (pickup yard / landmark, village, mandal, district, PIN, coordinates)
 */
export default function PickupLocationPicker({
  values,
  onChange,
  errors = {},
}) {
  const { language } = useLanguage()
  const isTe = language === 'te'
  const [locatingGps, setLocatingGps] = useState(false)
  const [gpsStatusText, setGpsStatusText] = useState('')

  const setField = (key, val) => {
    onChange({
      ...values,
      [key]: val,
    })
  }

  const handleUseCurrentGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.error(
        isTe
          ? 'మీ బ్రౌజర్‌లో GPS లొకేషన్ అందుబాటులో లేదు. దయచేసి వివరాలు చేతితో నమోదు చేయండి.'
          : 'GPS location is not supported in this browser. Please enter the address manually.'
      )
      setField('pickup_location_source', 'MANUAL')
      return
    }

    setLocatingGps(true)
    setGpsStatusText('')
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(7))
        const lng = Number(pos.coords.longitude.toFixed(7))
        let nextValues = {
          ...values,
          pickup_latitude: String(lat),
          pickup_longitude: String(lng),
          pickup_location_source: 'GPS',
        }

        // Optional best-effort reverse geocoding via OpenStreetMap Nominatim (never blocks if offline/denied)
        try {
          const ctrl = new AbortController()
          const timer = setTimeout(() => ctrl.abort(), 3500)
          const resp = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
            { signal: ctrl.signal }
          )
          clearTimeout(timer)
          if (resp.ok) {
            const geo = await resp.json()
            const addr = geo.address || {}
            if (!nextValues.pickup_address && geo.display_name) {
              nextValues.pickup_address = String(geo.display_name).slice(0, 280)
            }
            if (!nextValues.pickup_village && (addr.village || addr.hamlet || addr.suburb)) {
              nextValues.pickup_village = addr.village || addr.hamlet || addr.suburb
            }
            if (!nextValues.pickup_mandal && (addr.county || addr.state_district)) {
              nextValues.pickup_mandal = addr.county || addr.state_district
            }
            if (!nextValues.pickup_district && (addr.state_district || addr.city)) {
              nextValues.pickup_district = addr.state_district || addr.city
            }
            if (!nextValues.pickup_pin_code && addr.postcode && /^\d{6}$/.test(addr.postcode.trim())) {
              nextValues.pickup_pin_code = addr.postcode.trim()
            }
          }
        } catch {
          // Coordinates still saved even if reverse geocoder is unavailable
        }

        onChange(nextValues)
        setGpsStatusText(
          isTe
            ? `GPS కోఆర్డినేట్లు తీసుకోబడ్డాయి (${lat}, ${lng}). దయచేసి పికప్ చిరునామాను సరిచూడండి.`
            : `GPS location captured (${lat}, ${lng}). Confirm the pickup landmark/address below.`
        )
        toast.success(isTe ? 'GPS లొకేషన్ తీసుకోబడింది' : 'Current GPS coordinates captured')
        setLocatingGps(false)
      },
      () => {
        setLocatingGps(false)
        setField('pickup_location_source', 'MANUAL')
        toast.error(
          isTe
            ? 'GPS అనుమతి లభించలేదు. దయచేసి చిరునామాను చేతితో నమోదు చేయండి.'
            : 'Unable to access GPS. Please enter the equipment pickup address manually.'
        )
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    )
  }

  const handleSelectManual = () => {
    setField('pickup_location_source', 'MANUAL')
    setGpsStatusText('')
  }

  const hasCoords =
    values.pickup_latitude !== '' &&
    values.pickup_longitude !== '' &&
    !Number.isNaN(Number(values.pickup_latitude)) &&
    !Number.isNaN(Number(values.pickup_longitude))

  const mapPreviewHref = hasCoords
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${values.pickup_latitude},${values.pickup_longitude}`
      )}`
    : null

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-4 text-left">
      <div className="space-y-1">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#166534]" />
            <span>
              {isTe ? 'యంత్రం తీసుకునే చిరునామా (పికప్ లొకేషన్)' : 'Equipment Pickup Location'}
            </span>
          </h3>
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#166534]">
            {values.pickup_location_source === 'GPS'
              ? isTe ? 'GPS ఎంపిక' : 'GPS Mode'
              : isTe ? 'మాన్యువల్ ఎంపిక' : 'Manual Mode'}
          </span>
        </div>
        <p className="text-xs text-slate-600 flex items-start gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
          <span>
            {isTe
              ? 'యంత్రం ఎక్కడ సిద్ధంగా ఉంటుందో ఆ స్థలం వివరాలు మాత్రమే ఇవ్వండి. మీ సొంత ఇంటి చిరునామా ఇవ్వాల్సిన అవసరం లేదు. బుకింగ్ ఆమోదించిన రైతుకు మాత్రమే ఇది కనిపిస్తుంది.'
              : 'Enter where the machinery is parked for collection—you do not need to share your home address. Only farmers whose booking you accept can view this exact address.'}
          </span>
        </p>
      </div>

      {/* Two Clear Mode Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={locatingGps}
          onClick={handleUseCurrentGps}
          className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl border text-sm font-bold transition-colors cursor-pointer ${
            values.pickup_location_source === 'GPS'
              ? 'bg-[#166534] text-white border-[#166534]'
              : 'bg-white text-slate-800 border-slate-300 hover:border-[#166534] hover:bg-[#f0fdf4]'
          }`}
        >
          {locatingGps ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Navigation className="w-4 h-4" />
          )}
          <span>{isTe ? 'ప్రస్తుత GPS లొకేషన్ వాడండి' : 'Use Current Location (GPS)'}</span>
        </button>

        <button
          type="button"
          onClick={handleSelectManual}
          className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl border text-sm font-bold transition-colors cursor-pointer ${
            values.pickup_location_source !== 'GPS'
              ? 'bg-[#166534] text-white border-[#166534]'
              : 'bg-white text-slate-800 border-slate-300 hover:border-[#166534] hover:bg-[#f0fdf4]'
          }`}
        >
          <Edit3 className="w-4 h-4" />
          <span>{isTe ? 'చిరునామా చేతితో రాయండి' : 'Enter Address Manually'}</span>
        </button>
      </div>

      {gpsStatusText && (
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-[#166534] font-semibold">
          {gpsStatusText}
        </div>
      )}

      {/* Pickup Address */}
      <div className="space-y-1">
        <label htmlFor="pickup-address" className="block text-xs font-bold text-slate-800">
          {isTe ? 'యంత్రం తీసుకునే చిరునామా / గుర్తు' : 'Pickup Address / Yard Landmark'}{' '}
          <span className="text-red-500">*</span>
        </label>
        <input
          id="pickup-address"
          type="text"
          placeholder={
            isTe
              ? 'ఉదా: రైతు బజార్ దగ్గర ట్రాక్టర్ షెడ్, ప్రధాన రహదారి'
              : 'e.g. Near Panchayat Office Tractor Shed, Main Road'
          }
          value={values.pickup_address}
          onChange={(e) => setField('pickup_address', e.target.value)}
          className={`w-full p-3 text-sm bg-white border rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 ${
            errors.pickup_address ? 'border-red-500' : 'border-slate-300 focus:border-emerald-600'
          }`}
        />
        {errors.pickup_address && (
          <p className="text-xs text-red-600 font-semibold">{errors.pickup_address}</p>
        )}
      </div>

      {/* Village, Mandal, District, PIN Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label htmlFor="pickup-village" className="block text-xs font-bold text-slate-800">
            {isTe ? 'గ్రామం / పట్టణం' : 'Village / Town'} <span className="text-red-500">*</span>
          </label>
          <input
            id="pickup-village"
            type="text"
            value={values.pickup_village}
            onChange={(e) => setField('pickup_village', e.target.value)}
            placeholder={isTe ? 'గ్రామం పేరు' : 'Village name'}
            className="w-full p-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-hidden focus:border-emerald-600"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="pickup-mandal" className="block text-xs font-bold text-slate-800">
            {isTe ? 'మండలం' : 'Mandal'} <span className="text-red-500">*</span>
          </label>
          <input
            id="pickup-mandal"
            type="text"
            value={values.pickup_mandal}
            onChange={(e) => setField('pickup_mandal', e.target.value)}
            placeholder={isTe ? 'మండలం పేరు' : 'Mandal name'}
            className="w-full p-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-hidden focus:border-emerald-600"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="pickup-district" className="block text-xs font-bold text-slate-800">
            {isTe ? 'జిల్లా' : 'District'} <span className="text-red-500">*</span>
          </label>
          <input
            id="pickup-district"
            type="text"
            value={values.pickup_district}
            onChange={(e) => setField('pickup_district', e.target.value)}
            placeholder={isTe ? 'జిల్లా పేరు' : 'District name'}
            className="w-full p-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-hidden focus:border-emerald-600"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="pickup-pin" className="block text-xs font-bold text-slate-800">
            {isTe ? 'పిన్ కోడ్ (6 అంకెలు)' : 'PIN Code (6 digits)'}
          </label>
          <input
            id="pickup-pin"
            type="text"
            maxLength={6}
            value={values.pickup_pin_code}
            onChange={(e) => setField('pickup_pin_code', e.target.value)}
            placeholder="e.g. 517507"
            className={`w-full p-2.5 text-sm bg-white border rounded-xl focus:outline-hidden ${
              errors.pickup_pin_code ? 'border-red-500' : 'border-slate-300 focus:border-emerald-600'
            }`}
          />
          {errors.pickup_pin_code && (
            <p className="text-xs text-red-600 font-semibold">{errors.pickup_pin_code}</p>
          )}
        </div>
      </div>

      {/* Latitude & Longitude Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label htmlFor="pickup-lat" className="block text-xs font-bold text-slate-800">
            {isTe ? 'అక్షాంశం (Latitude)' : 'Latitude'}
          </label>
          <input
            id="pickup-lat"
            type="text"
            value={values.pickup_latitude}
            onChange={(e) => setField('pickup_latitude', e.target.value)}
            placeholder="e.g. 13.6288"
            className={`w-full p-2.5 text-sm bg-white border rounded-xl focus:outline-hidden ${
              errors.pickup_coordinates ? 'border-red-500' : 'border-slate-300 focus:border-emerald-600'
            }`}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="pickup-lng" className="block text-xs font-bold text-slate-800">
            {isTe ? 'రేఖాంశం (Longitude)' : 'Longitude'}
          </label>
          <input
            id="pickup-lng"
            type="text"
            value={values.pickup_longitude}
            onChange={(e) => setField('pickup_longitude', e.target.value)}
            placeholder="e.g. 79.4192"
            className={`w-full p-2.5 text-sm bg-white border rounded-xl focus:outline-hidden ${
              errors.pickup_coordinates ? 'border-red-500' : 'border-slate-300 focus:border-emerald-600'
            }`}
          />
        </div>
      </div>
      {errors.pickup_coordinates && (
        <p className="text-xs text-red-600 font-semibold">{errors.pickup_coordinates}</p>
      )}

      {/* Map Preview Link */}
      {mapPreviewHref && (
        <div className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-600 font-medium truncate">
            {isTe ? 'మ్యాప్ కోఆర్డినేట్లు' : 'Map Coordinates'}:{' '}
            <strong className="font-mono text-slate-900">
              {values.pickup_latitude}, {values.pickup_longitude}
            </strong>
          </span>
          <a
            href={mapPreviewHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#166534] font-bold hover:underline shrink-0"
          >
            <span>{isTe ? 'మ్యాప్‌లో చూడండి' : 'Preview on Map'}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}
    </div>
  )
}
