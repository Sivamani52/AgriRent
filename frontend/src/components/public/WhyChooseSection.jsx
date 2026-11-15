import {
  Search,
  MapPin,
  Calendar,
  CreditCard,
  TrendingUp,
  HeartHandshake,
  Sparkles,
} from 'lucide-react'
import Card from '../common/Card'

function WhyChooseSection() {
  const highlights = [
    {
      title: 'Easy Equipment Discovery',
      description:
        'Quickly browse tractors, harvesters, and tillers categorized by machinery type and specific field tasks.',
      icon: Search,
    },
    {
      title: 'Local Equipment Access',
      description:
        'Connect with machinery owners within your immediate village and district, minimizing transport transit delays.',
      icon: MapPin,
    },
    {
      title: 'Convenient Booking',
      description:
        'Select exact farming dates with transparent daily or hourly rental rates tailored to your field schedule.',
      icon: Calendar,
    },
    {
      title: 'Transparent Payment Process',
      description:
        'Clear 20% advance booking lock, 12-hour owner confirmation window, and direct UPI or bank transfer recording.',
      icon: CreditCard,
    },
    {
      title: 'Equipment Owner Opportunities',
      description:
        'Turn idle agricultural machinery into regular seasonal earnings while retaining complete control over approvals.',
      icon: TrendingUp,
    },
    {
      title: 'Support Through Area Administrators',
      description:
        'Local assistance for farmers without smartphones, machine verification, and impartial complaint resolution.',
      icon: HeartHandshake,
    },
  ]

  return (
    <section id="why-choose-us" className="py-12 sm:py-16 lg:py-20 bg-[#f8fafc] border-b border-[#e2e8f0] w-full">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14 space-y-2 sm:space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#f0fdf4] text-[#166534] text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-[#22c55e]" />
            <span>Built for Rural Agriculture</span>
          </div>

          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#1e293b] tracking-tight">
            Why Choose AgriRent?
          </h2>

          <p className="text-xs sm:text-sm lg:text-base text-[#64748b] leading-relaxed">
            A trustworthy, transparent platform tailored to the practical needs of local farmers and machinery owners.
          </p>
        </div>

        {/* 6 Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {highlights.map((item, idx) => {
            const Icon = item.icon
            return (
              <Card
                key={idx}
                hoverable
                className="p-6 bg-white border border-[#e2e8f0] space-y-3.5 hover:border-slate-300 transition-colors"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" aria-hidden="true" />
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
      </div>
    </section>
  )
}

export default WhyChooseSection
