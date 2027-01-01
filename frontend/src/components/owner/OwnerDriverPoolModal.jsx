import { useState, useEffect } from 'react'
import { X, Users, Plus, Trash2, CalendarOff, CheckCircle2, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import equipmentService from '../../services/equipmentService'

export default function OwnerDriverPoolModal({ isOpen, onClose }) {
  const [drivers, setDrivers] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [newLabel, setNewLabel] = useState('')
  const [newExp, setNewExp] = useState('')
  const [newDateInput, setNewDateInput] = useState('')
  const [newUnavailableDates, setNewUnavailableDates] = useState([])

  useEffect(() => {
    let isMounted = true
    if (!isOpen) return undefined

    const t = setTimeout(() => {
      if (isMounted) setLoading(true)
      equipmentService
        .getOwnerDrivers()
        .then((res) => {
          if (isMounted && res?.success && Array.isArray(res.data)) {
            setDrivers(res.data)
          }
        })
        .catch(() => {
          if (isMounted) toast.error('Unable to load your driver pool')
        })
        .finally(() => {
          if (isMounted) setLoading(false)
        })
    }, 0)

    return () => {
      isMounted = false
      clearTimeout(t)
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleAddUnavailableDate = () => {
    if (!newDateInput || !/^\d{4}-\d{2}-\d{2}$/.test(newDateInput)) return
    if (!newUnavailableDates.includes(newDateInput)) {
      setNewUnavailableDates((prev) => [...prev, newDateInput].sort())
    }
    setNewDateInput('')
  }

  const handleCreateDriver = async (e) => {
    e.preventDefault()
    if (!newLabel.trim() || newLabel.trim().length < 2) {
      toast.error('Enter an operator label (at least 2 characters, e.g. Senior Operator #1)')
      return
    }
    try {
      setSaving(true)
      const res = await equipmentService.createOwnerDriver({
        driver_label: newLabel.trim(),
        experience_summary: newExp.trim() || undefined,
        unavailable_dates: newUnavailableDates,
      })
      if (res?.success && res.data) {
        setDrivers((prev) => [...prev, res.data])
        setNewLabel('')
        setNewExp('')
        setNewUnavailableDates([])
        toast.success('Driver added to your pool!')
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to add driver')
    } finally {
      setSaving(false)
    }
  }

  const handleToggleActive = async (drv) => {
    try {
      const nextActive = !drv.is_active
      const res = await equipmentService.updateOwnerDriver(drv.id, { is_active: nextActive })
      if (res?.success && res.data) {
        setDrivers((prev) => prev.map((d) => (d.id === drv.id ? res.data : d)))
        toast.success(nextActive ? 'Driver marked active' : 'Driver paused cleanly')
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to update driver')
    }
  }

  const handleDeleteDriver = async (driverId) => {
    try {
      await equipmentService.deleteOwnerDriver(driverId)
      setDrivers((prev) => prev.filter((d) => d.id !== driverId))
      toast.success('Driver removed')
    } catch (err) {
      toast.error(err?.message || 'Failed to delete driver')
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-3xl border border-slate-200 max-w-xl w-full p-6 shadow-2xl space-y-5 text-left my-8">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#166534] flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900">Manage My Drivers</h2>
              <p className="text-xs text-slate-500">
                Add one or more operators to avoid overlapping driver bookings on your machinery.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Add Driver Form */}
        <form onSubmit={handleCreateDriver} className="p-4 rounded-2xl bg-[#f8fafc] border border-slate-200 space-y-3">
          <p className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
            Add New Driver / Operator Slot
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Operator Label (e.g. Operator #1 - Tractor)"
              className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white"
              required
            />
            <input
              type="text"
              value={newExp}
              onChange={(e) => setNewExp(e.target.value)}
              placeholder="Experience summary (optional)"
              className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
              <CalendarOff className="w-3.5 h-3.5 text-amber-600" />
              Unavailable Dates:
            </span>
            <input
              type="date"
              value={newDateInput}
              onChange={(e) => setNewDateInput(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-300 bg-white"
            />
            <button
              type="button"
              onClick={handleAddUnavailableDate}
              className="px-2.5 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-xs font-bold text-slate-800 cursor-pointer"
            >
              Add Off-Day
            </button>
          </div>
          {newUnavailableDates.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {newUnavailableDates.map((d) => (
                <span
                  key={d}
                  className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-semibold"
                >
                  {d}
                </span>
              ))}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold cursor-pointer"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              <span>Add Driver to Pool</span>
            </button>
          </div>
        </form>

        {/* Existing Drivers List */}
        <div className="space-y-2.5 max-h-64 overflow-y-auto">
          {loading ? (
            <div className="p-6 text-center text-xs text-slate-500">Loading drivers...</div>
          ) : drivers.length === 0 ? (
            <div className="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center text-xs text-slate-600">
              No custom driver slots saved yet. When you accept a driver booking, AgriRent auto-assigns an operator slot or uses the pool configured here.
            </div>
          ) : (
            drivers.map((drv) => (
              <div
                key={drv.id}
                className="p-3.5 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">{drv.driver_label}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        drv.is_active
                          ? 'bg-emerald-100 text-[#166534]'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {drv.is_active ? 'Active' : 'Paused'}
                    </span>
                  </div>
                  {drv.experience_summary && (
                    <p className="text-xs text-slate-600 mt-0.5">{drv.experience_summary}</p>
                  )}
                  {Array.isArray(drv.unavailable_dates) && drv.unavailable_dates.length > 0 && (
                    <p className="text-[11px] text-amber-800 mt-0.5">
                      Off dates: {drv.unavailable_dates.join(', ')}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleActive(drv)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#166534]" />
                    <span>{drv.is_active ? 'Pause' : 'Activate'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteDriver(drv.id)}
                    aria-label="Remove driver"
                    className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
