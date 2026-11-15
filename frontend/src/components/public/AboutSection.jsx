import { Target, Users, HeartHandshake, Sparkles } from 'lucide-react'

function AboutSection() {
  const pillars = [
    {
      title: 'Accessible Farm Mechanization',
      description:
        'Smallholder farmers can access high-power tractors, seed drills, and harvesters without taking on debt or purchasing expensive machinery.',
      icon: Target,
    },
    {
      title: 'Maximized Equipment Utility',
      description:
        'Machinery owners turn underutilized tractors and implements into steady seasonal income while maintaining complete control over their schedules.',
      icon: Users,
    },
    {
      title: 'Local Human Support',
      description:
        'Designated Area Administrators provide in-person assistance for farmers without smartphones, verify machinery condition, and handle fair disputes.',
      icon: HeartHandshake,
    },
  ]

  return (
    <section id="about" className="py-12 sm:py-16 lg:py-20 bg-white border-b border-[#e2e8f0] w-full">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14 space-y-2 sm:space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#f0fdf4] text-[#166534] text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-[#22c55e]" />
            <span>About AgriRent</span>
          </div>

          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#1e293b] tracking-tight">
            Empowering Rural Agriculture Through Shared Machinery
          </h2>

          <p className="text-xs sm:text-sm lg:text-base text-[#64748b] leading-relaxed">
            AgriRent is an agricultural equipment rental platform created to connect farmers who need machinery with local owners who want to rent out their tractors and implements.
          </p>
        </div>

        {/* 3 Pillars Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-8">
          {pillars.map((pillar, idx) => {
            const Icon = pillar.icon
            return (
              <div
                key={idx}
                className="bg-[#f8fafc] rounded-3xl p-6 sm:p-8 border border-[#e2e8f0] space-y-4 hover:border-slate-300 transition-colors flex flex-col justify-between"
              >
                <div className="space-y-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center shrink-0">
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold text-[#1e293b]">
                    {pillar.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#64748b] leading-relaxed">
                    {pillar.description}
                  </p>
                </div>
              </div>
            )
          })}
        </div>

        {/* Stats Strip */}
        <div className="mt-8 sm:mt-12 p-6 sm:p-8 rounded-3xl bg-[#f0fdf4] border border-green-200/80 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 text-center">
          <div>
            <span className="block text-2xl sm:text-3xl lg:text-4xl font-black text-[#166534]">
              8+
            </span>
            <span className="text-xs sm:text-sm font-semibold text-[#1e293b] mt-0.5 block">
              Machinery Categories
            </span>
          </div>

          <div>
            <span className="block text-2xl sm:text-3xl lg:text-4xl font-black text-[#166534]">
              100%
            </span>
            <span className="text-xs sm:text-sm font-semibold text-[#1e293b] mt-0.5 block">
              Admin Verified
            </span>
          </div>

          <div>
            <span className="block text-2xl sm:text-3xl lg:text-4xl font-black text-[#166534]">
              20%
            </span>
            <span className="text-xs sm:text-sm font-semibold text-[#1e293b] mt-0.5 block">
              Fair Advance Lock
            </span>
          </div>

          <div>
            <span className="block text-2xl sm:text-3xl lg:text-4xl font-black text-[#166534]">
              12h
            </span>
            <span className="text-xs sm:text-sm font-semibold text-[#1e293b] mt-0.5 block">
              Safe Confirmation
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}

export default AboutSection
