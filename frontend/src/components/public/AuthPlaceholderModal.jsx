import Modal from '../common/Modal'
import Button from '../common/Button'
import { Sparkles, Tractor, Users, ArrowRight, ShieldCheck } from 'lucide-react'

function AuthPlaceholderModal({ isOpen, onClose, role = 'general' }) {
  const isFarmer = role === 'farmer'
  const isOwner = role === 'owner'

  const title = isFarmer
    ? 'Farmer Portal Access'
    : isOwner
    ? 'Equipment Owner Portal Access'
    : 'AgriRent Portal Access'

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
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
              const eqEl = document.getElementById('equipment')
              if (eqEl) {
                eqEl.scrollIntoView({ behavior: 'smooth' })
              }
            }}
            className="w-full sm:w-auto"
            icon={ArrowRight}
            iconPosition="right"
          >
            Explore Equipment
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-1 text-left">
        {/* Notice Pill */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#f0fdf4] border border-green-200 text-[#166534] text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5 text-[#22c55e] shrink-0" />
          <span>Level 2 Public Website Preview</span>
        </div>

        <div>
          <h4 className="text-base sm:text-lg font-bold text-[#1e293b]">
            {isFarmer
              ? 'Farmer Account Registration'
              : isOwner
              ? 'Equipment Owner Onboarding'
              : 'User Authentication & Portals'}
          </h4>
          <p className="mt-1 text-xs sm:text-sm text-[#64748b] leading-relaxed">
            Full user authentication, secure registration, and dedicated role-based dashboards (Farmer, Equipment Owner, and Area Administrator) will be activated in <strong>Level 3</strong>.
          </p>
        </div>

        {/* Feature summary */}
        <div className="bg-[#f8fafc] rounded-2xl p-4 border border-[#e2e8f0] space-y-2.5">
          <p className="text-xs font-bold text-[#1e293b] uppercase tracking-wider">
            Coming in Level 3:
          </p>
          <ul className="space-y-2 text-xs sm:text-sm text-[#64748b]">
            <li className="flex items-start gap-2">
              <Tractor className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
              <span>
                {isFarmer
                  ? 'Instant booking requests with transparent 20% advance reservation lock.'
                  : isOwner
                  ? 'List your tractors, rotavators, and harvesters with daily/hourly rates.'
                  : 'Role-based access for Farmers, Equipment Owners, and Area Admins.'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Users className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
              <span>Offline assisted bookings supported directly by local Area Administrators.</span>
            </li>
            <li className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
              <span>Two-stage handover inspections and secure payment verifications.</span>
            </li>
          </ul>
        </div>

        <p className="text-xs text-[#64748b]">
          Need immediate machinery support? Browse our equipment categories or contact your regional Area Administrator.
        </p>
      </div>
    </Modal>
  )
}

export default AuthPlaceholderModal
