import { useState, useEffect, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Layers,
  PlusCircle,
  Search,
  RotateCcw,
  AlertCircle,
  Tractor,
  Users,
} from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import equipmentService from '../../services/equipmentService'
import OwnerEquipmentCard from '../../components/owner/OwnerEquipmentCard'
import EquipmentMediaModal from '../../components/owner/EquipmentMediaModal'
import OwnerDriverPoolModal from '../../components/owner/OwnerDriverPoolModal'

const TABS = [
  { key: 'all', label: 'All Machinery' },
  { key: 'available', label: 'Available' },
  { key: 'booked', label: 'Booked / In Use' },
  { key: 'maintenance', label: 'Maintenance / Inspection' },
  { key: 'pending', label: 'Pending Verification' },
]

export default function MyEquipment() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const currentTab = searchParams.get('tab') || 'all'

  const ownerId = user?.owner_id || user?.ownerId

  const [equipmentList, setEquipmentList] = useState([])
  const [loading, setLoading] = useState(Boolean(ownerId))
  const [error, setError] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')

  // Media Modal state
  const [mediaModalEquipment, setMediaModalEquipment] = useState(null)
  const [isMediaModalOpen, setIsMediaModalOpen] = useState(false)
  const [isDriverPoolOpen, setIsDriverPoolOpen] = useState(false)

  const fetchEquipment = async () => {
    if (!ownerId) return
    try {
      setLoading(true)
      setError(null)
      const res = await equipmentService.getEquipmentByOwner(ownerId)
      if (res?.success && Array.isArray(res.data)) {
        setEquipmentList(res.data)
      } else {
        setEquipmentList([])
      }
    } catch (err) {
      console.error('Failed to load owner equipment:', err)
      setError(err.message || 'Unable to load equipment fleet')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let isMounted = true
    if (!ownerId) {
      return
    }

    equipmentService
      .getEquipmentByOwner(ownerId)
      .then((res) => {
        if (isMounted) {
          if (res?.success && Array.isArray(res.data)) {
            setEquipmentList(res.data)
          } else {
            setEquipmentList([])
          }
          setLoading(false)
        }
      })
      .catch((err) => {
        if (isMounted) {
          console.error('Failed to load equipment:', err)
          setError(err.message || 'Unable to load equipment fleet')
          setLoading(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [ownerId])

  const handleTabChange = (key) => {
    if (key === 'all') {
      searchParams.delete('tab')
      setSearchParams(searchParams)
    } else {
      setSearchParams({ tab: key })
    }
  }

  // Filtered equipment list
  const filteredEquipment = useMemo(() => {
    let list = equipmentList

    if (currentTab === 'available') {
      list = list.filter((e) => e.status === 'AVAILABLE')
    } else if (currentTab === 'booked') {
      list = list.filter((e) => e.status === 'BOOKED' || e.status === 'IN_USE')
    } else if (currentTab === 'maintenance') {
      list = list.filter((e) => ['MAINTENANCE', 'UNDER_INSPECTION', 'DAMAGED'].includes(e.status))
    } else if (currentTab === 'pending') {
      list = list.filter((e) => e.verification_status === 'PENDING')
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim()
      list = list.filter(
        (e) =>
          e.name?.toLowerCase().includes(q) ||
          e.category_name?.toLowerCase().includes(q) ||
          e.equipment_type?.toLowerCase().includes(q) ||
          String(e.id).includes(q)
      )
    }

    return list
  }, [equipmentList, currentTab, searchQuery])

  // Handlers for card mutations
  const handleDeleted = (deletedId) => {
    setEquipmentList((prev) => prev.filter((e) => e.id !== deletedId))
  }

  const handleStatusUpdated = (equipmentId, newStatus) => {
    setEquipmentList((prev) =>
      prev.map((e) => (e.id === equipmentId ? { ...e, status: newStatus } : e))
    )
  }

  const handleManageMediaClick = (eq) => {
    setMediaModalEquipment(eq)
    setIsMediaModalOpen(true)
  }

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="p-2 bg-emerald-100 text-emerald-800 rounded-xl">
              <Layers className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              My Machinery Fleet
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Manage your listed tractors, harvesters, and implements, upload photographs, and track verification statuses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsDriverPoolOpen(true)}
            className="inline-flex items-center justify-center px-4 py-2.5 bg-white border border-slate-300 hover:border-[#166534] text-slate-800 rounded-xl text-xs font-bold shadow-2xs transition-colors cursor-pointer"
          >
            <Users className="w-4 h-4 mr-2 text-[#166534]" />
            <span>Manage My Drivers</span>
          </button>
          <Link
            to="/owner/equipment/new"
            className="inline-flex items-center justify-center px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-xs transition-colors shrink-0"
          >
            <PlusCircle className="w-4 h-4 mr-2" />
            <span>Add New Equipment</span>
          </Link>
        </div>
      </div>

      {/* Tabs and Search Controls */}
      <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex items-center overflow-x-auto pb-1 md:pb-0 scrollbar-none gap-1">
            {TABS.map((tab) => {
              const isActive = currentTab === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleTabChange(tab.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-emerald-700 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          {/* Search Box */}
          <div className="relative min-w-[220px] sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search machinery or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
            />
          </div>
        </div>
      </div>

      {/* Loading Skeletons */}
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-72 bg-white border border-slate-200 rounded-3xl animate-pulse p-4 space-y-4"
            >
              <div className="h-36 bg-slate-100 rounded-2xl" />
              <div className="h-4 bg-slate-200 rounded w-2/3" />
              <div className="h-3 bg-slate-100 rounded w-1/2" />
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div className="p-8 bg-red-50 border border-red-200 rounded-3xl text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
          <h4 className="text-sm font-bold text-red-900">Failed to load equipment fleet</h4>
          <p className="text-xs text-red-700 max-w-md mx-auto">{error}</p>
          <button
            type="button"
            onClick={fetchEquipment}
            className="inline-flex items-center px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
            <span>Try Again</span>
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && filteredEquipment.length === 0 && (
        <div className="p-10 sm:p-14 bg-white border border-slate-200 rounded-3xl text-center space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
            <Tractor className="w-8 h-8" />
          </div>
          <div className="max-w-md mx-auto">
            <h3 className="text-base font-bold text-slate-900">No machinery listings found</h3>
            <p className="text-xs text-slate-500 mt-1">
              {searchQuery
                ? 'No machinery matched your search filter. Try clearing the query.'
                : currentTab === 'all'
                ? "You haven't listed any equipment yet. Start by adding your first tractor, tiller, or harvester!"
                : `You currently do not have any equipment in "${currentTab}".`}
            </p>
          </div>
          {currentTab === 'all' && (
            <Link
              to="/owner/equipment/new"
              className="inline-flex items-center px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-colors shadow-xs"
            >
              <PlusCircle className="w-4 h-4 mr-2" />
              <span>List Your First Equipment</span>
            </Link>
          )}
        </div>
      )}

      {/* Equipment Cards Grid */}
      {!loading && !error && filteredEquipment.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {filteredEquipment.map((eq) => (
            <OwnerEquipmentCard
              key={eq.id}
              equipment={eq}
              onManageMedia={handleManageMediaClick}
              onDeleted={handleDeleted}
              onStatusUpdated={handleStatusUpdated}
            />
          ))}
        </div>
      )}

      {/* Media Management Modal */}
      {isMediaModalOpen && mediaModalEquipment && (
        <EquipmentMediaModal
          equipment={mediaModalEquipment}
          isOpen={isMediaModalOpen}
          onClose={() => {
            setIsMediaModalOpen(false)
            setMediaModalEquipment(null)
          }}
          onMediaChanged={fetchEquipment}
        />
      )}

      {/* Owner Driver Pool Management Modal */}
      <OwnerDriverPoolModal
        isOpen={isDriverPoolOpen}
        onClose={() => setIsDriverPoolOpen(false)}
      />
    </div>
  )
}
