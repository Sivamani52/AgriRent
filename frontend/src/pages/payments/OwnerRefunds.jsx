import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { RotateCcw, AlertCircle, CreditCard } from 'lucide-react'
import paymentService from '../../services/paymentService'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import RefundWorkflowTracker from '../../components/payments/RefundWorkflowTracker'

export default function OwnerRefunds() {
  const [refunds, setRefunds] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [error, setError] = useState(null)

  useEffect(() => {
    let isMounted = true
    paymentService
      .getRefunds({ limit: 100 })
      .then((res) => {
        if (!isMounted) return
        setRefunds(Array.isArray(res?.data) ? res.data : [])
        setError(null)
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('Failed to load owner refunds:', err)
        setError(err?.message || 'Unable to load refund records.')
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

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
            Owner Refund Management
          </h1>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Submit refund transaction references within 24 hours for rejected or cancelled bookings.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to="/owner/payments"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#f0fdf4] border border-green-200 text-[#166534] text-xs font-bold hover:bg-green-100"
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>Back to Payment Verification</span>
          </Link>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#e2e8f0] bg-white text-xs font-semibold text-[#1e293b] hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#e2e8f0]">
          <LoadingSpinner size="md" label="Loading refund obligations..." />
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-red-50 rounded-3xl border border-red-200 text-red-800 space-y-3">
          <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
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
      ) : (
        <RefundWorkflowTracker refunds={refunds} userRole="OWNER" onUpdated={handleRefresh} />
      )}
    </div>
  )
}
