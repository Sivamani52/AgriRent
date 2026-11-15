import { Link } from 'react-router-dom'
import { Tractor, TrendingUp, CheckCircle, ArrowRight } from 'lucide-react'
import Button from '../common/Button'

function FarmerOwnerSections() {
  return (
    <section className="py-12 sm:py-16 lg:py-20 bg-white border-b border-[#e2e8f0] w-full">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 sm:space-y-16">
        {/* Section 1: Farmer Section */}
        <div
          id="for-farmers"
          className="rounded-3xl bg-gradient-to-br from-[#f0fdf4] to-white border border-green-200/80 p-6 sm:p-10 lg:p-12 shadow-xs"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4 text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-green-200 text-[#166534] text-xs font-bold uppercase tracking-wider shadow-2xs">
                <Tractor className="w-3.5 h-3.5 text-[#22c55e]" />
                <span>For Farmers</span>
              </div>

              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#1e293b] tracking-tight">
                Everything You Need for Easier Farming
              </h2>

              <p className="text-xs sm:text-sm lg:text-base text-[#64748b] leading-relaxed max-w-xl">
                Find agricultural equipment when you need it without purchasing expensive machinery.
              </p>

              <div className="space-y-2.5 pt-2">
                <div className="flex items-start gap-2.5">
                  <CheckCircle className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
                  <span className="text-xs sm:text-sm font-medium text-[#1e293b]">
                    Search verified tractors, cultivators, and harvesters in your local area.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
                  <span className="text-xs sm:text-sm font-medium text-[#1e293b]">
                    Pay a transparent 20% advance to lock your seasonal farming dates.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
                  <span className="text-xs sm:text-sm font-medium text-[#1e293b]">
                    Two-stage handover inspection protects you from pre-existing machinery defects.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
                  <span className="text-xs sm:text-sm font-medium text-[#1e293b]">
                    Assisted booking support available from local Area Administrators.
                  </span>
                </div>
              </div>

              <div className="pt-3">
                <Link to="/register?role=FARMER">
                  <Button
                    variant="primary"
                    size="md"
                    className="w-full sm:w-auto px-7 py-3 text-sm font-bold shadow-xs"
                    icon={ArrowRight}
                    iconPosition="right"
                  >
                    Start Renting
                  </Button>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="bg-white rounded-2xl p-5 sm:p-6 border border-green-200/80 shadow-sm space-y-3.5">
                <h4 className="text-sm font-bold text-[#1e293b]">
                  Why Farmers Rely on AgriRent
                </h4>
                <div className="space-y-2 text-xs text-[#64748b] leading-relaxed">
                  <p>
                    &bull; <strong>No Machinery Loans:</strong> Avoid crippling debt by hiring implements on flexible daily or hourly terms.
                  </p>
                  <p>
                    &bull; <strong>Timely Sowing & Harvesting:</strong> Reserve machines in advance to match optimal soil and rainfall windows.
                  </p>
                  <p>
                    &bull; <strong>Offline Friendly:</strong> Visit your local Area Administrator if you prefer booking in person.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Owner Section */}
        <div
          id="for-owners"
          className="rounded-3xl bg-gradient-to-br from-slate-900 to-[#0f172a] text-white p-6 sm:p-10 lg:p-12 shadow-md"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4 text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-[#22c55e] text-xs font-bold uppercase tracking-wider backdrop-blur-sm">
                <TrendingUp className="w-3.5 h-3.5 text-[#22c55e]" />
                <span>For Equipment Owners</span>
              </div>

              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight">
                Turn Your Equipment into Income
              </h2>

              <p className="text-xs sm:text-sm lg:text-base text-slate-300 leading-relaxed max-w-xl">
                List your agricultural equipment and connect with farmers who need it.
              </p>

              <div className="space-y-2.5 pt-2">
                <div className="flex items-start gap-2.5">
                  <CheckCircle className="w-4 h-4 text-[#22c55e] shrink-0 mt-0.5" />
                  <span className="text-xs sm:text-sm font-medium text-slate-200">
                    Earn steady returns on tractors, rotavators, and implements during idle periods.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle className="w-4 h-4 text-[#22c55e] shrink-0 mt-0.5" />
                  <span className="text-xs sm:text-sm font-medium text-slate-200">
                    Retain complete control over which booking requests you accept or reject.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle className="w-4 h-4 text-[#22c55e] shrink-0 mt-0.5" />
                  <span className="text-xs sm:text-sm font-medium text-slate-200">
                    12-hour grace period to inspect advance payment details before confirmation.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle className="w-4 h-4 text-[#22c55e] shrink-0 mt-0.5" />
                  <span className="text-xs sm:text-sm font-medium text-slate-200">
                    Standardized checklists protect your equipment against unrecorded damage.
                  </span>
                </div>
              </div>

              <div className="pt-3">
                <Link to="/register?role=OWNER">
                  <Button
                    variant="secondary"
                    size="md"
                    className="w-full sm:w-auto px-7 py-3 text-sm font-bold bg-[#22c55e] text-white hover:bg-[#16a34a] shadow-xs"
                    icon={ArrowRight}
                    iconPosition="right"
                  >
                    Start Listing
                  </Button>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="bg-white/10 backdrop-blur-md rounded-2xl p-5 sm:p-6 border border-white/10 space-y-3.5">
                <h4 className="text-sm font-bold text-white">
                  Owner Safeguards & Flexibility
                </h4>
                <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
                  <p>
                    &bull; <strong>Custom Pricing:</strong> Define daily and hourly rates that match your machinery investment.
                  </p>
                  <p>
                    &bull; <strong>Advance Guarantee:</strong> Receive confirmed 20% advance locks before releasing machinery.
                  </p>
                  <p>
                    &bull; <strong>Dispute Protection:</strong> Area Administrators inspect and escalate return condition issues fairly.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default FarmerOwnerSections
