import { Link } from 'react-router-dom'
import { Tractor, MapPin, Tag, ArrowRight, CheckCircle2 } from 'lucide-react'

export default function EquipmentCard({ equipment }) {
  const {
    id,
    name,
    category_name,
    equipment_type,
    price_per_day,
    price_per_hour,
    status,
    district,
    mandal,
    village,
    thumbnail_url,
  } = equipment

  const formattedDayPrice = Number(price_per_day || 0).toLocaleString('en-IN')
  const formattedHourPrice = price_per_hour ? Number(price_per_hour).toLocaleString('en-IN') : null

  return (
    <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xs hover:shadow-md hover:border-emerald-300 transition-all flex flex-col justify-between group">
      {/* Top Image / Media Area */}
      <div>
        <div className="h-44 sm:h-48 bg-slate-100 relative overflow-hidden flex items-center justify-center">
          {thumbnail_url ? (
            <img
              src={thumbnail_url}
              alt={name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              loading="lazy"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-slate-400 p-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-2 shadow-xs">
                <Tractor className="w-8 h-8" />
              </div>
              <span className="text-xs font-semibold text-slate-500">AgriRent Machinery</span>
            </div>
          )}

          {/* Badges Overlay */}
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/90 backdrop-blur-xs text-slate-800 shadow-xs border border-slate-200/50">
              <Tag className="w-3 h-3 mr-1 text-emerald-600" />
              {category_name || equipment_type || 'Farm Equipment'}
            </span>
          </div>

          <div className="absolute top-3 right-3">
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white shadow-xs">
              <CheckCircle2 className="w-3 h-3 mr-1" />
              {status || 'AVAILABLE'}
            </span>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-5">
          <h3 className="text-base sm:text-lg font-bold text-slate-900 line-clamp-1 group-hover:text-emerald-700 transition-colors">
            {name}
          </h3>

          {/* Location */}
          <div className="flex items-center text-xs text-slate-500 mt-1.5 line-clamp-1">
            <MapPin className="w-3.5 h-3.5 mr-1 text-emerald-600 shrink-0" />
            <span>
              {village ? `${village}, ` : ''}
              {mandal ? `${mandal}, ` : ''}
              {district || 'Local Area'}
            </span>
          </div>

          {/* Price Container */}
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-baseline justify-between">
            <div>
              <span className="text-xs text-slate-500 font-medium">Rental Rate</span>
              <div className="text-lg font-black text-slate-900 mt-0.5">
                ₹{formattedDayPrice}
                <span className="text-xs font-medium text-slate-500 ml-1">/ day</span>
              </div>
            </div>

            {formattedHourPrice && (
              <div className="text-right">
                <span className="text-[10px] text-slate-400 block font-medium">Hourly</span>
                <span className="text-xs font-bold text-slate-700">₹{formattedHourPrice}/hr</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-0">
        <Link
          to={`/farmer/equipment/${id}`}
          className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-emerald-700 text-slate-800 hover:text-white text-xs font-bold transition-all shadow-2xs group-hover:bg-emerald-700 group-hover:text-white"
        >
          <span>View Details & Book</span>
          <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
        </Link>
      </div>
    </div>
  )
}
