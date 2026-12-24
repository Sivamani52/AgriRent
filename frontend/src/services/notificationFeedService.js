import bookingService from './bookingService'
import paymentService from './paymentService'
import equipmentService from './equipmentService'
import areaAdminService from './areaAdminService'
import superAdminService from './superAdminService'

function buildFarmerNotifications(bookings = [], payments = [], refunds = []) {
  const items = []

  bookings.forEach((b) => {
    const id = b.booking_id || b.id
    const eqName = b.equipment_name || 'Equipment'
    const ts = b.updated_at || b.created_at
    if (!ts) return

    if (b.status === 'ACCEPTED') {
      items.push({
        id: `bk-acc-${id}`,
        category: 'BOOKING',
        title: `Booking #${id} Accepted`,
        message: `Owner accepted your booking for ${eqName}. Pay the 20% advance (₹${Number(b.advance_amount || 0).toLocaleString('en-IN')}) to confirm.`,
        timestamp: ts,
        referenceType: 'BOOKING',
        referenceId: id,
        to: `/farmer/payments?booking_id=${id}`,
        priority: 'ACTION',
      })
    } else if (b.status === 'REJECTED') {
      items.push({
        id: `bk-rej-${id}`,
        category: 'BOOKING',
        title: `Booking #${id} Declined`,
        message: `${eqName} booking was declined by owner.${b.cancellation_reason ? ` Reason: ${b.cancellation_reason}` : ''}`,
        timestamp: ts,
        referenceType: 'BOOKING',
        referenceId: id,
        to: '/farmer/bookings',
        priority: 'WARNING',
      })
    } else if (b.status === 'CANCELLED') {
      items.push({
        id: `bk-can-${id}`,
        category: 'BOOKING',
        title: `Booking #${id} Cancelled`,
        message: `${eqName} booking was cancelled.${b.cancellation_reason ? ` Reason: ${b.cancellation_reason}` : ''}`,
        timestamp: ts,
        referenceType: 'BOOKING',
        referenceId: id,
        to: '/farmer/bookings',
        priority: 'INFO',
      })
    } else if (b.status === 'CONFIRMED') {
      items.push({
        id: `bk-conf-${id}`,
        category: 'INSPECTION',
        title: `Booking #${id} Confirmed — Ready for Handover`,
        message: `20% advance verified for ${eqName}. Complete Stage 1 initial inspection and confirm handover.`,
        timestamp: ts,
        referenceType: 'INSPECTION',
        referenceId: id,
        to: `/farmer/inspections/${id}`,
        priority: 'ACTION',
      })
    } else if (b.status === 'IN_PROGRESS') {
      items.push({
        id: `bk-prog-${id}`,
        category: 'INSPECTION',
        title: `Rental Active (#${id})`,
        message: `Handover completed for ${eqName}. Submit Stage 2 return inspection when returning machinery.`,
        timestamp: ts,
        referenceType: 'INSPECTION',
        referenceId: id,
        to: `/farmer/inspections/${id}`,
        priority: 'INFO',
      })
    } else if (b.status === 'COMPLETED') {
      items.push({
        id: `bk-comp-${id}`,
        category: 'INSPECTION',
        title: `Rental Completed (#${id})`,
        message: `Return inspection finalized and ${eqName} rental marked COMPLETED.`,
        timestamp: ts,
        referenceType: 'INSPECTION',
        referenceId: id,
        to: `/farmer/inspections/${id}`,
        priority: 'SUCCESS',
      })
    } else if (b.status === 'DISPUTED') {
      items.push({
        id: `bk-disp-${id}`,
        category: 'DISPUTE',
        title: `Return Damage Dispute (#${id})`,
        message: `Return inspection for ${eqName} flagged damage and routed to Area Admin review.`,
        timestamp: ts,
        referenceType: 'DISPUTE',
        referenceId: id,
        to: '/farmer/disputes',
        priority: 'WARNING',
      })
    }
  })

  payments.forEach((p) => {
    const pid = p.payment_id || p.id
    const ts = p.verified_at || p.auto_rejected_at || p.submitted_at
    if (!ts) return

    if (p.payment_status === 'PAYMENT_PENDING') {
      items.push({
        id: `pay-pend-${pid}`,
        category: 'PAYMENT',
        title: `Advance Payment Submitted (#${pid})`,
        message: `₹${Number(p.amount || 0).toLocaleString('en-IN')} via ${p.payment_method} is awaiting owner verification.`,
        timestamp: ts,
        referenceType: 'PAYMENT',
        referenceId: pid,
        to: '/farmer/payments',
        priority: 'INFO',
      })
    } else if (p.payment_status === 'PAYMENT_VERIFIED' || p.payment_status === 'VERIFIED') {
      items.push({
        id: `pay-ver-${pid}`,
        category: 'PAYMENT',
        title: `Payment Verified (Booking #${p.booking_id})`,
        message: `Owner verified your ₹${Number(p.amount || 0).toLocaleString('en-IN')} advance payment.`,
        timestamp: ts,
        referenceType: 'PAYMENT',
        referenceId: pid,
        to: '/farmer/payments',
        priority: 'SUCCESS',
      })
    } else if (
      p.payment_status === 'PAYMENT_REJECTED' ||
      p.payment_status === 'REJECTED' ||
      p.payment_status === 'AUTO_REJECTED'
    ) {
      items.push({
        id: `pay-rej-${pid}`,
        category: 'PAYMENT',
        title: `Payment Rejected (Booking #${p.booking_id})`,
        message: `Advance payment was rejected.${p.rejection_reason ? ` Reason: ${p.rejection_reason}` : ''}`,
        timestamp: ts,
        referenceType: 'PAYMENT',
        referenceId: pid,
        to: '/farmer/refunds',
        priority: 'WARNING',
      })
    } else if (p.payment_status === 'REFUNDED') {
      items.push({
        id: `pay-ref-${pid}`,
        category: 'REFUND',
        title: `Payment Refunded (Booking #${p.booking_id})`,
        message: `Advance payment of ₹${Number(p.amount || 0).toLocaleString('en-IN')} has been refunded.`,
        timestamp: p.refund_verified_at || ts,
        referenceType: 'REFUND',
        referenceId: pid,
        to: '/farmer/refunds',
        priority: 'SUCCESS',
      })
    }
  })

  refunds.forEach((r) => {
    const ts = r.refund_verified_at || r.refund_submitted_at || r.refund_required_at
    if (!ts) return
    if (r.refund_status === 'REFUND_SUBMITTED') {
      items.push({
        id: `ref-sub-${r.payment_id}`,
        category: 'REFUND',
        title: `Refund Submitted (Booking #${r.booking_id})`,
        message: `Owner recorded refund UTR ${r.refund_transaction_id || 'reference'}. Please confirm receipt within 24 hours.`,
        timestamp: ts,
        referenceType: 'REFUND',
        referenceId: r.payment_id,
        to: '/farmer/refunds',
        priority: 'ACTION',
      })
    } else if (r.refund_status === 'REFUND_DISPUTED') {
      items.push({
        id: `ref-disp-${r.payment_id}`,
        category: 'DISPUTE',
        title: `Refund Dispute Active (Booking #${r.booking_id})`,
        message: `Your dispute regarding ₹${Number(r.amount || 0).toLocaleString('en-IN')} refund is under review.`,
        timestamp: ts,
        referenceType: 'DISPUTE',
        referenceId: r.payment_id,
        to: '/farmer/disputes',
        priority: 'WARNING',
      })
    } else if (r.refund_status === 'REFUNDED') {
      items.push({
        id: `ref-done-${r.payment_id}`,
        category: 'REFUND',
        title: `Refund Completed (Booking #${r.booking_id})`,
        message: `Refund of ₹${Number(r.amount || 0).toLocaleString('en-IN')} confirmed complete.`,
        timestamp: ts,
        referenceType: 'REFUND',
        referenceId: r.payment_id,
        to: '/farmer/refunds',
        priority: 'SUCCESS',
      })
    }
  })

  return items
}

