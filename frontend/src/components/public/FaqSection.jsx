import { useState } from 'react'
import { ChevronDown, HelpCircle } from 'lucide-react'

function FaqSection() {
  // Track open accordion index, default first open
  const [openIndex, setOpenIndex] = useState(0)

  const faqs = [
    {
      question: 'What is AgriRent?',
      answer:
        'AgriRent is an agricultural equipment rental platform that connects farmers who need machinery with local equipment owners who want to rent out their tractors, implements, and harvesters on transparent daily or hourly terms.',
    },
    {
      question: 'Who can use AgriRent?',
      answer:
        'AgriRent is open to all farmers looking to hire machinery for land preparation, sowing, crop protection, or harvesting. It is also designed for individual equipment owners, custom hiring centers, and local Area Administrators who support rural communities.',
    },
    {
      question: 'How can farmers find equipment?',
      answer:
        'Farmers can browse equipment categories by machinery type and village location, review machine power and rates, and submit a booking request directly through the website or in-person with help from their local Area Administrator.',
    },
    {
      question: 'How can equipment owners list machinery?',
      answer:
        'Equipment owners register an account, enter machinery details (make, model, horsepower, and rental rates), upload photos, and submit for verification by the local Area Administrator before public listing.',
    },
    {
      question: 'How does booking work?',
      answer:
        'A farmer selects the required machine and dates and sends a booking request. The owner reviews and accepts the request. The farmer then submits the 20% advance payment to lock the dates, and both parties complete a condition checklist at handover.',
    },
    {
      question: 'How are payments handled?',
      answer:
        'AgriRent uses a fair 20% advance payment upon owner acceptance to lock your reserved dates. The owner has a 12-hour grace window to verify the advance payment. The remaining rental balance is settled upon equipment handover.',
    },
    {
      question: 'Can farmers receive booking assistance?',
      answer:
        'Yes! Farmers who do not have smartphones or internet access can visit their local Area Administrator at a community facilitation hub. The administrator will search for equipment, place booking requests on their behalf, and coordinate handover.',
    },
  ]

  const toggleFaq = (idx) => {
    setOpenIndex(openIndex === idx ? -1 : idx)
  }

  return (
    <section id="faq" className="py-12 sm:py-16 lg:py-20 bg-white border-b border-[#e2e8f0] w-full">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14 space-y-2 sm:space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#f0fdf4] text-[#166534] text-xs font-bold uppercase tracking-wider">
            <HelpCircle className="w-3.5 h-3.5 text-[#22c55e]" />
            <span>Got Questions?</span>
          </div>

          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#1e293b] tracking-tight">
            Frequently Asked Questions
          </h2>

          <p className="text-xs sm:text-sm lg:text-base text-[#64748b] leading-relaxed">
            Everything you need to know about AgriRent, machinery rental procedures, and advance payments.
          </p>
        </div>

        {/* Accordion Container */}
        <div className="space-y-3 sm:space-y-4">
          {faqs.map((faq, idx) => {
            const isOpen = openIndex === idx
            return (
              <div
                key={idx}
                className={`rounded-2xl border transition-all ${
                  isOpen
                    ? 'border-[#166534] bg-[#f0fdf4]/40 shadow-xs'
                    : 'border-[#e2e8f0] bg-white hover:border-slate-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleFaq(idx)}
                  className="w-full px-5 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-4 text-left focus:outline-none focus:ring-2 focus:ring-[#166534] rounded-2xl cursor-pointer min-h-[48px]"
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${idx}`}
                >
                  <span className="text-sm sm:text-base font-bold text-[#1e293b] leading-snug">
                    {idx + 1}. {faq.question}
                  </span>
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 ${
                      isOpen
                        ? 'bg-[#166534] text-white rotate-180'
                        : 'bg-slate-100 text-[#64748b]'
                    }`}
                  >
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </button>

                {isOpen && (
                  <div
                    id={`faq-answer-${idx}`}
                    className="px-5 sm:px-6 pb-4 sm:pb-5 pt-1 text-xs sm:text-sm text-[#64748b] leading-relaxed border-t border-green-100/60"
                  >
                    <p>{faq.answer}</p>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Support Note */}
        <div className="mt-8 text-center text-xs sm:text-sm text-[#64748b]">
          <span>Still have questions? </span>
          <a
            href="#contact"
            className="text-[#166534] font-bold hover:underline"
          >
            Reach out to our support team
          </a>
          <span> or contact your local Area Administrator.</span>
        </div>
      </div>
    </section>
  )
}

export default FaqSection
