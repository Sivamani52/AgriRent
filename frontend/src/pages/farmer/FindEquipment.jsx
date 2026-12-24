import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  Tractor,
  AlertCircle,
  RotateCcw,
  Sparkles,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import equipmentService from '../../services/equipmentService'
import locationService from '../../services/locationService'
import EquipmentCard from '../../components/farmer/EquipmentCard'
import EquipmentFilters from '../../components/farmer/EquipmentFilters'
import { CardGridSkeleton } from '../../components/common/Skeleton'

const ITEMS_PER_PAGE = 12

export default function FindEquipment() {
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
    sort_by: '',
  })
  const [currentPage, setCurrentPage] = useState(1)

  // Load auxiliary filter data (categories and districts)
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
        // non-blocking for auxiliary filter lists
      }
    }

    loadFiltersData()
    return () => {
      isMounted = false
    }
  }, [])

  // Fetch equipment based on active filters
  const fetchEquipment = useCallback(async (activeFilters) => {
    try {
      setIsLoading(true)
      setError(null)

      const hasFilters = Boolean(
        activeFilters.name ||
          activeFilters.category_id ||
          activeFilters.district ||
          activeFilters.max_price_per_day
      )

      let res
      if (hasFilters) {
        const params = {
          limit: 60,
        }
        if (activeFilters.name) params.name = activeFilters.name
        if (activeFilters.category_id) params.category_id = activeFilters.category_id
        if (activeFilters.district) params.district = activeFilters.district
        if (activeFilters.max_price_per_day) {
          params.max_price_per_day = activeFilters.max_price_per_day
        }

        res = await equipmentService.searchEquipment(params)
      } else {
        res = await equipmentService.getAvailableEquipment()
      }

      if (res.success && Array.isArray(res.data)) {
        setEquipmentList(res.data)
      } else {
        setEquipmentList([])
      }
    } catch (err) {
      setError(err.message || 'Failed to load equipment. Please check your connection.')
      setEquipmentList([])
    } finally {
      setIsLoading(false)
    }
  }, [])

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
      sort_by: '',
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
    <div className="space-y-6">
      {/* Page Title & Intro */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Find Agricultural Equipment
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
              <Sparkles className="w-3 h-3 mr-1" />
              Verified Only
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Browse verified tractors, harvesters, rotavators, and farm machinery available for rent.
          </p>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Showing <strong className="text-slate-900">{paginatedEquipment.length}</strong> of{' '}
          <strong className="text-slate-900">{sortedEquipment.length}</strong> available items
        </div>
      </div>

      {/* Filter Component */}
      <EquipmentFilters
        categories={categories}
        districts={districts}
        filters={filters}
        onChange={handleFilterChange}
        onReset={handleResetFilters}
      />

      {/* Error Alert */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-start space-x-3 text-red-800 text-sm">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-bold block">Unable to load equipment</span>
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchEquipment(filters)}
            className="text-xs font-bold underline hover:text-red-950 shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Equipment Cards Grid */}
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
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 px-4 py-3 text-xs text-slate-600">
              <span>
                Page <strong className="text-slate-900">{safePage}</strong> of{' '}
                <strong className="text-slate-900">{totalPages}</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Empty State */
        <div className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-12 text-center shadow-2xs space-y-3">
          <div className="w-16 h-16 rounded-3xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Tractor className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">No Equipment Matches Your Criteria</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            We couldn&apos;t find any verified machinery matching your current filters. Try resetting the price range or selecting all categories.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-xs transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
              <span>Reset All Filters</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