function buildOwnerNotifications(bookings = [], payments = [], refunds = [], equipment = []) {
  const items = []

  bookings.forEach((b) => {
    const id = b.booking_id || b.id
    const eqName = b.equipment_name || 'Machinery'
    const ts = b.updated_at || b.created_at
    if (!ts) return

    if (b.status === 'PENDING') {
      items.push({
        id: `obk-pend-${id}`,
        category: 'BOOKING',
        title: `New Booking Request #${id}`,
        message: `${b.farmer_name || 'A farmer'} requested ${eqName}. Accept or reject within 4 hours.`,
        timestamp: ts,
        referenceType: 'BOOKING',
        referenceId: id,
        to: '/owner/bookings?tab=requests',
        priority: 'ACTION',
      })
    } else if (b.status === 'CONFIRMED') {
      items.push({
        id: `obk-conf-${id}`,
        category: 'INSPECTION',
        title: `Handover Inspection Required (#${id})`,
        message: `Booking for ${eqName} is confirmed. Record Stage 1 initial inspection before releasing equipment.`,
        timestamp: ts,
        referenceType: 'INSPECTION',
        referenceId: id,
        to: `/owner/inspections/${id}`,
        priority: 'ACTION',
      })
    } else if (b.status === 'IN_PROGRESS') {
      items.push({
        id: `obk-prog-${id}`,
        category: 'INSPECTION',
        title: `Equipment Out on Rental (#${id})`,
        message: `${eqName} handover confirmed. Complete Stage 2 return inspection when returned.`,
        timestamp: ts,
        referenceType: 'INSPECTION',
        referenceId: id,
        to: `/owner/inspections/${id}`,
        priority: 'INFO',
      })
    } else if (b.status === 'DISPUTED') {
      items.push({
        id: `obk-disp-${id}`,
        category: 'DISPUTE',
        title: `Return Damage Dispute (#${id})`,
        message: `Booking #${id} (${eqName}) is in DISPUTED status for Area Admin review.`,
        timestamp: ts,
        referenceType: 'DISPUTE',
        referenceId: id,
        to: '/owner/disputes',
        priority: 'WARNING',
      })
    } else if (b.status === 'COMPLETED') {
      items.push({
        id: `obk-comp-${id}`,
        category: 'INSPECTION',
        title: `Rental Completed (#${id})`,
        message: `${eqName} returned cleanly and booking marked COMPLETED.`,
        timestamp: ts,
        referenceType: 'INSPECTION',
        referenceId: id,
        to: `/owner/inspections/${id}`,
        priority: 'SUCCESS',
      })
    }
  })

  payments.forEach((p) => {
    const pid = p.payment_id || p.id
    const ts = p.submitted_at
    if (p.payment_status === 'PAYMENT_PENDING' && ts) {
      items.push({
        id: `opay-pend-${pid}`,
        category: 'PAYMENT',
        title: `Verify Advance Payment (Booking #${p.booking_id})`,
        message: `${p.farmer_name || 'Farmer'} submitted ₹${Number(p.amount || 0).toLocaleString('en-IN')} (${p.transaction_id}). Verify within 12h grace window.`,
        timestamp: ts,
        referenceType: 'PAYMENT',
        referenceId: pid,
        to: '/owner/payments',
        priority: 'ACTION',
      })
    }
  })

  refunds.forEach((r) => {
    const ts = r.refund_verified_at || r.refund_submitted_at || r.refund_required_at
    if (!ts) return
    if (['REFUND_REQUIRED', 'REFUND_OUTSTANDING'].includes(r.refund_status)) {
      items.push({
        id: `oref-req-${r.payment_id}`,
        category: 'REFUND',
        title: `Refund Action Required (Booking #${r.booking_id})`,
        message: `Issue refund of ₹${Number(r.amount || 0).toLocaleString('en-IN')} within 24 hours and submit UTR.`,
        timestamp: ts,
        referenceType: 'REFUND',
        referenceId: r.payment_id,
        to: '/owner/refunds',
        priority: 'ACTION',
      })
    } else if (r.refund_status === 'REFUND_DISPUTED') {
      items.push({
        id: `oref-disp-${r.payment_id}`,
        category: 'DISPUTE',
        title: `Refund Disputed by Farmer (Booking #${r.booking_id})`,
        message: `Farmer disputed refund of ₹${Number(r.amount || 0).toLocaleString('en-IN')}. Review in Disputes portal.`,
        timestamp: ts,
        referenceType: 'DISPUTE',
        referenceId: r.payment_id,
        to: '/owner/disputes',
        priority: 'WARNING',
      })
    }
  })

  equipment.forEach((eq) => {
    if (!eq.verified_at && !eq.updated_at && !eq.created_at) return
    if (eq.verification_status === 'VERIFIED' || eq.verification_status === 'REJECTED') {
      items.push({
        id: `oeq-ver-${eq.id}-${eq.verification_status}`,
        category: 'EQUIPMENT',
        title: `Equipment ${eq.verification_status}: ${eq.name}`,
        message:
          eq.verification_status === 'VERIFIED'
            ? `${eq.name} is verified and live for farmer bookings.`
            : `${eq.name} verification was rejected. Check listing details.`,
        timestamp: eq.verified_at || eq.updated_at || eq.created_at,
        referenceType: 'EQUIPMENT',
        referenceId: eq.id,
        to: '/owner/equipment',
        priority: eq.verification_status === 'VERIFIED' ? 'SUCCESS' : 'WARNING',
      })
    }
  })

  return items
}

