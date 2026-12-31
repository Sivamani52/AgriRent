import { useState, useEffect, useCallback } from 'react'
import {
  HelpCircle,
  Search,
  MapPin,
  Phone,
  Mail,
  Clock,
  CheckCircle2,
  ArrowUpRight,
  RotateCcw,
  MessageSquareText,
} from 'lucide-react'
import toast from 'react-hot-toast'
import useLanguage from '../../hooks/useLanguage'
import allocationService from '../../services/allocationService'

const STATUS_OPTIONS = ['ALL', 'PENDING', 'IN_PROGRESS', 'RESOLVED', 'ESCALATED']

export default function AssistanceRequests() {
  const { t } = useLanguage()
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [selectedRequest, setSelectedRequest] = useState(null)
  const [nextStatus, setNextStatus] = useState('IN_PROGRESS')
  const [adminResponse, setAdminResponse] = useState('')
  const [saving, setSaving] = useState(false)

  const loadRequests = useCallback(async () => {
    setLoading(true)
    try {
      const params = {}
      if (statusFilter !== 'ALL') params.status = statusFilter
      if (search.trim()) params.search = search.trim()
      const res = await allocationService.getAssignedAssistanceRequests(params)
      if (res?.success && Array.isArray(res.data)) {
        setRequests(res.data)
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to load assistance requests')
    } finally {
      setLoading(false)
    }
  }, [statusFilter, search])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadRequests()
    })
    return () => {
      active = false
    }
  }, [loadRequests])

  const openHandleModal = (reqItem) => {
    setSelectedRequest(reqItem)
    setNextStatus(reqItem.status === 'PENDING' ? 'IN_PROGRESS' : reqItem.status)
    setAdminResponse(reqItem.admin_response || '')
  }

  const handleUpdate = async (e) => {
    e.preventDefault()
    if (!selectedRequest || saving) return

    if (nextStatus === 'RESOLVED' && !adminResponse.trim()) {
      toast.error('Please enter a short response note before marking as resolved.')
      return
    }

    setSaving(true)
    try {
      const res = await allocationService.updateAssistanceRequestStatus(selectedRequest.id, {
        status: nextStatus,
        admin_response: adminResponse.trim(),
      })
      if (res?.success) {
        toast.success(`Assistance request #${selectedRequest.id} updated to ${nextStatus}`)
        setSelectedRequest(null)
        await loadRequests()
      } else {
        toast.error(res?.message || 'Update failed')
      }
    } catch (err) {
      toast.error(err?.message || 'Update failed')
    } finally {
      setSaving(false)
    }
  }

  const badgeTone = (st) => {
    switch (st) {
      case 'RESOLVED':
        return 'bg-emerald-100 text-emerald-900 border-emerald-200'
      case 'IN_PROGRESS':
        return 'bg-blue-100 text-blue-900 border-blue-200'
      case 'ESCALATED':
        return 'bg-purple-100 text-purple-900 border-purple-200'
      default:
        return 'bg-amber-100 text-amber-900 border-amber-200'
    }
  }

  return (
    <div className="space-y-6 text-left">
      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#f0fdf4] border border-green-200 text-[#166534] flex items-center justify-center shrink-0">
            <HelpCircle className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900">
              {t('aa.assist.title')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">{t('aa.assist.subtitle')}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadRequests}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-sm font-bold text-slate-800 min-h-[44px] cursor-pointer shrink-0"
        >
          <RotateCcw className="w-4 h-4" />
          <span>{t('common.refresh')}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_OPTIONS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#166534] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {st === 'ALL' ? 'All Requests' : t(`assist.status.${st}`)}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search farmer, owner, keyword..."
            className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#166534]"
          />
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : requests.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-10 text-center space-y-2">
          <MessageSquareText className="w-10 h-10 text-slate-400 mx-auto" />
          <p className="text-base font-extrabold text-slate-800">
            No assistance requests match this filter
          </p>
          <p className="text-xs sm:text-sm text-slate-500">
            Requests sent by farmers and equipment owners assigned to you will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {requests.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-black text-slate-900">
                      #{item.id} &bull; {item.requester_name}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                      {item.requester_role}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#f0fdf4] text-[#166534] border border-green-200 text-[11px] font-bold">
                      {t(`assist.cat.${item.category}`)}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${badgeTone(
                        item.status
                      )}`}
                    >
                      {t(`assist.status.${item.status}`)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-[#166534]" />
                      {item.requester_phone}
                    </span>
                    {item.requester_email && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5 text-[#166534]" />
                        {item.requester_email}
                      </span>
                    )}
                    {(item.requester_village || item.requester_district) && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#166534]" />
                        {[item.requester_village, item.requester_mandal, item.requester_district]
                          .filter(Boolean)
                          .join(', ')}
                        {item.assigned_distance_km !== null &&
                        item.assigned_distance_km !== undefined
                          ? ` (~${Number(item.assigned_distance_km)} km approx.)`
                          : ''}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openHandleModal(item)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs sm:text-sm font-bold min-h-[42px] cursor-pointer shrink-0"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Respond / Update</span>
                </button>
              </div>

              <p className="text-sm text-slate-800 bg-slate-50 rounded-xl p-3 border border-slate-200/70">
                {item.description}
              </p>

              {item.attachment_url && (
                <div>
                  <a
                    href={item.attachment_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#166534] border border-slate-200"
                  >
                    <span>View User Attachment</span>
                  </a>
                </div>
              )}

              {item.admin_response && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-950">
                  <span className="font-extrabold">Admin Response: </span>
                  {item.admin_response}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  Submitted: {new Date(item.created_at).toLocaleString()}
                </span>
                {item.resolved_at && (
                  <span>Resolved: {new Date(item.resolved_at).toLocaleString()}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Update Status Modal */}
      {selectedRequest && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-2xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl w-full max-w-lg p-5 sm:p-6 space-y-4">
            <h2 className="text-lg font-black text-slate-900">
              Update Request #{selectedRequest.id} &mdash; {selectedRequest.requester_name}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200">
              {selectedRequest.description}
            </p>

            <form onSubmit={handleUpdate} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">Status</label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold text-slate-900"
                >
                  <option value="PENDING">{t('assist.status.PENDING')}</option>
                  <option value="IN_PROGRESS">{t('assist.status.IN_PROGRESS')}</option>
                  <option value="RESOLVED">{t('assist.status.RESOLVED')}</option>
                  <option value="ESCALATED">{t('assist.status.ESCALATED')}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Response / Resolution Note
                </label>
                <textarea
                  rows={4}
                  value={adminResponse}
                  onChange={(e) => setAdminResponse(e.target.value)}
                  placeholder="Enter instructions, call outcome, or resolution note for the farmer/owner..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900"
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedRequest(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-700 cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532d] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
                >
                  {nextStatus === 'ESCALATED' ? (
                    <ArrowUpRight className="w-4 h-4" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>{saving ? 'Saving...' : 'Save Update'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
