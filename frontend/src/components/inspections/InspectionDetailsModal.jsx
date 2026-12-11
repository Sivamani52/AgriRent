import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, RotateCcw, AlertCircle } from 'lucide-react'
import Modal from '../common/Modal'
import LoadingSpinner from '../common/LoadingSpinner'
import inspectionService from '../../services/inspectionService'
import InspectionHistory from './InspectionHistory'

export default function InspectionDetailsModal({
  bookingId,
  isOpen,
  onClose,
  portalBasePath = '/farmer',
}) {
  const [history, setHistory] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const fetchHistoryData = useCallback(async () => {
    if (!bookingId) return
    const res = await inspectionService.getFullInspectionHistory(bookingId)
    if (res?.success) {
      setHistory(res.data)
    } else {
      setError(res?.message || 'Unable to fetch inspection details')
    }
  }, [bookingId])

  const handleRetry = async () => {
    try {
      setLoading(true)
      setError('')
      await fetchHistoryData()
    } catch (err) {
      setError(err?.message || 'Failed to load inspection history')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!isOpen || !bookingId) return
    let active = true
    Promise.resolve()
      .then(() => {
        if (!active) return
        setLoading(true)
        setError('')
        return fetchHistoryData()
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Failed to load inspection history')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [isOpen, bookingId, fetchHistoryData])

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Inspection Dossier • Booking #${bookingId || ''}`}
      size="xl"
      footer={
        <>
          {bookingId && (
            <Link
              to={`${portalBasePath}/inspections/${bookingId}`}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#166534] text-white text-xs font-bold hover:bg-[#14532d] transition-colors"
            >
              <span>Open Full Inspection Workspace</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
          >
            Close
          </button>
        </>
      }
    >
      {loading ? (
        <div className="p-10 text-center">
          <LoadingSpinner size="md" label="Loading 2-stage inspection records..." />
        </div>
      ) : error ? (
        <div className="p-6 rounded-2xl bg-red-50 border border-red-200 text-center space-y-3 text-xs text-red-800">
          <AlertCircle className="w-7 h-7 text-red-600 mx-auto" />
          <p className="font-semibold">{error}</p>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white font-bold hover:bg-red-700 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <InspectionHistory history={history} />
      )}
    </Modal>
  )
}
