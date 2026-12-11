import { CheckCircle2, Clock, AlertTriangle, Scale, FileSearch, ArrowUpRight } from 'lucide-react'

/**
 * Renders only factual events that actually occurred on the dispute record and audit trail.
 * Never fabricates synthetic milestones.
 */
export default function DisputeTimeline({ dossier }) {
  if (!dossier) return null

  const events = []

  if (dossier.createdAt || dossier.created_at) {
    events.push({
      key: 'submitted',
      title: 'Complaint / Dispute Submitted',
      detail: `Category: ${dossier.disputeCategory || dossier.dispute_category || 'DISPUTE'}`,
      timestamp: dossier.createdAt || dossier.created_at,
      icon: Clock,
      tone: 'warning',
    })
  }

  if (dossier.assignedAreaAdmin || dossier.assigned_area_admin_id) {
    events.push({
      key: 'acknowledged',
      title: 'Assigned for Regional Review',
      detail: dossier.assignedAreaAdmin?.name
        ? `Area Administrator: ${dossier.assignedAreaAdmin.name}`
        : `Assigned Area Admin #${dossier.assigned_area_admin_id}`,
      timestamp: dossier.createdAt || dossier.created_at,
      icon: FileSearch,
      tone: 'info',
    })
  }

  if (dossier.investigationFindings || dossier.adminNotes || dossier.investigation_findings) {
    events.push({
      key: 'investigation',
      title: 'Investigation Notes / Findings Recorded',
      detail: dossier.recommendedAction
        ? `Recommended action: ${dossier.recommendedAction}`
        : 'Regional investigation observations updated.',
      timestamp: dossier.updatedAt || dossier.updated_at || dossier.createdAt || dossier.created_at,
      icon: FileSearch,
      tone: 'info',
    })
  }

  if (dossier.ownerExplanation || dossier.owner_explanation) {
    events.push({
      key: 'owner-response',
      title: 'Owner Explanation Recorded',
      detail: dossier.ownerExplanation || dossier.owner_explanation,
      timestamp: dossier.updatedAt || dossier.updated_at,
      icon: CheckCircle2,
      tone: 'info',
    })
  }

  if (Array.isArray(dossier.evidenceFiles) && dossier.evidenceFiles.length > 0) {
    events.push({
      key: 'evidence',
      title: 'Dispute Evidence Attached',
      detail: `${dossier.evidenceFiles.length} supporting file(s) logged in dossier.`,
      timestamp: dossier.evidenceFiles[dossier.evidenceFiles.length - 1]?.created_at,
      icon: CheckCircle2,
      tone: 'info',
    })
  }

  if (Array.isArray(dossier.auditTrail)) {
    for (const log of dossier.auditTrail) {
      events.push({
        key: `audit-${log.id}`,
        title: log.action_type?.replaceAll('_', ' ') || 'Dispute Event',
        detail: `${log.performed_by_name || 'Admin'} (${log.performed_by_role || 'ADMIN'}): ${log.details || ''}`,
        timestamp: log.created_at,
        icon:
          log.action_type === 'DISPUTE_ESCALATED'
            ? ArrowUpRight
            : log.action_type === 'FINAL_DECISION_ISSUED'
            ? Scale
            : AlertTriangle,
        tone: log.action_type === 'DISPUTE_ESCALATED' ? 'danger' : 'success',
      })
    }
  } else if (dossier.escalatedAt || dossier.escalated_at) {
    events.push({
      key: 'escalated',
      title: 'Escalated to Super Admin',
      detail: dossier.escalationReason || dossier.escalation_reason || 'Escalated for final review.',
      timestamp: dossier.escalatedAt || dossier.escalated_at,
      icon: ArrowUpRight,
      tone: 'danger',
    })
  }

  if (dossier.resolvedAt || dossier.resolved_at) {
    events.push({
      key: 'resolved',
      title: `Final Decision Recorded (${dossier.resolutionOutcome || dossier.resolution_outcome || 'RESOLVED'})`,
      detail: dossier.resolutionExplanation || dossier.resolution_explanation || 'Dispute adjudication finalized.',
      timestamp: dossier.resolvedAt || dossier.resolved_at,
      icon: CheckCircle2,
      tone: 'success',
    })
  }

  const toneStyles = {
    success: 'bg-[#f0fdf4] text-[#166534] border-green-200',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    danger: 'bg-red-50 text-red-700 border-red-200',
    info: 'bg-sky-50 text-sky-800 border-sky-200',
  }

  if (events.length === 0) return null

  return (
    <div className="space-y-3 text-left">
      <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748b]">
        Case Timeline & Audit Events ({events.length})
      </h4>
      <div className="space-y-2.5">
        {events.map((ev) => {
          const Icon = ev.icon
          return (
            <div key={ev.key} className="flex items-start gap-3 p-3 rounded-2xl border border-[#e2e8f0] bg-white">
              <div
                className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${
                  toneStyles[ev.tone] || toneStyles.info
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#1e293b]">{ev.title}</span>
                  {ev.timestamp && (
                    <span className="text-[10px] text-[#64748b]">
                      {new Date(ev.timestamp).toLocaleString()}
                    </span>
                  )}
                </div>
                {ev.detail && <p className="text-[11px] text-[#64748b] mt-0.5 leading-relaxed">{ev.detail}</p>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
