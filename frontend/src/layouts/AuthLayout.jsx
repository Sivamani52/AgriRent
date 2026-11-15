import { Outlet, Link } from 'react-router-dom'
import { Tractor, ShieldCheck, CheckCircle2, Users, Clock, ArrowLeft } from 'lucide-react'

function AuthLayout() {
  return (
    <div className="min-h-screen w-full bg-[#f8fafc] text-[#1e293b] flex flex-col lg:flex-row overflow-x-hidden">
      {/* Left / Main Form Column */}
      <div className="w-full lg:w-1/2 min-h-screen flex flex-col justify-between p-4 sm:p-6 lg:p-10 xl:p-14">
        {/* Top Header */}
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 group focus:outline-none focus:ring-2 focus:ring-[#166534] rounded-xl p-1"
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-[#166534] text-white flex items-center justify-center shadow-xs group-hover:bg-[#14532d] transition-colors shrink-0">
              <Tractor className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
            </div>
            <div>
              <span className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight block leading-tight">
                Agri<span className="text-[#166534]">Rent</span>
              </span>
            </div>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#64748b] hover:text-[#166534] transition-colors p-2 rounded-xl hover:bg-slate-100"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to website</span>
          </Link>
        </div>

        {/* Center Form Area */}
        <div className="my-auto py-8 sm:py-10 max-w-md w-full mx-auto">
          <Outlet />
        </div>

        {/* Bottom Micro-Footer */}
        <div className="pt-4 border-t border-slate-200/60 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] sm:text-xs text-[#64748b] text-center sm:text-left">
          <span>&copy; 2026 AgriRent. Agricultural Equipment Rental Platform.</span>
          <span className="flex items-center gap-1.5 font-medium">
            <span>Helpline:</span>
            <a href="tel:180024747368" className="text-[#166534] font-bold hover:underline">
              1800-AGRI-RENT
            </a>
          </span>
        </div>
      </div>

      {/* Right Visual Column (Desktop only: lg and up) */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-[#166534] via-[#14532d] to-[#0f2e1b] text-white p-10 xl:p-16 flex-col justify-between relative overflow-hidden">
        {/* Decorative background circles */}
        <div className="absolute top-0 right-0 -mr-20 -mt-20 w-80 h-80 rounded-full bg-white/5 pointer-events-none" />
        <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-96 h-96 rounded-full bg-white/5 pointer-events-none" />

        {/* Top Tagline */}
        <div className="relative z-10">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur-md text-green-100 text-xs font-semibold">
            <Tractor className="w-3.5 h-3.5 text-[#22c55e]" />
            <span>Serving Farmers & Equipment Owners</span>
          </span>
        </div>

        {/* Center Feature Highlights */}
        <div className="relative z-10 space-y-6 my-auto max-w-lg">
          <h2 className="text-3xl xl:text-4xl font-black text-white tracking-tight leading-tight">
            Rent the Right Machinery. Grow Your Agricultural Yield.
          </h2>

          <p className="text-green-100/90 text-sm xl:text-base leading-relaxed">
            Connect directly with verified local equipment owners. Hire tractors, harvesters, rotavators, and tillers with complete pricing transparency and human-assisted support.
          </p>

          <div className="space-y-3.5 pt-2">
            <div className="flex items-start gap-3 bg-white/10 backdrop-blur-md p-3.5 rounded-2xl border border-white/10">
              <ShieldCheck className="w-5 h-5 text-[#22c55e] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-white">100% Admin Verified Machinery</h4>
                <p className="text-xs text-green-100/80">Every tractor and implement is inspected for field readiness before listing.</p>
              </div>
            </div>

            <div className="flex items-start gap-3 bg-white/10 backdrop-blur-md p-3.5 rounded-2xl border border-white/10">
              <CheckCircle2 className="w-5 h-5 text-[#22c55e] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-white">Transparent 20% Advance Lock</h4>
                <p className="text-xs text-green-100/80">Lock your farming dates with confidence and zero surprise subscription fees.</p>
              </div>
            </div>

            <div className="flex items-start gap-3 bg-white/10 backdrop-blur-md p-3.5 rounded-2xl border border-white/10">
              <Clock className="w-5 h-5 text-[#22c55e] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-white">12-Hour Confirmation Window</h4>
                <p className="text-xs text-green-100/80">Generous grace period protects both renters and machinery owners.</p>
              </div>
            </div>

            <div className="flex items-start gap-3 bg-white/10 backdrop-blur-md p-3.5 rounded-2xl border border-white/10">
              <Users className="w-5 h-5 text-[#22c55e] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-white">Assisted Booking Support</h4>
                <p className="text-xs text-green-100/80">Local Area Administrators assist farmers with or without smartphones.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Trust Badge */}
        <div className="relative z-10 pt-4 flex items-center justify-between text-xs text-green-100/70 border-t border-white/10">
          <span>Trusted across regional farming districts</span>
          <span className="font-semibold text-white">AgriRent Platform &bull; 2026</span>
        </div>
      </div>
    </div>
  )
}

export default AuthLayout
