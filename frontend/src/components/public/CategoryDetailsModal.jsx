import Modal from '../common/Modal'
import Button from '../common/Button'
import { Info, CheckCircle, ArrowRight } from 'lucide-react'

function CategoryDetailsModal({ isOpen, onClose, category }) {
  if (!category) return null

  const Icon = category.icon

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${category.name} Overview`}
      size="md"
      footer={
        <div className="flex flex-col sm:flex-row items-center justify-end gap-2.5 w-full">
          <Button variant="ghost" size="md" onClick={onClose} className="w-full sm:w-auto">
            Close
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              onClose()
              const contactEl = document.getElementById('contact')
              if (contactEl) {
                contactEl.scrollIntoView({ behavior: 'smooth' })
              }
            }}
            className="w-full sm:w-auto"
            icon={ArrowRight}
            iconPosition="right"
          >
            Inquire with Local Support
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-1 text-left">
        {/* Category Header */}
        <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#f0fdf4] border border-green-200">
          <div className="w-12 h-12 rounded-xl bg-[#166534] text-white flex items-center justify-center shrink-0">
            <Icon className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h4 className="text-base sm:text-lg font-black text-[#1e293b] leading-tight truncate">
              {category.name}
            </h4>
            <span className="text-xs text-[#166534] font-semibold">
              Standard Agricultural Implement
            </span>
          </div>
        </div>

        {/* Description */}
        <div>
          <h5 className="text-xs font-bold text-[#64748b] uppercase tracking-wider mb-1">
            Category Purpose
          </h5>
          <p className="text-xs sm:text-sm text-[#1e293b] leading-relaxed">
            {category.description}
          </p>
        </div>

        {/* Typical Specifications & Tasks */}
        <div className="bg-[#f8fafc] rounded-2xl p-4 border border-[#e2e8f0] space-y-2.5">
          <h5 className="text-xs font-bold text-[#1e293b] uppercase tracking-wider">
            Typical Specifications & Farm Operations:
          </h5>
          <ul className="space-y-2 text-xs sm:text-sm text-[#64748b]">
            {category.details?.map((detail, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
                <span>{detail}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Static Presentation Notice */}
        <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 flex items-start gap-2.5 text-xs text-amber-800 leading-relaxed">
          <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            <strong>Note:</strong> This is a category overview for platform exploration. Live machinery listings and real-time inventory from local equipment owners will be linked upon catalog integration.
          </span>
        </div>
      </div>
    </Modal>
  )
}

export default CategoryDetailsModal
