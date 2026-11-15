import { Smartphone, HelpCircle, MapPin, Scale, ShieldCheck, Sparkles } from 'lucide-react'
import Card from '../common/Card'

function TrustSupportSection() {
  const roles = [
    {
      title: 'Assistance for Farmers Without Smartphones',
      description:
        'Local Area Administrators operate community facilitation centers where farmers can find equipment, place booking requests, and get SMS/printed confirmations without needing a smartphone or app.',
      icon: Smartphone,
    },
    {
      title: 'Help with Booking Requests',
      description:
        'Area Administrators coordinate between farmers and equipment owners during peak agricultural seasons to confirm machinery availability and resolve scheduling conflicts.',
      icon: HelpCircle,
    },
    {
      title: 'Local Support & Machinery Verification',
      description:
        'Every tractor and implement is inspected and verified locally before appearing on the platform. This ensures high operational readiness and verifies owner authenticity.',
      icon: MapPin,
    },
    {
      title: 'Complaint Investigation & Escalation',
      description:
        'If a dispute occurs regarding machine condition, payment, or late return, the Area Administrator reviews the documented handover checklist and photos to reach an impartial decision.',
      icon: Scale,
    },
  ]

  return (
    <section id="trust-support" className="py-12 sm:py-16 lg:py-20 bg-[#f8fafc] border-b border-[#e2e8f0] w-full">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14 space-y-2 sm:space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#f0fdf4] text-[#166534] text-xs font-bold uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5 text-[#22c55e]" />
            <span>Community-Driven Trust</span>
          </div>

          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#1e293b] tracking-tight">
            Role of Area Administrators
          </h2>

          <p className="text-xs sm:text-sm lg:text-base text-[#64748b] leading-relaxed">
            AgriRent is not just an app — it is powered by verified local agricultural administrators who ensure every rental is smooth, safe, and accessible to everyone.
          </p>
        </div>

        {/* 4 Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6">
          {roles.map((item, idx) => {
            const Icon = item.icon
            return (
              <Card
                key={idx}
                hoverable
                className="p-6 bg-white border border-[#e2e8f0] space-y-3.5 hover:border-slate-300 transition-colors"
              >
                <div className="w-12 h-12 rounded-2xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center shrink-0">
                  <Icon className="w-6 h-6" aria-hidden="true" />
                </div>

                <h3 className="text-base sm:text-lg font-bold text-[#1e293b]">
                  {item.title}
                </h3>

                <p className="text-xs sm:text-sm text-[#64748b] leading-relaxed">
                  {item.description}
                </p>
              </Card>
            )
          })}
        </div>

        {/* Bottom Banner */}
        <div className="mt-8 sm:mt-10 p-5 sm:p-6 rounded-2xl bg-white border border-[#e2e8f0] flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="space-y-1">
            <h4 className="text-sm sm:text-base font-bold text-[#1e293b]">
              Need in-person assistance in your village?
            </h4>
            <p className="text-xs sm:text-sm text-[#64748b]">
              Visit your local Area Facilitation Center or contact our toll-free support line at <strong>1800-AGRI-RENT</strong>.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#f0fdf4] text-[#166534] text-xs font-bold shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-[#22c55e]" /> Free Community Support
          </span>
        </div>
      </div>
    </section>
  )
}

export default TrustSupportSection
