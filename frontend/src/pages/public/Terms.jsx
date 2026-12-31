import { Link } from 'react-router-dom'
import { FileText, ArrowLeft, ShieldCheck } from 'lucide-react'
import useLanguage from '../../hooks/useLanguage'

export default function Terms() {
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
          <FileText className="w-3.5 h-3.5" />
          <span>{isTe ? 'సేవా నిబంధనలు' : 'AgriRent Platform Terms'}</span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-black text-[#1e293b]">
          {isTe ? 'నిబంధనలు మరియు షరతులు' : 'Terms and Conditions'}
        </h1>
        <p className="text-sm text-[#64748b]">
          {isTe
            ? 'అగ్రిరెంట్ వ్యవసాయ యంత్రాల అద్దె ప్లాట్‌ఫారమ్ వినియోగానికి సంబంధించిన నిబంధనలు.'
            : 'Clear guidelines governing equipment listings, bookings, advance payments, inspections, and dispute resolution on AgriRent.'}
        </p>
      </div>

      <div className="bg-white rounded-3xl border border-[#e2e8f0] p-6 sm:p-8 shadow-2xs space-y-6 text-sm text-slate-700 leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-lg font-extrabold text-slate-900">1. Platform Role & User Verification</h2>
          <p>
            AgriRent connects farmers seeking agricultural equipment with equipment owners. Every farmer, owner,
            and administrator must register with valid personal details and a complete location (State, District,
            Mandal, Village/Town, and PIN code). Equipment listings require Area Admin verification before becoming
            eligible for public rental bookings.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-extrabold text-slate-900">2. Bookings & 20% Advance Payment Policy</h2>
          <p>
            Farmers submit booking requests for specific rental dates. No payment is requested until the equipment
            owner accepts the booking. Once accepted, the farmer submits a 20% advance payment outside the platform
            via manual UPI or Bank Transfer and enters the transaction reference on AgriRent. The owner verifies the
            payment against their bank/UPI statement to confirm the booking. The remaining 80% balance is settled
            between farmer and owner per rental terms.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-extrabold text-slate-900">3. Pickup Location & Mandatory Condition Checks</h2>
          <p>
            Exact pickup addresses and coordinates are unlocked for the assigned farmer only after the owner accepts
            their booking. Before equipment handover and after return, both parties participate in the AgriRent
            Condition Check with photographic/video evidence to ensure fair handover and protection against false
            damage claims.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-extrabold text-slate-900">4. Cancellations, Refunds & Problem Resolution</h2>
          <p>
            Eligible cancellations and rejected/refunded bookings follow AgriRent refund tracking. Any operational
            dispute or refund disagreement is investigated first by the assigned local Area Admin and, where
            unresolved, escalated to the Super Admin for final binding resolution.
          </p>
        </section>

        <div className="p-4 rounded-2xl bg-[#f0fdf4] border border-green-200 flex items-start gap-3 text-xs text-[#166534]">
          <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
          <p>
            AgriRent prohibits duplicate accounts, fake transaction references, unauthorized account actions, or
            abusive behavior. Super Administrators retain authority to suspend or block non-compliant accounts.
          </p>
        </div>
      </div>
    </div>
  )
}
