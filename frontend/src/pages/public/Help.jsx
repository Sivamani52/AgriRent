import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Phone,
  Mail,
  HelpCircle,
  CheckCircle,
  ShieldCheck,
  Tractor,
  Search,
  CalendarCheck,
  CreditCard,
  ClipboardCheck,
  RotateCcw,
  PhoneCall,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import useLanguage from '../../hooks/useLanguage'
import useAuth from '../../hooks/useAuth'
import LanguageToggle from '../../components/common/LanguageToggle'
import SpeakButton from '../../components/common/SpeakButton'
import Card from '../../components/common/Card'

function Help() {
  const { language, t } = useLanguage()
  const { isAuthenticated, user, getRoleDashboardPath } = useAuth()
  const [searchQuery, setSearchQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState('ALL')
  const [expandedFaq, setExpandedFaq] = useState(0)

  const pictureGuides = useMemo(() => {
    if (language === 'te') {
      return [
        {
          id: 'search',
          icon: Search,
          step: 'మార్గదర్శకం 1',
          title: 'యంత్రం ఎలా వెతకాలి?',
          steps: [
            'డ్యాష్‌బోర్డ్‌లో "యంత్రాలు వెతకండి" కార్డ్ నొక్కండి.',
            'ట్రాక్టర్, రోటవేటర్ లేదా హార్వెస్టర్ బటన్ ఎంచుకోండి.',
            'మీ ఊరికి దగ్గరలో ఉన్న యంత్రాలు ముందుగా కనిపిస్తాయి.',
          ],
        },
        {
          id: 'book',
          icon: CalendarCheck,
          step: 'మార్గదర్శకం 2',
          title: 'ట్రాక్టర్ ఎలా బుక్ చేయాలి?',
          steps: [
            'మీకు నచ్చిన యంత్రం మీద "వివరాలు చూడండి / ఇప్పుడే బుక్ చేయండి" నొక్కండి.',
            'ప్రారంభ మరియు ముగింపు తేదీలు ఎంచుకొని మొత్తం అద్దె చూడండి.',
            '"బుకింగ్ అభ్యర్థన పంపండి" నొక్కి యజమాని ఆమోదం కోసం వేచి ఉండండి.',
          ],
        },
        {
          id: 'advance',
          icon: CreditCard,
          step: 'మార్గదర్శకం 3',
          title: '20% అడ్వాన్స్ ఎలా చెల్లించాలి?',
          steps: [
            'యజమాని ఆమోదించిన తర్వాత "నా చెల్లింపులు" పేజీ తెరవండి.',
            'యజమాని UPI ID లేదా బ్యాంక్ ఖాతాకు 20% అడ్వాన్స్ పంపండి.',
            'ట్రాన్సాక్షన్ నంబర్ (UTR/Ref) నమోదు చేసి పంపండి.',
          ],
        },
        {
          id: 'collect',
          icon: ClipboardCheck,
          step: 'మార్గదర్శకం 4',
          title: 'యంత్రం ఎలా తీసుకోవాలి?',
          steps: [
            'చెల్లింపు ఖరారైన తర్వాత యజమాని వద్దకు వెళ్లండి.',
            'యంత్రం ఇంజిన్, టైర్లు, ఇంధనం స్థితిని కలిసి సరిచూడండి.',
            '"యంత్రం తీసుకున్నాను" అని నిర్ధారించండి.',
          ],
        },
        {
          id: 'return',
          icon: RotateCcw,
          step: 'మార్గదర్శకం 5',
          title: 'యంత్రం ఎలా తిరిగి ఇవ్వాలి?',
          steps: [
            'పొలం పని పూర్తయ్యాక యంత్రాన్ని శుభ్రంగా తిరిగి అప్పగించండి.',
            '"యంత్రం తనిఖీ & వాపసు" పేజీలో వాపసు స్థితిని నమోదు చేయండి.',
            'యజమాని నిర్ధారించిన వెంటనే మీ బుకింగ్ పూర్తవుతుంది.',
          ],
        },
        {
          id: 'support',
          icon: PhoneCall,
          step: 'మార్గదర్శకం 6',
          title: 'సహాయం లేదా ఫిర్యాదు ఎలా చేయాలి?',
          steps: [
            'ఏదైనా సమస్య ఉంటే మీ స్థానిక ఏరియా అడ్మిన్‌కు చెప్పండి లేదా "ఫిర్యాదులు" తెరవండి.',
            'ఉచిత హెల్ప్‌లైన్ 1800-AGRI-RENT నంబర్‌కు కాల్ చేయవచ్చు.',
            'లేదా support@agrirent.com కు ఇమెయిల్ పంపండి.',
          ],
        },
      ]
    }

    return [
      {
        id: 'search',
        icon: Search,
        step: 'Guide 1',
        title: 'How to search for equipment',
        steps: [
          'Open "Find Equipment" from your dashboard.',
          'Tap Tractor, Rotavator, Harvester, or type the machine name.',
          'Nearest approved machines to your village appear at the top.',
        ],
      },
      {
        id: 'book',
        icon: CalendarCheck,
        step: 'Guide 2',
        title: 'How to book a tractor',
        steps: [
          'Tap "View Equipment / Book Now" on the tractor you want.',
          'Pick your Start Date and End Date to check the total price.',
          'Tap "Send Booking Request" and wait for owner approval.',
        ],
      },
      {
        id: 'advance',
        icon: CreditCard,
        step: 'Guide 3',
        title: 'How to pay the 20% advance',
        steps: [
          'After the owner accepts, open "My Payments".',
          'Send the 20% advance using the owner UPI ID or Bank details shown.',
          'Enter your transaction reference number and tap Submit.',
        ],
      },
      {
        id: 'collect',
        icon: ClipboardCheck,
        step: 'Guide 4',
        title: 'How to collect equipment',
        steps: [
          'Once payment is verified, meet the owner to pick up the machine.',
          'Check engine, tyres, body, and fuel level together.',
          'Tap Confirm Collection in "Check & Return".',
        ],
      },
      {
        id: 'return',
        icon: RotateCcw,
        step: 'Guide 5',
        title: 'How to return equipment',
        steps: [
          'Hand back the equipment safely after finishing field work.',
          'Submit the return check in "Check & Return".',
          'Once the owner confirms, your booking is marked Completed.',
        ],
      },
      {
        id: 'support',
        icon: PhoneCall,
        step: 'Guide 6',
        title: 'How to contact support',
        steps: [
          'Ask your local Area Administrator or open "Help & Complaints".',
          'Call our toll-free helpline: 1800-AGRI-RENT.',
          'Or write to support@agrirent.com for quick assistance.',
        ],
      },
    ]
  }, [language])

  const categories = useMemo(
    () =>
      language === 'te'
        ? [
            { id: 'ALL', label: 'అన్ని ప్రశ్నలు' },
            { id: 'RENTAL', label: 'యంత్రం అద్దె' },
            { id: 'PAYMENT', label: '20% అడ్వాన్స్ & చెల్లింపులు' },
            { id: 'INSPECTION', label: 'తనిఖీ & నష్టం' },
            { id: 'OWNER', label: 'యజమానుల కోసం' },
          ]
        : [
            { id: 'ALL', label: 'All Questions' },
            { id: 'RENTAL', label: 'Renting Equipment' },
            { id: 'PAYMENT', label: '20% Advance & Payments' },
            { id: 'INSPECTION', label: 'Checks & Damage' },
            { id: 'OWNER', label: 'For Owners' },
          ],
    [language]
  )

  const faqs = useMemo(
    () =>
      language === 'te'
        ? [
            {
              category: 'RENTAL',
              question: 'అగ్రిరెంట్ లో యంత్రాన్ని ఎలా అద్దెకు తీసుకోవాలి?',
              answer:
                'మీ ఊరు ఎంచుకొని యంత్రాలు వెతకండి, తేదీలు ఎంచుకొని బుకింగ్ అభ్యర్థన పంపండి. యజమాని ఆమోదించిన తర్వాత 20% అడ్వాన్స్ చెల్లించి యంత్రం తీసుకోవచ్చు.',
            },
            {
              category: 'PAYMENT',
              question: '20% అడ్వాన్స్ చెల్లింపు ఎలా పనిచేస్తుంది?',
              answer:
                'యజమాని బుకింగ్ ఆమోదించిన తర్వాత మాత్రమే 20% అడ్వాన్స్ UPI లేదా బ్యాంక్ ద్వారా పంపి, దాని రిఫరెన్స్ నంబర్ యాప్‌లో నమోదు చేయాలి. యజమాని పరిశీలించి బుకింగ్ ఖరారు చేస్తారు.',
            },
            {
              category: 'INSPECTION',
              question: 'యంత్రం తీసుకునే మరియు తిరిగి ఇచ్చే తనిఖీ ఎందుకు?',
              answer:
                'రైతు మరియు యజమాని ఇద్దరి భద్రత కోసం యంత్రం ఇచ్చేటప్పుడు మరియు తిరిగి తీసుకునేటప్పుడు యంత్రం స్థితి, ఇంధనం మరియు ఫోటోలు నమోదు చేస్తాము.',
            },
            {
              category: 'OWNER',
              question: 'యజమానులు తమ ట్రాక్టర్లు ఎలా చేర్చాలి?',
              answer:
                'యజమాని పోర్టల్‌లో "కొత్త యంత్రం చేర్చండి" నొక్కి 6 సులభ దశల్లో పేరు, రకం, అద్దె, ఊరు మరియు ఫోటోలు పంపండి. ఏరియా అడ్మిన్ ఆమోదించిన తర్వాత రైతులకు కనిపిస్తుంది.',
            },
          ]
        : [
            {
              category: 'RENTAL',
              question: 'How do I rent equipment on AgriRent?',
              answer:
                'Search verified machinery near your village, pick your start and end dates, and send a booking request. Once the owner accepts, pay the 20% advance to confirm.',
            },
            {
              category: 'PAYMENT',
              question: 'How does the 20% advance payment work?',
              answer:
                'You only pay the 20% advance after the owner accepts your request. Send it via UPI or bank transfer and submit your transaction reference number for owner confirmation.',
            },
            {
              category: 'INSPECTION',
              question: 'Why do we check the machine before and after rental?',
              answer:
                'Checking engine, tyres, fuel, and photos before pickup and upon return protects both the farmer and the equipment owner from unfair claims.',
            },
            {
              category: 'OWNER',
              question: 'How can owners add their tractors or machines?',
              answer:
                'Open "Add Equipment" in your Owner portal and follow the 6 guided steps. Your local Area Administrator will review and approve it.',
            },
          ],
    [language]
  )

  const filteredFaqs = faqs.filter((faq) => {
    const matchesCategory = activeCategory === 'ALL' || faq.category === activeCategory
    const q = searchQuery.toLowerCase()
    const matchesSearch = faq.question.toLowerCase().includes(q) || faq.answer.toLowerCase().includes(q)
    return matchesCategory && matchesSearch
  })

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10 text-left w-full">
      {/* Header + Language Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#f0fdf4] border border-green-200 text-[#166534] text-xs sm:text-sm font-bold">
            <HelpCircle className="w-4 h-4 shrink-0" />
            <span>{t('common.helpSupport')}</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black text-[#1e293b] tracking-tight">
            {language === 'te' ? 'అగ్రిరెంట్ సులభ సహాయ కేంద్రం' : 'Simple Step-by-Step Help'}
          </h1>
          <p className="text-sm sm:text-base text-[#64748b]">
            {language === 'te'
              ? 'ప్రతి దశను చదవండి లేదా స్పీకర్ బటన్ నొక్కి తెలుగు/ఇంగ్లీషులో వినండి.'
              : 'Read simple guides or press Listen to hear instructions aloud.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <LanguageToggle />
          {isAuthenticated && (
            <Link
              to={getRoleDashboardPath(user?.role)}
              className="px-4 py-2.5 rounded-xl bg-[#166534] text-white text-xs sm:text-sm font-bold hover:bg-[#14532d]"
            >
              {language === 'te' ? 'నా డ్యాష్‌బోర్డ్' : 'Back to Dashboard'}
            </Link>
          )}
        </div>
      </div>

      {/* 6 Illustrated Step-by-Step Picture Guides with SpeakButton */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {pictureGuides.map((guide) => {
          const Icon = guide.icon
          const speechText = `${guide.title}. ${guide.steps.join(' ')}`
          return (
            <div
              key={guide.id}
              className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-2xs flex flex-col justify-between gap-4"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-[#f0fdf4] border border-green-200 text-[#166534] flex items-center justify-center shrink-0">
                      <Icon className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-xs font-extrabold uppercase text-[#166534] block">
                        {guide.step}
                      </span>
                      <h2 className="text-base sm:text-lg font-black text-slate-900 leading-snug">
                        {guide.title}
                      </h2>
                    </div>
                  </div>
                </div>

                <ol className="space-y-2.5 text-sm text-slate-700">
                  {guide.steps.map((s, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-[#166534] text-white text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span className="leading-snug">{s}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end">
                <SpeakButton text={speechText} />
              </div>
            </div>
          )
        })}
      </section>

      {/* Contact Cards */}
      <div className="bg-white rounded-3xl border border-[#e2e8f0] p-5 sm:p-7 shadow-2xs grid grid-cols-1 md:grid-cols-3 gap-5 items-center">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center shrink-0">
            <Phone className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs uppercase font-bold text-[#64748b]">
              {language === 'te' ? 'ఉచిత హెల్ప్‌లైన్' : 'Toll-Free Helpline'}
            </p>
            <p className="text-lg font-black text-[#1e293b]">1800-AGRI-RENT</p>
          </div>
        </div>

        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center shrink-0">
            <Mail className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs uppercase font-bold text-[#64748b]">
              {language === 'te' ? 'ఇమెయిల్ సహాయం' : 'Email Support'}
            </p>
            <p className="text-base sm:text-lg font-black text-[#1e293b]">support@agrirent.com</p>
          </div>
        </div>

        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs uppercase font-bold text-[#64748b]">
              {language === 'te' ? 'ఏరియా అడ్మిన్ సహాయం' : 'Local Area Admin'}
            </p>
            <p className="text-base font-black text-[#1e293b]">
              {language === 'te' ? 'మీ మండల సహాయ కేంద్రం' : 'District Assistance'}
            </p>
          </div>
        </div>
      </div>

      {/* FAQ Section */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
            <Tractor className="w-6 h-6 text-[#166534]" />
            <span>{language === 'te' ? 'తరచుగా అడిగే ప్రశ్నలు' : 'Common Questions'}</span>
          </h2>

          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={language === 'te' ? 'సందేహాలు వెతకండి...' : 'Search questions...'}
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-300 bg-white text-sm min-h-[44px]"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer min-h-[40px] ${
                activeCategory === cat.id
                  ? 'bg-[#166534] text-white'
                  : 'bg-white text-slate-700 border border-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {filteredFaqs.length === 0 ? (
            <Card className="text-center py-8">
              <p className="text-sm text-slate-600">{t('farmer.search.noResults')}</p>
            </Card>
          ) : (
            filteredFaqs.map((faq, index) => {
              const isExpanded = expandedFaq === index
              return (
                <div key={index} className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setExpandedFaq(isExpanded ? null : index)}
                    className="w-full flex items-center justify-between p-4 sm:p-5 text-left cursor-pointer hover:bg-slate-50 gap-3"
                  >
                    <span className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2.5">
                      <CheckCircle className="w-5 h-5 text-[#166534] shrink-0" />
                      <span>{faq.question}</span>
                    </span>
                    {isExpanded ? <ChevronUp className="w-5 h-5 shrink-0" /> : <ChevronDown className="w-5 h-5 shrink-0" />}
                  </button>

                  {isExpanded && (
                    <div className="px-4 sm:px-5 pb-5 pt-2 text-sm text-slate-700 leading-relaxed border-t border-slate-100 space-y-3">
                      <p>{faq.answer}</p>
                      <SpeakButton text={`${faq.question}. ${faq.answer}`} />
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      </section>
    </div>
  )
}

export default Help