function buildAreaAdminNotifications(pendingEq = [], disputes = [], bookings = []) {
  const items = []

  pendingEq.forEach((eq) => {
    items.push({
      id: `aa-eq-${eq.id}`,
      category: 'EQUIPMENT',
      title: `Equipment Pending Verification: ${eq.name}`,
      message: `Submitted by ${eq.owner_name || 'Owner'} in your area.`,
      timestamp: eq.created_at || eq.updated_at,
      referenceType: 'EQUIPMENT',
      referenceId: eq.id,
      to: '/area-admin/equipment-verification',
      priority: 'ACTION',
    })
  })

  disputes.forEach((d) => {
    const ts = d.updated_at || d.created_at
    if (!ts) return
    items.push({
      id: `aa-disp-${d.dispute_id}-${d.case_status}`,
      category: 'DISPUTE',
      title:
        d.case_status === 'EVIDENCE_REQUESTED'
          ? `Remanded Case #${d.dispute_id}: Evidence Requested`
          : `Regional Dispute #${d.dispute_id} (${d.case_status})`,
      message: `${d.dispute_category} • ${d.equipment_name} (Booking #${d.booking_id})`,
      timestamp: ts,
      referenceType: 'DISPUTE',
      referenceId: d.dispute_id,
      to: `/area-admin/disputes/${d.dispute_id}`,
      priority: d.case_status === 'EVIDENCE_REQUESTED' || d.case_status === 'OPEN' ? 'ACTION' : 'INFO',
    })
  })

  bookings
    .filter((b) => ['DISPUTED', 'CONFIRMED', 'IN_PROGRESS'].includes(b.status))
    .slice(0, 20)
    .forEach((b) => {
      items.push({
        id: `aa-bk-${b.booking_id}-${b.status}`,
        category: 'BOOKING',
        title: `Area Booking #${b.booking_id} (${b.status})`,
        message: `${b.equipment_name} • Farmer: ${b.farmer_name} • Owner: ${b.owner_name}`,
        timestamp: b.updated_at || b.created_at,
        referenceType: 'BOOKING',
        referenceId: b.booking_id,
        to: `/area-admin/inspections/${b.booking_id}`,
        priority: b.status === 'DISPUTED' ? 'WARNING' : 'INFO',
      })
    })

  return items
}

