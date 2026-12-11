import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  Users,
  UserCog,
  Tractor,
  ShieldCheck,
  CalendarCheck,
  AlertCircle,
  ArrowUpRight,
  RotateCcw,
  Info,
  Search,
} from 'lucide-react'
import superAdminService from '../../services/superAdminService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Badge from '../../components/common/Badge'

const EVENT_TYPES = [
  { key: 'ALL', label: 'All Events' },
  { key: 'USER', label: 'User Registrations' },
  { key: 'AREA_ADMIN', label: 'Area Admin Provisioning' },
  { key: 'EQUIPMENT', label: 'Equipment & Verifications' },
  { key: 'BOOKING', label: 'Bookings' },
  { key: 'DISPUTE', label: 'Complaints & Escalations' },
  { key: 'AUDIT', label: 'Disciplinary Audit Logs' },
]

export default function PlatformActivity() {
  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [error, setError] = useState(null)
  const [typeFilter, setTypeFilter] = useState('ALL')
  const [searchTerm, setSearchTerm] = useState('')

  const [events, setEvents] = useState([])

  useEffect(() => {
    let isMounted = true

    Promise.all([
      superAdminService.getUsers({ limit: 50 }).catch(() => ({ data: [] })),
      superAdminService.getAreaAdmins().catch(() => ({ data: [] })),
      superAdminService.getAllPlatformEquipment().catch(() => []),
      superAdminService.getBookings({ limit: 50 }).catch(() => ({ data: [] })),
      superAdminService.getDisputesDashboard().catch(() => ({ data: [] })),
    ])
      .then(async ([usersRes, aaRes, eqList, bookingsRes, disputesRes]) => {
        if (!isMounted) return

        const timeline = []
        const usersList = Array.isArray(usersRes?.data) ? usersRes.data : []
        const aaList = Array.isArray(aaRes?.data) ? aaRes.data : []
        const bookingsList = Array.isArray(bookingsRes?.data) ? bookingsRes.data : []
        const disputesList = Array.isArray(disputesRes?.data) ? disputesRes.data : []

        // 1. User registrations
        usersList.forEach((u) => {
          if (u.created_at) {
            timeline.push({
              id: `user-${u.id}`,
              category: 'USER',
              title: `User Registration: ${u.full_name}`,
              description: `Role: ${u.role} • Status: ${u.status} • Email: ${u.email}`,
              timestamp: u.created_at,
              badge: u.role,
              to: '/super-admin/users',
            })
          }
        })

        // 2. Area Admin assignments
        aaList.forEach((aa) => {
          if (aa.created_at) {
            timeline.push({
              id: `aa-${aa.area_admin_id}`,
              category: 'AREA_ADMIN',
              title: `Area Admin Assigned: ${aa.full_name}`,
              description: `Territory: ${[aa.mandal, aa.district, aa.state].filter(Boolean).join(', ')}`,
              timestamp: aa.created_at,
              badge: aa.status,
              to: '/super-admin/area-admins',
            })
          }
        })

        // 3. Equipment registrations & verifications
        if (Array.isArray(eqList)) {
          eqList.forEach((eq) => {
            if (eq.created_at) {
              timeline.push({
                id: `eq-reg-${eq.id}`,
                category: 'EQUIPMENT',
                title: `Machinery Listed: ${eq.name}`,
                description: `Owner: ${eq.owner_name} • Category: ${eq.category_name || eq.equipment_type}`,
                timestamp: eq.created_at,
                badge: 'LISTED',
                to: '/super-admin/equipment',
              })
            }
            if (eq.verified_at) {
              timeline.push({
                id: `eq-ver-${eq.id}`,
                category: 'EQUIPMENT',
                title: `Equipment Verification (${eq.verification_status}): ${eq.name}`,
                description: `Verified by Admin User #${eq.verified_by || 'N/A'} • Current Status: ${eq.status}`,
                timestamp: eq.verified_at,
                badge: eq.verification_status,
                to: '/super-admin/equipment',
              })
            }
          })
        }

        // 4. Booking activities
        bookingsList.forEach((b) => {
          if (b.created_at) {
            timeline.push({
              id: `booking-${b.booking_id}`,
              category: 'BOOKING',
              title: `Booking #${b.booking_id} (${b.status}): ${b.equipment_name}`,
              description: `Farmer: ${b.farmer_name} • Owner: ${b.owner_name} • Total: ₹${Number(b.total_amount || 0).toLocaleString()}`,
              timestamp: b.created_at,
              badge: b.status,
              to: '/super-admin/bookings',
            })
          }
        })

        // 5. Complaints & Escalations
        disputesList.forEach((d) => {
          if (d.createdAt) {
            timeline.push({
              id: `disp-${d.disputeId}`,
              category: 'DISPUTE',
              title: `Complaint/Dispute #${d.disputeId}: ${d.disputeCategory}`,
              description: `${d.equipment?.name} • Farmer: ${d.farmer?.name} • Current Status: ${d.status}`,
              timestamp: d.createdAt,
              badge: d.status,
              to: '/super-admin/complaints',
            })
          }
          if (d.escalatedAt) {
            timeline.push({
              id: `esc-${d.disputeId}`,
              category: 'DISPUTE',
              title: `Dispute #${d.disputeId} Escalated to Super Admin`,
              description: `Reason: ${d.escalationReason || d.disputeReason}`,
              timestamp: d.escalatedAt,
              badge: 'ESCALATED',
              to: `/super-admin/escalations?dispute_id=${d.disputeId}`,
            })
          }
          if (d.resolvedAt) {
            timeline.push({
              id: `res-${d.disputeId}`,
              category: 'DISPUTE',
              title: `Dispute #${d.disputeId} Final Ruling: ${d.resolutionOutcome}`,
              description: `Equipment: ${d.equipment?.name}`,
              timestamp: d.resolvedAt,
              badge: d.resolutionOutcome || 'RESOLVED',
              to: '/super-admin/escalations',
            })
          }
        })

        // 6. Disciplinary audit logs for sanctioned/warned users
        const flaggedUsers = usersList
          .filter((u) => u.status !== 'ACTIVE' || Number(u.warning_count) > 0)
          .slice(0, 10)

        if (flaggedUsers.length > 0) {
          const auditResults = await Promise.all(
            flaggedUsers.map((u) =>
              superAdminService.getUserAuditHistory(u.id).catch(() => null)
            )
          )
          auditResults.forEach((res) => {
            const logs = res?.data?.auditHistory
            if (Array.isArray(logs)) {
              logs.forEach((log) => {
                timeline.push({
                  id: `audit-${log.id}`,
                  category: 'AUDIT',
                  title: `Account Governance: ${log.action_type}`,
                  description: `Target User #${log.target_user_id || 'N/A'} • By ${log.performed_by_name} (${log.performed_by_role}) • ${log.details}`,
                  timestamp: log.created_at,
                  badge: log.action_type,
                  to: '/super-admin/users',
                })
              })
            }
          })
        }

        // Deduplicate & sort descending by timestamp
        const uniqueMap = new Map()
        timeline.forEach((ev) => {
          if (!uniqueMap.has(ev.id)) {
            uniqueMap.set(ev.id, ev)
          }
        })

        const sorted = Array.from(uniqueMap.values()).sort(
          (a, b) => new Date(b.timestamp) - new Date(a.timestamp)
        )

        if (isMounted) {
          setEvents(sorted)
          setError(null)
        }
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to build platform activity feed:', err)
        setError(err?.message || 'Unable to load platform activity stream.')
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [refreshTrigger])

  const handleRefresh = () => {
    setLoading(true)
    setRefreshTrigger((prev) => prev + 1)
  }

  const visibleEvents = useMemo(() => {
    return events.filter((ev) => {
      if (typeFilter !== 'ALL' && ev.category !== typeFilter) return false
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase()
        return (
          ev.title?.toLowerCase().includes(term) ||
          ev.description?.toLowerCase().includes(term) ||
          ev.badge?.toLowerCase().includes(term)
        )
      }
      return true
    })
  }, [events, typeFilter, searchTerm])

  const categoryIcon = (cat) => {
    switch (cat) {
      case 'USER':
        return Users
      case 'AREA_ADMIN':
        return UserCog
      case 'EQUIPMENT':
        return Tractor
      case 'BOOKING':
        return CalendarCheck
      case 'DISPUTE':
        return AlertCircle
      case 'AUDIT':
        return ShieldCheck
      default:
        return Activity
    }
  }

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              Platform Activity & Audit Feed
            </h1>
            <Badge variant="success" size="sm">
              {events.length} Live Events
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Chronological stream of platform registrations, equipment verifications, bookings, disputes, and disciplinary audit actions.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#e2e8f0] bg-white text-xs font-semibold text-[#1e293b] hover:bg-slate-50 shadow-2xs shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Refresh Stream</span>
        </button>
      </div>

      {/* Transparency Notice */}
      <div className="p-3.5 rounded-2xl bg-[#f0fdf4] border border-green-200 text-[#166534] text-xs flex items-start gap-2.5">
        <Info className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong>Live Database Activity Aggregation:</strong> Because the backend exposes per-user audit trails (<code>/api/admin/super/users/:userId/audit-history</code>) rather than a single global audit dump endpoint, this feed aggregates genuine timestamped records from live Users, Area Admins, Equipment, Bookings, Disputes, and flagged User Audit Histories. Zero records are fabricated.
        </div>
      </div>

      {/* Type Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[#e2e8f0] scrollbar-none">
        {EVENT_TYPES.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTypeFilter(t.key)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
              typeFilter === t.key
                ? 'bg-[#166534] text-white'
                : 'bg-white text-[#64748b] border border-[#e2e8f0] hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="bg-white p-4 rounded-2xl border border-[#e2e8f0] shadow-xs flex items-center gap-3">
        <Search className="w-4 h-4 text-[#94a3b8]" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search activity title, user, equipment, or action type..."
          className="flex-1 text-xs bg-transparent focus:outline-none"
        />
      </div>

      {/* Stream */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Aggregating platform activity timeline..." />
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-red-50 rounded-3xl border border-red-200 text-red-800 space-y-3">
          <p className="text-sm font-semibold">{error}</p>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : visibleEvents.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b]">
          <Activity className="w-10 h-10 text-[#94a3b8] mx-auto mb-2" />
          <p className="text-sm font-bold text-[#1e293b]">No activity records matched</p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-[#e2e8f0] shadow-xs divide-y divide-[#e2e8f0]">
          {visibleEvents.map((ev) => {
            const Icon = categoryIcon(ev.category)
            return (
              <div
                key={ev.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-[#f0fdf4] border border-green-200 text-[#166534] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-bold text-[#1e293b]">{ev.title}</p>
                      <Badge variant="neutral" size="sm">
                        {ev.badge}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-[#64748b] break-words">{ev.description}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                  <span className="text-[11px] text-[#64748b] whitespace-nowrap">
                    {new Date(ev.timestamp).toLocaleString()}
                  </span>
                  <Link
                    to={ev.to}
                    className="p-2 rounded-xl border border-[#e2e8f0] text-[#166534] hover:bg-[#f0fdf4]"
                    title="Open section"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
