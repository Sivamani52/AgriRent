import { useState, useEffect, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Tractor,
  AlertCircle,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Navigation,
  MapPin,
} from 'lucide-react'
import useLanguage from '../../hooks/useLanguage'
import equipmentService from '../../services/equipmentService'
import locationService from '../../services/locationService'
import EquipmentCard from '../../components/farmer/EquipmentCard'
import EquipmentFilters from '../../components/farmer/EquipmentFilters'
import SpeakButton from '../../components/common/SpeakButton'
import { CardGridSkeleton } from '../../components/common/Skeleton'

const ITEMS_PER_PAGE = 12

export default function FindEquipment() {
  const { language, t } = useLanguage()
  const [equipmentList, setEquipmentList] = useState([])
  const [categories, setCategories] = useState([])
  const [districts, setDistricts] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  const [filters, setFilters] = useState({
    name: '',
    category_id: '',
    district: '',
    max_price_per_day: '',
    sort_by: 'nearest',
  })
  const [searchMeta, setSearchMeta] = useState(null)
  const [currentPage, setCurrentPage] = useState(1)

  useEffect(() => {
    let isMounted = true

    const loadFiltersData = async () => {
      try {
        const [catRes, locRes] = await Promise.all([
          equipmentService.getCategories({ status: 'ACTIVE' }),
          locationService.getLocations({ limit: 200 }),
        ])

        if (isMounted) {
          if (catRes.success && Array.isArray(catRes.data)) {
            setCategories(catRes.data)
          }
          if (locRes.success && Array.isArray(locRes.data)) {
            const uniqueDistricts = [
              ...new Set(locRes.data.map((l) => l.district).filter(Boolean)),
            ].sort((a, b) => a.localeCompare(b))
            setDistricts(uniqueDistricts)
          }
        }
      } catch {
        // non-blocking
      }
    }

    loadFiltersData()
    return () => {
      isMounted = false
    }
  }, [])

  const fetchEquipment = useCallback(async (activeFilters) => {
    try {
      setIsLoading(true)
      setError(null)

      const params = {
        limit: 100,
        sort_by: activeFilters.sort_by || 'nearest',
      }
      if (activeFilters.name) params.name = activeFilters.name
      if (activeFilters.category_id) params.category_id = activeFilters.category_id
      if (activeFilters.district) params.district = activeFilters.district
      if (activeFilters.max_price_per_day) {
        params.max_price_per_day = activeFilters.max_price_per_day
      }

      const res = await equipmentService.searchEquipment(params)

      if (res.success && Array.isArray(res.data)) {
        setEquipmentList(res.data)
        setSearchMeta(res.searchMeta || null)
      } else {
        setEquipmentList([])
        setSearchMeta(null)
      }
    } catch (err) {
      setError(err.message || t('common.retry'))
      setEquipmentList([])
    } finally {
      setIsLoading(false)
    }
  }, [t])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchEquipment(filters)
    }, 250)

    return () => clearTimeout(timer)
  }, [filters, fetchEquipment])

  const handleResetFilters = () => {
    setFilters({
      name: '',
      category_id: '',
      district: '',
      max_price_per_day: '',
      sort_by: 'nearest',
    })
    setCurrentPage(1)
  }

  const handleFilterChange = (newFilters) => {
    setFilters(newFilters)
    setCurrentPage(1)
  }

  const sortedEquipment = useMemo(() => {
    const items = [...equipmentList]
    if (filters.sort_by === 'price_asc') {
      items.sort((a, b) => Number(a.price_per_day || 0) - Number(b.price_per_day || 0))
    } else if (filters.sort_by === 'price_desc') {
      items.sort((a, b) => Number(b.price_per_day || 0) - Number(a.price_per_day || 0))
    } else if (filters.sort_by === 'name_asc') {
      items.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')))
    }
    return items
  }, [equipmentList, filters.sort_by])

  const totalPages = Math.max(1, Math.ceil(sortedEquipment.length / ITEMS_PER_PAGE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedEquipment = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE
    return sortedEquipment.slice(start, start + ITEMS_PER_PAGE)
  }, [sortedEquipment, safePage])

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            {t('farmer.search.heading')}
          </h1>
          <p className="text-sm text-slate-600 mt-1">{t('farmer.search.subheading')}</p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <SpeakButton text={`${t('farmer.search.heading')} ${t('farmer.search.subheading')}`} />
          <span className="text-xs sm:text-sm text-slate-600 font-bold">
            {t('farmer.search.availableNear')}: <strong className="text-[#166534]">{sortedEquipment.length}</strong>
          </span>
        </div>
      </div>

      <EquipmentFilters
        categories={categories}
        districts={districts}
        filters={filters}
        onChange={handleFilterChange}
        onReset={handleResetFilters}
        onSearchSubmit={() => fetchEquipment(filters)}
      />

      {!isLoading && !error && (
        searchMeta?.hasReferenceCoordinates ? (
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-[#f0fdf4] border border-green-300 text-xs sm:text-sm text-[#14532d]">
            <div className="flex items-center gap-2">
              <Navigation className="w-4 h-4 text-[#166534] shrink-0" />
              <span>
                <strong>{t('farmer.search.nearestLabel')}</strong> &mdash;{' '}
                {language === 'te'
                  ? `${searchMeta.referenceLocation} నుండి దూరం ప్రకారం`
                  : `Sorted by distance from ${searchMeta.referenceLocation}`}
              </span>
            </div>
            <Link to="/profile" className="text-xs font-bold text-[#166534] underline">
              {language === 'te' ? 'ఊరు మార్చండి' : 'Change Location'}
            </Link>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-slate-100 border border-slate-200 text-xs sm:text-sm text-slate-700">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-slate-500 shrink-0" />
              <span>
                {language === 'te'
                  ? 'దూరం లెక్కింపు కోసం మీ ప్రొఫైల్‌లో ఊరు ఎంచుకోండి.'
                  : 'Set your village location in Profile to sort machines nearest to you.'}
              </span>
            </div>
            <Link to="/profile" className="text-xs font-bold text-[#166534] underline">
              {t('common.myProfile')}
            </Link>
          </div>
        )
      )}

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center justify-between gap-3 text-red-800 text-sm">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            <span className="font-semibold">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchEquipment(filters)}
            className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer shrink-0"
          >
            {t('common.retry')}
          </button>
        </div>
      )}

      {isLoading ? (
        <CardGridSkeleton count={8} />
      ) : paginatedEquipment.length > 0 ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {paginatedEquipment.map((item) => (
              <EquipmentCard key={item.id} equipment={item} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 px-4 py-3 text-xs sm:text-sm text-slate-600">
              <span>
                Page <strong className="text-slate-900">{safePage}</strong> / <strong>{totalPages}</strong>
              </span>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center px-4 py-2 rounded-xl border border-slate-200 bg-white font-bold text-slate-700 disabled:opacity-40 cursor-pointer min-h-[40px]"
                >
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  <span>{language === 'te' ? 'వెనుకకు' : 'Previous'}</span>
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center px-4 py-2 rounded-xl border border-slate-200 bg-white font-bold text-slate-700 disabled:opacity-40 cursor-pointer min-h-[40px]"
                >
                  <span>{language === 'te' ? 'తర్వాత' : 'Next'}</span>
                  <ChevronRight className="w-4 h-4 ml-1" />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-3xl p-10 border border-slate-200 text-center space-y-4">
          <div className="w-16 h-16 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto">
            <Tractor className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">{t('farmer.search.noResults')}</h3>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center px-5 py-2.5 bg-[#166534] text-white rounded-2xl text-sm font-bold hover:bg-[#14532d] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            <span>{t('common.reset')}</span>
          </button>
        </div>
      )}
    </div>
  )
}