function buildSuperAdminNotifications(pendingEq = [], disputes = [], users = [], refunds = []) {
  const items = []

  disputes.forEach((d) => {
    const ts = d.escalatedAt || d.resolvedAt || d.createdAt
    if (!ts) return
    if (d.status === 'ESCALATED_TO_SUPER_ADMIN') {
      items.push({
        id: `sa-esc-${d.disputeId}`,
        category: 'DISPUTE',
        title: `Escalated Dispute #${d.disputeId}: ${d.disputeCategory}`,
        message: `${d.equipment?.name || 'Equipment'} (Booking #${d.bookingId}) requires binding Super Admin ruling.`,
        timestamp: ts,
        referenceType: 'DISPUTE',
        referenceId: d.disputeId,
        to: `/super-admin/disputes/${d.disputeId}`,
        priority: 'ACTION',
      })
    } else if (d.status === 'RESOLVED' || d.status === 'CLOSED') {
      items.push({
        id: `sa-res-${d.disputeId}`,
        category: 'DISPUTE',
        title: `Dispute #${d.disputeId} ${d.status} (${d.resolutionOutcome || ''})`,
        message: `Booking #${d.bookingId} • ${d.equipment?.name || 'Machinery'}`,
        timestamp: ts,
        referenceType: 'DISPUTE',
        referenceId: d.disputeId,
        to: `/super-admin/disputes/${d.disputeId}`,
        priority: 'SUCCESS',
      })
    }
  })

  pendingEq.forEach((eq) => {
    items.push({
      id: `sa-eq-${eq.id}`,
      category: 'EQUIPMENT',
      title: `Equipment Verification Needed: ${eq.name}`,
      message: `Listed by ${eq.owner_name || 'Owner'}`,
      timestamp: eq.created_at || eq.updated_at,
      referenceType: 'EQUIPMENT',
      referenceId: eq.id,
      to: '/super-admin/equipment-verification',
      priority: 'ACTION',
    })
  })

  users.slice(0, 10).forEach((u) => {
    if (u.created_at) {
      items.push({
        id: `sa-usr-${u.id}`,
        category: 'USER',
        title: `New ${u.role} Registration: ${u.full_name}`,
        message: `Status: ${u.status} • Email: ${u.email}`,
        timestamp: u.created_at,
        referenceType: 'USER',
        referenceId: u.id,
        to: '/super-admin/users',
        priority: 'INFO',
      })
    }
  })

  refunds
    .filter((r) => r.refund_status === 'REFUND_DISPUTED')
    .slice(0, 10)
    .forEach((r) => {
      items.push({
        id: `sa-ref-${r.payment_id}`,
        category: 'REFUND',
        title: `Refund Disputed (Booking #${r.booking_id})`,
        message: `₹${Number(r.amount || 0).toLocaleString('en-IN')} • Equipment: ${r.equipment_name}`,
        timestamp: r.refund_required_at || r.refund_submitted_at || new Date().toISOString(),
        referenceType: 'REFUND',
        referenceId: r.payment_id,
        to: '/super-admin/payments',
        priority: 'WARNING',
      })
    })

  return items
}

