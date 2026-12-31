import { Link } from 'react-router-dom'
import { Shield, ArrowLeft, Lock } from 'lucide-react'
import useLanguage from '../../hooks/useLanguage'

export default function Privacy() {
  const { language } = useLanguage()
  const isTe = language === 'te'

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8 text-left">
      <div className="space-y-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-[#166534] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isTe ? 'హోమ్ పేజీకి వెళ్లండి' : 'Back to Home'}</span>
        </Link>

        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#f0fdf4] text-[#166534] text-xs font-bold border border-green-200">
          <Shield className="w-3.5 h-3.5" />
          <span>{isTe ? 'గోప్యతా విధానం' : 'Data Protection & Privacy'}</span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-black text-[#1e293b]">
          {isTe ? 'గోప్యతా విధానం' : 'Privacy Policy'}
        </h1>
        <p className="text-sm text-[#64748b]">
          {isTe
            ? 'రైతులు, యజమానులు మరియు అడ్మిన్‌ల వ్యక్తిగత సమాచారం మరియు లోకేషన్ వివరాలు ఎలా సురక్షితంగా ఉంటాయో తెలుసుకోండి.'
            : 'How AgriRent collects, stores, protects, and limits access to your account, contact, and location data.'}
        </p>
      </div>

      <div className="bg-white rounded-3xl border border-[#e2e8f0] p-6 sm:p-8 shadow-2xs space-y-6 text-sm text-slate-700 leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-lg font-extrabold text-slate-900">1. Information We Collect</h2>
          <p>
            During registration and profile management, AgriRent collects your full name, email address, mobile
            number, account role, mandatory location details (State, District, Mandal, Village/Town, PIN code),
            optional GPS coordinates, and optional profile photo. Equipment media and inspection evidence are stored
            securely using Cloudinary.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-extrabold text-slate-900">2. How Location & Pickup Addresses Are Used</h2>
          <p>
            Your village, mandal, district, PIN code, and coordinates are used to calculate approximate distance to
            nearby agricultural machinery and automatically allocate your nearest local Area Admin. Exact equipment
            pickup addresses are never exposed publicly and are shared only with the farmer whose booking has been
            accepted by the owner.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-extrabold text-slate-900">3. Security & Role-Based Access Control</h2>
          <p>
            Passwords are encrypted using bcrypt hashing and never returned in API responses or logs. Access to
            bookings, payment references, inspection photos, and dispute records is enforced using JWT authentication
            and strict role-based permissions. Public equipment ratings display only the farmer&apos;s name, rating,
            and review comment — never phone numbers or email addresses.
          </p>
        </section>

        <div className="p-4 rounded-2xl bg-[#f0fdf4] border border-green-200 flex items-start gap-3 text-xs text-[#166534]">
          <Lock className="w-5 h-5 shrink-0 mt-0.5" />
          <p>
            To update your location, profile picture, or contact details at any time, sign in and open{' '}
            <span className="font-bold">My Profile</span>. For support, email{' '}
            <a href="mailto:support@agrirent.com" className="underline font-bold">
              support@agrirent.com
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  )
}
