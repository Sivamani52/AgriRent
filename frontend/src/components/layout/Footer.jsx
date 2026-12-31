import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Tractor, Phone, Mail, MapPin, ShieldCheck, CheckCircle } from 'lucide-react'

function Footer() {
  const location = useLocation()
  const navigate = useNavigate()

  const scrollTo = (id) => {
    if (location.pathname !== '/') {
      navigate(`/#${id}`)
      setTimeout(() => {
        const el = document.getElementById(id)
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' })
        }
      }, 100)
    } else {
      const el = document.getElementById(id)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' })
      }
    }
  }

  return (
    <footer className="bg-[#0f172a] text-slate-300 border-t border-slate-800 w-full overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-10">
          {/* Column 1: Brand & Purpose (2 cols on lg) */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#166534] text-white flex items-center justify-center shrink-0">
                <Tractor className="w-6 h-6" aria-hidden="true" />
              </div>
              <span className="text-xl sm:text-2xl font-black text-white tracking-tight">
                Agri<span className="text-[#22c55e]">Rent</span>
              </span>
            </div>

            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-sm">
              AgriRent connects farmers with equipment owners to make agricultural machinery rental simple, transparent, and affordable for rural communities.
            </p>

            <div className="pt-2 flex flex-wrap gap-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 border border-slate-700">
                <ShieldCheck className="w-3.5 h-3.5 text-[#22c55e]" /> Admin Verified
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 border border-slate-700">
                <CheckCircle className="w-3.5 h-3.5 text-[#22c55e]" /> 20% Fair Advance
              </span>
            </div>
          </div>

          {/* Column 2: Navigation Links */}
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider mb-3.5 sm:mb-4">
              Navigation
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => scrollTo('home')}
                  className="hover:text-[#22c55e] transition-colors py-1 text-left cursor-pointer"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollTo('about')}
                  className="hover:text-[#22c55e] transition-colors py-1 text-left cursor-pointer"
                >
                  About Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollTo('how-it-works')}
                  className="hover:text-[#22c55e] transition-colors py-1 text-left cursor-pointer"
                >
                  How It Works
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollTo('equipment')}
                  className="hover:text-[#22c55e] transition-colors py-1 text-left cursor-pointer"
                >
                  Equipment
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollTo('contact')}
                  className="hover:text-[#22c55e] transition-colors py-1 text-left cursor-pointer"
                >
                  Contact
                </button>
              </li>
              <li>
                <Link
                  to="/help"
                  className="hover:text-[#22c55e] transition-colors py-1 inline-block"
                >
                  Help & FAQs
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: For Farmers & Owners */}
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider mb-3.5 sm:mb-4">
              Platform Information
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => scrollTo('for-farmers')}
                  className="hover:text-[#22c55e] transition-colors py-1 text-left cursor-pointer"
                >
                  For Farmers
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollTo('for-owners')}
                  className="hover:text-[#22c55e] transition-colors py-1 text-left cursor-pointer"
                >
                  For Equipment Owners
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollTo('trust-support')}
                  className="hover:text-[#22c55e] transition-colors py-1 text-left cursor-pointer"
                >
                  Area Administrators
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollTo('faq')}
                  className="hover:text-[#22c55e] transition-colors py-1 text-left cursor-pointer"
                >
                  Booking & Payments FAQ
                </button>
              </li>
            </ul>
          </div>

          {/* Column 4: Contact & Support */}
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider mb-3.5 sm:mb-4">
              Contact & Support
            </h4>
            <div className="space-y-3 text-xs sm:text-sm text-slate-400">
              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-[#22c55e] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="block text-[10px] uppercase font-bold text-slate-500">Helpline</span>
                  <a href="tel:180024747368" className="text-white font-bold hover:text-[#22c55e]">
                    1800-AGRI-RENT
                  </a>
                  <span className="block text-[10px] text-slate-500">Mon - Sat, 8 AM - 8 PM</span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-[#22c55e] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="block text-[10px] uppercase font-bold text-slate-500">Email</span>
                  <a href="mailto:support@agrirent.com" className="text-slate-300 hover:text-[#22c55e] break-all">
                    support@agrirent.com
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#22c55e] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="block text-[10px] uppercase font-bold text-slate-500">Assistance</span>
                  <span className="text-slate-300">Regional Facilitation Hubs</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-10 sm:mt-12 pt-6 sm:pt-8 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left text-[11px] sm:text-xs text-slate-500">
          <p>© 2026 AgriRent. All rights reserved. Connecting Farmers and Agricultural Equipment Owners.</p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link to="/terms" className="hover:text-slate-300 transition-colors">
              Terms of Service
            </Link>
            <Link to="/privacy" className="hover:text-slate-300 transition-colors">
              Privacy Policy
            </Link>
            <button
              type="button"
              onClick={() => scrollTo('faq')}
              className="hover:text-slate-300 transition-colors"
            >
              FAQ
            </button>
            <button
              type="button"
              onClick={() => scrollTo('contact')}
              className="hover:text-slate-300 transition-colors"
            >
              Support
            </button>
          </div>
        </div>
      </div>
    </footer>
  )
}

export default Footer