/**
 * Fetches role-scoped real notifications & activity timeline directly from existing backend endpoints.
 * Guarantees users only ever fetch their own authorized data.
 */
export async function fetchRoleNotificationsFeed(user) {
  if (!user || !user.role) return []

  const role = user.role
  let events = []

  if (role === 'FARMER') {
    const farmerId = user.farmer_id || user.farmerId
    const [bkRes, payRes, refRes] = await Promise.all([
      farmerId ? bookingService.getFarmerBookings(farmerId).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      paymentService.getFarmerPayments({ limit: 50 }).catch(() => ({ data: [] })),
      paymentService.getRefunds({ limit: 50 }).catch(() => ({ data: [] })),
    ])
    events = buildFarmerNotifications(bkRes?.data || [], payRes?.data || [], refRes?.data || [])
  } else if (role === 'OWNER') {
    const ownerId = user.owner_id || user.ownerId
    const [bkRes, payRes, refRes, eqRes] = await Promise.all([
      ownerId ? bookingService.getOwnerBookings(ownerId).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      paymentService.getOwnerPayments({ limit: 50 }).catch(() => ({ data: [] })),
      paymentService.getRefunds({ limit: 50 }).catch(() => ({ data: [] })),
      ownerId ? equipmentService.getEquipmentByOwner(ownerId).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
    ])
    events = buildOwnerNotifications(
      bkRes?.data || [],
      payRes?.data || [],
      refRes?.data || [],
      eqRes?.data || []
    )
  } else if (role === 'AREA_ADMIN') {
    const [eqRes, dispRes, bkRes] = await Promise.all([
      areaAdminService.getPendingEquipment().catch(() => ({ data: [] })),
      areaAdminService.getRefundDisputes().catch(() => ({ data: [] })),
      areaAdminService.getBookings({ limit: 50 }).catch(() => ({ data: [] })),
    ])
    events = buildAreaAdminNotifications(eqRes?.data || [], dispRes?.data || [], bkRes?.data || [])
  } else if (role === 'SUPER_ADMIN') {
    const [eqRes, dispRes, usrRes, refRes] = await Promise.all([
      superAdminService.getPendingEquipment().catch(() => ({ data: [] })),
      superAdminService.getDisputesDashboard().catch(() => ({ data: [] })),
      superAdminService.getUsers({ limit: 25 }).catch(() => ({ data: [] })),
      superAdminService.getRefunds({ limit: 30 }).catch(() => ({ data: [] })),
    ])
    events = buildSuperAdminNotifications(
      eqRes?.data || [],
      dispRes?.data || [],
      usrRes?.data || [],
      refRes?.data || []
    )
  }

  // Deduplicate by id and sort descending by timestamp
  const map = new Map()
  events.forEach((ev) => {
    if (ev.timestamp && !map.has(ev.id)) {
      map.set(ev.id, ev)
    }
  })

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  )
}
