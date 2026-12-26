import { Link } from 'react-router-dom'
import { Tractor, ShieldCheck, CheckCircle, Clock, Users, ArrowRight, Sparkles } from 'lucide-react'
import Button from '../common/Button'
import useLanguage from '../../hooks/useLanguage'

function HeroSection() {
  const { language } = useLanguage()
  const isTe = language === 'te'
  const scrollToSection = (id) => {
    const el = document.getElementById(id)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' })
    }
  }

  return (
    <section
      id="home"
      className="relative bg-gradient-to-b from-[#f0fdf4] via-white to-[#f8fafc] pt-10 sm:pt-16 lg:pt-20 pb-12 sm:pb-16 lg:pb-20 px-4 sm:px-6 lg:px-8 border-b border-[#e2e8f0]/80 overflow-hidden"
    >
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column: Headline, Description & CTAs (7 cols on lg) */}
          <div className="lg:col-span-7 text-center lg:text-left space-y-5 sm:space-y-6">
            {/* Pill Badge */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#f0fdf4] border border-green-200 text-[#166534] text-xs sm:text-sm font-semibold shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#22c55e] shrink-0" />
              <span>Modern Agricultural Machinery Rental Platform</span>
            </div>

            {/* Main Heading */}
            <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-[#1e293b] tracking-tight leading-[1.15]">
              {isTe ? (
                <>
                  సరైన వ్యవసాయ యంత్రాన్ని అద్దెకు తీసుకోండి.{' '}
                  <span className="text-[#166534] block sm:inline">
                    మీ వ్యవసాయాన్ని సులభం చేసుకోండి.
                  </span>
                </>
              ) : (
                <>
                  Rent the Right Equipment.{' '}
                  <span className="text-[#166534] block sm:inline">
                    Grow Your Farm.
                  </span>
                </>
              )}
            </h1>

            {/* Description */}
            <p className="text-sm sm:text-base lg:text-lg text-[#64748b] leading-relaxed max-w-2xl mx-auto lg:mx-0">
              {isTe
                ? 'మీ ఊరి దగ్గరలో నమ్మకమైన ట్రాక్టర్లు మరియు వ్యవసాయ యంత్రాలను కనుగొనండి. యజమానులతో నేరుగా కనెక్ట్ అయ్యి అగ్రిరెంట్‌తో సులభంగా సాగు చేయండి.'
                : 'Find reliable agricultural equipment near you. Connect with equipment owners and make farming easier with AgriRent.'}
            </p>

            {/* CTA Action Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-2 w-full">
              <Button
                variant="primary"
                size="lg"
                onClick={() => scrollToSection('equipment')}
                className="w-full sm:w-auto px-7 py-3.5 text-sm sm:text-base font-bold shadow-sm"
                icon={Tractor}
              >
                {isTe ? 'యంత్రాలు వెతకండి' : 'Find Equipment'}
              </Button>

              <Link to="/register?role=OWNER" className="w-full sm:w-auto">
                <Button
                  variant="outline"
                  size="lg"
                  className="w-full sm:w-auto px-7 py-3.5 text-sm sm:text-base font-semibold"
                  icon={ArrowRight}
                  iconPosition="right"
                >
                  {isTe ? 'మీ యంత్రాన్ని చేర్చండి' : 'List Your Equipment'}
                </Button>
              </Link>
            </div>

            {/* Trust Highlights Strip */}
            <div className="pt-4 sm:pt-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 text-left">
              <div className="bg-white p-3 rounded-2xl border border-[#e2e8f0] shadow-2xs flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#1e293b] truncate">Verified</p>
                  <p className="text-[10px] text-[#64748b] truncate">Inspected Units</p>
                </div>
              </div>

              <div className="bg-white p-3 rounded-2xl border border-[#e2e8f0] shadow-2xs flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center shrink-0">
                  <CheckCircle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#1e293b] truncate">20% Advance</p>
                  <p className="text-[10px] text-[#64748b] truncate">Fair Booking Lock</p>
                </div>
              </div>

              <div className="bg-white p-3 rounded-2xl border border-[#e2e8f0] shadow-2xs flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#1e293b] truncate">12-Hr Window</p>
                  <p className="text-[10px] text-[#64748b] truncate">Owner Verification</p>
                </div>
              </div>

              <div className="bg-white p-3 rounded-2xl border border-[#e2e8f0] shadow-2xs flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#1e293b] truncate">Area Support</p>
                  <p className="text-[10px] text-[#64748b] truncate">Assisted Bookings</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Visual Machinery Feature Card (5 cols on lg) */}
          <div className="lg:col-span-5 w-full">
            <div className="relative mx-auto max-w-md lg:max-w-none">
              {/* Background Glow */}
              <div className="absolute -inset-2 bg-gradient-to-r from-[#22c55e]/20 to-[#166534]/15 rounded-3xl blur-xl opacity-70 pointer-events-none" />

              {/* Showcase Card */}
              <div className="relative bg-white rounded-3xl p-5 sm:p-6 border border-[#e2e8f0] shadow-xl space-y-4">
                {/* Visual Header */}
                <div className="relative h-44 sm:h-52 rounded-2xl bg-gradient-to-br from-[#166534] to-[#14532d] p-5 flex flex-col justify-between text-white overflow-hidden shadow-inner">
                  <div className="flex items-center justify-between z-10">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-semibold text-white">
                      <Sparkles className="w-3.5 h-3.5 text-[#22c55e]" /> Featured Category
                    </span>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-[#22c55e] text-white">
                      Field Ready
                    </span>
                  </div>

                  <div className="z-10 flex items-center justify-between">
                    <div>
                      <h3 className="text-xl sm:text-2xl font-black text-white">55HP Utility Tractor</h3>
                      <p className="text-xs text-green-100">4WD Heavy Plowing & Hauling</p>
                    </div>
                    <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center shrink-0">
                      <Tractor className="w-7 h-7 text-white" />
                    </div>
                  </div>

                  {/* Decorative background circle */}
                  <div className="absolute -right-8 -bottom-8 w-36 h-36 rounded-full bg-white/10 pointer-events-none" />
                </div>

                {/* Machine Specs Badges */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-[#f8fafc] p-2.5 rounded-xl border border-[#e2e8f0]">
                    <span className="block text-[10px] font-bold text-[#64748b] uppercase">Power</span>
                    <span className="text-xs font-black text-[#1e293b]">55 Horsepower</span>
                  </div>
                  <div className="bg-[#f8fafc] p-2.5 rounded-xl border border-[#e2e8f0]">
                    <span className="block text-[10px] font-bold text-[#64748b] uppercase">Fuel Rate</span>
                    <span className="text-xs font-black text-[#1e293b]">Verified Economical</span>
                  </div>
                  <div className="bg-[#f8fafc] p-2.5 rounded-xl border border-[#e2e8f0]">
                    <span className="block text-[10px] font-bold text-[#64748b] uppercase">Inspection</span>
                    <span className="text-xs font-black text-[#166534]">2-Stage Certified</span>
                  </div>
                </div>

                {/* Quick Info Bar */}
                <div className="p-3 bg-[#f0fdf4] rounded-2xl border border-green-200/60 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#166534] shrink-0" />
                    <span className="text-[#166534] font-semibold">Available for Local Booking</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => scrollToSection('equipment')}
                    className="text-[#166534] font-bold hover:underline cursor-pointer"
                  >
                    View All &rarr;
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default HeroSection
