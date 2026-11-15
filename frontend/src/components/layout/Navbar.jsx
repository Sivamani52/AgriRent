import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Tractor,
  Menu,
  X,
  LogIn,
  UserPlus,
  Home,
  Info,
  Layers,
  Wrench,
  PhoneCall,
} from 'lucide-react'
import Button from '../common/Button'

function Navbar({ onOpenAuth }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [activeSection, setActiveSection] = useState('home')
  const location = useLocation()
  const navigate = useNavigate()

  const navItems = [
    { label: 'Home', targetId: 'home', icon: Home },
    { label: 'About Us', targetId: 'about', icon: Info },
    { label: 'How It Works', targetId: 'how-it-works', icon: Layers },
    { label: 'Equipment', targetId: 'equipment', icon: Wrench },
    { label: 'Contact', targetId: 'contact', icon: PhoneCall },
  ]

  // Track active section on scroll when on home page
  useEffect(() => {
    if (location.pathname !== '/') {
      return
    }

    const sectionIds = ['home', 'about', 'how-it-works', 'equipment', 'contact']
    const handleScroll = () => {
      const scrollPos = window.scrollY + 140
      for (const id of [...sectionIds].reverse()) {
        const el = document.getElementById(id)
        if (el && el.offsetTop <= scrollPos) {
          setActiveSection(id)
          break
        }
      }
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    handleScroll()
    return () => window.removeEventListener('scroll', handleScroll)
  }, [location.pathname])

  const currentActiveSection = location.pathname === '/' ? activeSection : ''

  const handleNavClick = (targetId) => {
    setIsMobileMenuOpen(false)
    if (location.pathname !== '/') {
      navigate(`/#${targetId}`)
      setTimeout(() => {
        const el = document.getElementById(targetId)
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' })
        }
      }, 100)
    } else {
      const el = document.getElementById(targetId)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' })
        setActiveSection(targetId)
      }
    }
  }

  const handleAuthAction = (role) => {
    setIsMobileMenuOpen(false)
    if (onOpenAuth) {
      onOpenAuth(role)
    }
  }

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#e2e8f0] shadow-2xs w-full">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20 gap-2">
          {/* Left: Logo & Brand Name */}
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="flex items-center gap-2.5 sm:gap-3 text-left group focus:outline-none focus:ring-2 focus:ring-[#166534] rounded-2xl p-1 min-w-0 cursor-pointer"
          >
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-2xl bg-[#166534] text-white flex items-center justify-center shadow-xs group-hover:bg-[#14532d] transition-colors shrink-0">
              <Tractor className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="text-lg sm:text-2xl font-black text-[#1e293b] tracking-tight block leading-tight truncate">
                Agri<span className="text-[#166534]">Rent</span>
              </span>
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#64748b] hidden sm:block -mt-0.5 tracking-wide truncate">
                Agricultural Equipment Rental
              </span>
            </div>
          </button>

          {/* Center: Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1 shrink-0" aria-label="Main Navigation">
            {navItems.map((item) => {
              const isActive = currentActiveSection === item.targetId
              return (
                <button
                  key={item.targetId}
                  type="button"
                  onClick={() => handleNavClick(item.targetId)}
                  className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition-all duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-[#f0fdf4] text-[#166534]'
                      : 'text-[#1e293b] hover:text-[#166534] hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              )
            })}
          </nav>

          {/* Right: Login & Get Started Buttons */}
          <div className="hidden lg:flex items-center gap-2.5 shrink-0">
            <Button
              variant="ghost"
              size="sm"
              icon={LogIn}
              onClick={() => handleAuthAction('login')}
            >
              Login
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={UserPlus}
              onClick={() => handleAuthAction('register')}
            >
              Get Started
            </Button>
          </div>

          {/* Mobile Hamburger Button */}
          <div className="flex lg:hidden shrink-0">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2.5 min-w-[44px] min-h-[44px] rounded-xl text-[#1e293b] hover:bg-slate-100 flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-[#166534] cursor-pointer"
              aria-label={isMobileMenuOpen ? 'Close main menu' : 'Open main menu'}
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? (
                <X className="w-6 h-6" aria-hidden="true" />
              ) : (
                <Menu className="w-6 h-6" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {isMobileMenuOpen && (
        <div className="lg:hidden border-t border-[#e2e8f0] bg-white px-4 pt-3 pb-6 space-y-3 w-full animate-in fade-in slide-in-from-top-2 duration-150 shadow-lg">
          <nav className="space-y-1" aria-label="Mobile Navigation">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = currentActiveSection === item.targetId
              return (
                <button
                  key={item.targetId}
                  type="button"
                  onClick={() => handleNavClick(item.targetId)}
                  className={`w-full px-4 py-3 rounded-xl text-base font-semibold min-h-[44px] flex items-center gap-3 transition-colors text-left cursor-pointer ${
                    isActive
                      ? 'bg-[#f0fdf4] text-[#166534]'
                      : 'text-[#1e293b] hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-5 h-5 text-[#166534] shrink-0" />
                  <span>{item.label}</span>
                </button>
              )
            })}
          </nav>

          <div className="pt-3 border-t border-[#e2e8f0] flex flex-col gap-2.5">
            <Button
              variant="outline"
              size="md"
              className="w-full min-h-[44px]"
              icon={LogIn}
              onClick={() => handleAuthAction('login')}
            >
              Login
            </Button>
            <Button
              variant="primary"
              size="md"
              className="w-full min-h-[44px]"
              icon={UserPlus}
              onClick={() => handleAuthAction('register')}
            >
              Get Started
            </Button>
          </div>
        </div>
      )}
    </header>
  )
}

export default Navbar
