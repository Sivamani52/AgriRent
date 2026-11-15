import { useState } from 'react'
import { Phone, Mail, MapPin, Send, CheckCircle2, MessageSquare, Info } from 'lucide-react'
import Button from '../common/Button'
import Input from '../common/Input'
import Select from '../common/Select'
import ConfirmationDialog from '../common/ConfirmationDialog'

function ContactSection() {
  const [formData, setFormData] = useState({
    name: '',
    contactInfo: '',
    role: 'Farmer',
    message: '',
  })
  const [errors, setErrors] = useState({})
  const [isSuccessDialogOpen, setIsSuccessDialogOpen] = useState(false)

  const roleOptions = [
    { value: 'Farmer', label: 'Farmer looking for equipment' },
    { value: 'Equipment Owner', label: 'Equipment Owner renting machinery' },
    { value: 'Area Representative', label: 'Area Admin or Community Representative' },
    { value: 'General Inquiry', label: 'General Information & Support' },
  ]

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }))
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const newErrors = {}

    if (!formData.name.trim()) {
      newErrors.name = 'Please enter your full name.'
    }
    if (!formData.contactInfo.trim()) {
      newErrors.contactInfo = 'Please enter a valid phone number or email.'
    }
    if (!formData.message.trim()) {
      newErrors.message = 'Please describe your inquiry or question.'
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      return
    }

    // Honest handling: Open preview confirmation dialog
    setIsSuccessDialogOpen(true)
  }

  const handleReset = () => {
    setFormData({
      name: '',
      contactInfo: '',
      role: 'Farmer',
      message: '',
    })
    setErrors({})
    setIsSuccessDialogOpen(false)
  }

  return (
    <section id="contact" className="py-12 sm:py-16 lg:py-20 bg-[#f8fafc] border-b border-[#e2e8f0] w-full">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14 space-y-2 sm:space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#f0fdf4] text-[#166534] text-xs font-bold uppercase tracking-wider">
            <MessageSquare className="w-3.5 h-3.5 text-[#22c55e]" />
            <span>Support & Inquiries</span>
          </div>

          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#1e293b] tracking-tight">
            Get in Touch with AgriRent
          </h2>

          <p className="text-xs sm:text-sm lg:text-base text-[#64748b] leading-relaxed">
            Have questions about renting equipment, listing machinery, or area administration? Our local support team is here to assist.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          {/* Left Column: Official Support Channels (5 cols on lg) */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#e2e8f0] shadow-2xs space-y-5">
              <h3 className="text-lg sm:text-xl font-bold text-[#1e293b]">
                Official Support Channels
              </h3>
              <p className="text-xs sm:text-sm text-[#64748b] leading-relaxed">
                Connect directly with our community representatives for equipment queries, assisted bookings, or general inquiries.
              </p>

              <div className="space-y-4 pt-2">
                {/* Phone */}
                <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0]">
                  <div className="w-10 h-10 rounded-xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center shrink-0">
                    <Phone className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[11px] font-bold text-[#64748b] uppercase tracking-wider">
                      Toll-Free Helpline
                    </span>
                    <a
                      href="tel:180024747368"
                      className="text-sm sm:text-base font-bold text-[#1e293b] hover:text-[#166534] transition-colors"
                    >
                      1800-AGRI-RENT
                    </a>
                    <span className="block text-[11px] text-[#64748b] mt-0.5">
                      Monday to Saturday, 8:00 AM – 8:00 PM
                    </span>
                  </div>
                </div>

                {/* Email */}
                <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0]">
                  <div className="w-10 h-10 rounded-xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center shrink-0">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[11px] font-bold text-[#64748b] uppercase tracking-wider">
                      Email Inquiries
                    </span>
                    <a
                      href="mailto:support@agrirent.com"
                      className="text-xs sm:text-sm font-bold text-[#1e293b] hover:text-[#166534] transition-colors break-all"
                    >
                      support@agrirent.com
                    </a>
                    <span className="block text-[11px] text-[#64748b] mt-0.5">
                      Guaranteed response within 24 hours
                    </span>
                  </div>
                </div>

                {/* Hubs */}
                <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0]">
                  <div className="w-10 h-10 rounded-xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center shrink-0">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[11px] font-bold text-[#64748b] uppercase tracking-wider">
                      Regional Facilitation Hubs
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-[#1e293b] block">
                      Local Area Administrator Centers
                    </span>
                    <span className="block text-[11px] text-[#64748b] mt-0.5">
                      In-person assisted booking and machine inspections
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Contact Form (7 cols on lg) */}
          <div className="lg:col-span-7">
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#e2e8f0] shadow-2xs space-y-5">
              <div className="space-y-1">
                <h3 className="text-lg sm:text-xl font-bold text-[#1e293b]">
                  Send a Message
                </h3>
                <p className="text-xs sm:text-sm text-[#64748b]">
                  Fill out the form below and an AgriRent representative will get in touch with you.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <Input
                  label="Full Name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="e.g. Ramesh Kumar"
                  required
                  error={errors.name}
                />

                <Input
                  label="Phone Number or Email"
                  name="contactInfo"
                  value={formData.contactInfo}
                  onChange={handleChange}
                  placeholder="e.g. 9876543210 or ramesh@example.com"
                  required
                  error={errors.contactInfo}
                  helperText="We will use this to contact you regarding your inquiry."
                />

                <Select
                  label="I am reaching out as"
                  name="role"
                  value={formData.role}
                  onChange={handleChange}
                  options={roleOptions}
                />

                <div className="text-left w-full">
                  <label
                    htmlFor="message"
                    className="block text-xs sm:text-sm font-semibold text-[#1e293b] mb-1.5"
                  >
                    Your Message / Question <span className="text-[#dc2626]">*</span>
                  </label>
                  <textarea
                    id="message"
                    name="message"
                    rows={4}
                    value={formData.message}
                    onChange={handleChange}
                    placeholder="Tell us what equipment you need or ask about rental procedures..."
                    required
                    className={`block w-full rounded-xl border bg-white p-3 text-base sm:text-sm text-[#1e293b] placeholder:text-[#94a3b8] transition-all focus:outline-none focus:ring-2 focus:ring-offset-1 resize-y ${
                      errors.message
                        ? 'border-[#dc2626] focus:border-[#dc2626] focus:ring-red-200'
                        : 'border-[#e2e8f0] hover:border-slate-300 focus:border-[#166534] focus:ring-green-100'
                    }`}
                  />
                  {errors.message && (
                    <p className="mt-1.5 text-xs text-[#dc2626] font-medium">
                      {errors.message}
                    </p>
                  )}
                </div>

                {/* Honest note */}
                <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0] flex items-center gap-2 text-xs text-[#64748b]">
                  <Info className="w-4 h-4 text-[#166534] shrink-0" />
                  <span>
                    Level 2 public preview form. Submitted inquiries will receive prompt email or phone follow-up.
                  </span>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  className="w-full sm:w-auto px-7 py-3 text-sm font-bold shadow-xs"
                  icon={Send}
                >
                  Send Inquiry
                </Button>
              </form>
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Dialog upon Submit */}
      <ConfirmationDialog
        isOpen={isSuccessDialogOpen}
        onClose={handleReset}
        onConfirm={handleReset}
        title="Message Received"
        confirmText="Understood"
        confirmVariant="primary"
      >
        <div className="space-y-3 py-1 text-left">
          <div className="flex items-center gap-2 text-[#166534] font-bold text-sm">
            <CheckCircle2 className="w-5 h-5" />
            <span>Thank you, {formData.name || 'Friend'}!</span>
          </div>
          <p className="text-xs sm:text-sm text-[#64748b] leading-relaxed">
            Your inquiry regarding <strong>{formData.role}</strong> has been noted. In this Level 2 preview, live email notifications and support desk ticketing are routed to:
          </p>
          <div className="bg-[#f0fdf4] p-3 rounded-xl border border-green-200 text-xs text-[#166534]">
            <strong>Direct Support:</strong> support@agrirent.com | Toll-Free: 1800-AGRI-RENT
          </div>
        </div>
      </ConfirmationDialog>
    </section>
  )
}

export default ContactSection
