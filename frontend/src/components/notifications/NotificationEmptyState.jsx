import { BellOff } from 'lucide-react'

export default function NotificationEmptyState({
  title = 'No notifications right now',
  description = 'Booking, payment, inspection, and dispute alerts will appear here as activity happens.',
}) {
  return (
    <div className="p-8 text-center bg-white rounded-3xl border border-dashed border-[#cbd5e1] text-[#64748b] space-y-2">
      <div className="w-12 h-12 rounded-2xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center mx-auto">
        <BellOff className="w-6 h-6" />
      </div>
      <p className="text-sm font-bold text-[#1e293b]">{title}</p>
      <p className="text-xs text-[#64748b] max-w-md mx-auto leading-relaxed">{description}</p>
    </div>
  )
}
