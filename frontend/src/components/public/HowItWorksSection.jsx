import { useState } from 'react'
import {
  Search,
  CheckCircle,
  Calendar,
  CreditCard,
  UserPlus,
  Tractor,
  Inbox,
  TrendingUp,
  Sparkles,
} from 'lucide-react'

function HowItWorksSection() {
  const [activeTab, setActiveTab] = useState('farmer') // 'farmer' | 'owner'

  const farmerSteps = [
    {
      step: '1',
      title: 'Find Equipment',
      description: 'Search for tractors, harvesters, or tillers available in your local village or district.',
      icon: Search,
    },
    {
      step: '2',
      title: 'Select Your Equipment',
      description: 'Compare machine horsepower, specifications, and daily or hourly rental rates.',
      icon: CheckCircle,
    },
    {
      step: '3',
      title: 'Request a Booking',
      description: 'Pick your required farming dates and send a direct booking request to the owner.',
      icon: Calendar,
    },
    {
      step: '4',
      title: 'Pay Advance & Farm',
      description: 'Pay the 20% advance via UPI once accepted, complete pickup inspection, and farm.',
      icon: CreditCard,
    },
  ]

  const ownerSteps = [
    {
      step: '1',
      title: 'Create an Account',
      description: 'Register as an equipment owner with your contact details and operating location.',
      icon: UserPlus,
    },
    {
      step: '2',
      title: 'List Your Equipment',
      description: 'Add machine specifications, upload clear photos, and define your daily or hourly rates.',
      icon: Tractor,
    },
    {
      step: '3',
      title: 'Receive Requests',
      description: 'Review incoming booking requests from local farmers and accept dates that suit you.',
      icon: Inbox,
    },
    {
      step: '4',
      title: 'Earn from Machinery',
      description: 'Verify the advance payment, hand over machinery with checklist, and earn steady income.',
      icon: TrendingUp,
    },
  ]

  const currentSteps = activeTab === 'farmer' ? farmerSteps : ownerSteps

  return (
    <section id="how-it-works" className="py-12 sm:py-16 lg:py-20 bg-[#f8fafc] border-b border-[#e2e8f0] w-full">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-12 space-y-2 sm:space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#f0fdf4] text-[#166534] text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-[#22c55e]" />
            <span>Simple 4-Step Process</span>
          </div>

          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#1e293b] tracking-tight">
            How AgriRent Works
          </h2>

          <p className="text-xs sm:text-sm lg:text-base text-[#64748b] leading-relaxed">
            Straightforward rental workflows designed for easy use by everyday farmers and equipment owners alike.
          </p>

          {/* Interactive Role Switcher Tabs */}
          <div className="pt-2 flex justify-center">
            <div className="inline-flex p-1.5 rounded-2xl bg-white border border-[#e2e8f0] shadow-2xs gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('farmer')}
                className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all min-h-[44px] cursor-pointer ${
                  activeTab === 'farmer'
                    ? 'bg-[#166534] text-white shadow-xs'
                    : 'text-[#64748b] hover:text-[#1e293b] hover:bg-slate-50'
                }`}
              >
                For Farmers
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('owner')}
                className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all min-h-[44px] cursor-pointer ${
                  activeTab === 'owner'
                    ? 'bg-[#166534] text-white shadow-xs'
                    : 'text-[#64748b] hover:text-[#1e293b] hover:bg-slate-50'
                }`}
              >
                For Equipment Owners
              </button>
            </div>
          </div>
        </div>

        {/* 4 Steps Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {currentSteps.map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.step}
                className="bg-white rounded-3xl p-6 border border-[#e2e8f0] shadow-2xs space-y-4 hover:border-slate-300 transition-all flex flex-col justify-between"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <span className="w-9 h-9 rounded-xl bg-[#166534] text-white flex items-center justify-center text-sm font-black shadow-xs">
                      {item.step}
                    </span>
                    <div className="w-10 h-10 rounded-xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                  </div>

                  <h3 className="text-base sm:text-lg font-bold text-[#1e293b]">
                    {item.title}
                  </h3>

                  <p className="text-xs sm:text-sm text-[#64748b] leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center gap-1.5 text-[11px] font-semibold text-[#166534]">
                  <span>Step {item.step} of 4</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export default HowItWorksSection
