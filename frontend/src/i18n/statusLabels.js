/**
 * Translates raw backend booking/payment/verification/dispute status codes into
 * simple, human-readable English & Telugu messages with next-action guidance.
 * Never displays raw database codes such as IN_PROGRESS or PAYMENT_PENDING to farmers.
 */

export const BOOKING_STATUS_INFO = {
  PENDING: {
    stepNumber: 5,
    tone: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
    en: {
      label: 'Waiting for owner approval.',
      happened: 'Your booking request was sent to the equipment owner.',
      next: 'Wait for the owner to accept or reply to your request.',
    },
    te: {
      label: 'యజమాని ఆమోదం కోసం వేచి ఉంది.',
      happened: 'మీ బుకింగ్ అభ్యర్థన యజమానికి పంపబడింది.',
      next: 'యజమాని ఆమోదించే వరకు దయచేసి వేచి ఉండండి.',
    },
  },
  ACCEPTED: {
    stepNumber: 6,
    tone: 'bg-blue-50 text-blue-800 border-blue-200',
    dot: 'bg-blue-500',
    en: {
      label: 'Booking accepted. Advance payment required.',
      happened: 'Your booking has been accepted by the owner.',
      next: 'Please pay the 20% advance to confirm your booking.',
    },
    te: {
      label: 'బుకింగ్ ఆమోదించబడింది. 20% అడ్వాన్స్ చెల్లించాలి.',
      happened: 'యజమాని మీ బుకింగ్‌ను ఆమోదించారు.',
      next: 'మీ బుకింగ్ ఖరారు కావడానికి దయచేసి 20% అడ్వాన్స్ చెల్లించండి.',
    },
  },
  CONFIRMED: {
    stepNumber: 7,
    tone: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-500',
    en: {
      label: 'Ready for collection.',
      happened: 'Your 20% advance payment is verified and your dates are reserved.',
      next: 'Check the machine together with the owner and confirm collection.',
    },
    te: {
      label: 'యంత్రం తీసుకోవడానికి సిద్ధంగా ఉంది.',
      happened: 'మీ 20% అడ్వాన్స్ చెల్లింపు నిర్ధారించబడింది.',
      next: 'యజమానితో కలిసి యంత్రాన్ని చూసి తీసుకున్నట్లు నిర్ధారించండి.',
    },
  },
  IN_PROGRESS: {
    stepNumber: 8,
    tone: 'bg-green-50 text-green-800 border-green-200',
    dot: 'bg-green-600',
    en: {
      label: 'Equipment in use.',
      happened: 'You have collected the equipment and work is ongoing.',
      next: 'After finishing farm work, submit the return check and hand back the machine.',
    },
    te: {
      label: 'యంత్రం వినియోగంలో ఉంది.',
      happened: 'మీరు యంత్రాన్ని తీసుకున్నారు. పొలం పని కొనసాగుతోంది.',
      next: 'పని పూర్తయిన తర్వాత యంత్రాన్ని తిరిగి ఇచ్చి వాపసు నిర్ధారించండి.',
    },
  },
  COMPLETED: {
    stepNumber: 9,
    tone: 'bg-teal-50 text-teal-800 border-teal-200',
    dot: 'bg-teal-600',
    en: {
      label: 'Booking completed.',
      happened: 'The equipment has been returned safely and the booking is finished.',
      next: 'No more action needed. Thank you for using AgriRent!',
    },
    te: {
      label: 'బుకింగ్ పూర్తయింది.',
      happened: 'యంత్రం సురక్షితంగా తిరిగి అప్పగించబడింది. మీ అద్దె పూర్తయింది.',
      next: 'మరో చర్య అవసరం లేదు. ధన్యవాదాలు!',
    },
  },
  REJECTED: {
    stepNumber: 5,
    tone: 'bg-red-50 text-red-800 border-red-200',
    dot: 'bg-red-500',
    en: {
      label: 'Not accepted by owner.',
      happened: 'The equipment owner could not accept this booking request.',
      next: 'Search nearby equipment to book another available machine.',
    },
    te: {
      label: 'యజమాని అంగీకరించలేదు.',
      happened: 'ఈ తేదీలలో యజమాని ఈ అభ్యర్థనను ఆమోదించలేకపోయారు.',
      next: 'దగ్గరలో ఉన్న మరో యంత్రాన్ని వెతికి బుక్ చేసుకోండి.',
    },
  },
  CANCELLED: {
    stepNumber: 4,
    tone: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-400',
    en: {
      label: 'Booking cancelled.',
      happened: 'This booking request was cancelled.',
      next: 'Check refund details if an advance payment was made, or place a new booking.',
    },
    te: {
      label: 'బుకింగ్ రద్దు చేయబడింది.',
      happened: 'ఈ బుకింగ్ రద్దు చేయబడింది.',
      next: 'అడ్వాన్స్ చెల్లించి ఉంటే రీఫండ్ వివరాలు చూడండి, లేదా కొత్త బుకింగ్ చేయండి.',
    },
  },
  DISPUTED: {
    stepNumber: 8,
    tone: 'bg-orange-50 text-orange-800 border-orange-200',
    dot: 'bg-orange-500',
    en: {
      label: 'Under Area Admin review.',
      happened: 'An issue or damage was noted and sent for Area Admin checking.',
      next: 'Open Complaints & Support to view updates or add photos.',
    },
    te: {
      label: 'ఏరియా అడ్మిన్ పరిశీలనలో ఉంది.',
      happened: 'యంత్రం తిరిగి ఇచ్చేటప్పుడు సమస్య గుర్తించబడి అడ్మిన్‌కు పంపబడింది.',
      next: 'వివరాలు చూడటానికి లేదా ఫోటోలు జత చేయడానికి ఫిర్యాదుల విభాగాన్ని తెరవండి.',
    },
  },
}

export const PAYMENT_STATUS_INFO = {
  PAYMENT_PENDING: {
    tone: 'bg-amber-50 text-amber-800 border-amber-200',
    en: 'Payment Not Completed — Waiting for owner confirmation',
    te: 'చెల్లింపు పూర్తి కాలేదు — యజమాని నిర్ధారణ కోసం వేచి ఉంది',
  },
  PAYMENT_VERIFIED: {
    tone: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    en: 'Advance payment confirmed',
    te: 'అడ్వాన్స్ చెల్లింపు నిర్ధారించబడింది',
  },
  VERIFIED: {
    tone: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    en: 'Advance payment confirmed',
    te: 'అడ్వాన్స్ చెల్లింపు నిర్ధారించబడింది',
  },
  PAYMENT_REJECTED: {
    tone: 'bg-red-50 text-red-800 border-red-200',
    en: 'Payment declined — Refund due',
    te: 'చెల్లింపు తిరస్కరించబడింది — రీఫండ్ వస్తుంది',
  },
  REFUND_REQUIRED: {
    tone: 'bg-amber-50 text-amber-800 border-amber-200',
    en: 'Refund waiting to be sent',
    te: 'రీఫండ్ పంపడానికి సిద్ధంగా ఉంది',
  },
  REFUND_SUBMITTED: {
    tone: 'bg-blue-50 text-blue-800 border-blue-200',
    en: 'Refund sent — Please confirm receipt',
    te: 'రీఫండ్ పంపబడింది — అందినట్లు నిర్ధారించండి',
  },
  REFUNDED: {
    tone: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    en: 'Refund completed',
    te: 'రీఫండ్ పూర్తయింది',
  },
  REFUND_DISPUTED: {
    tone: 'bg-orange-50 text-orange-800 border-orange-200',
    en: 'Refund under admin review',
    te: 'రీఫండ్ అడ్మిన్ పరిశీలనలో ఉంది',
  },
}

export const EQUIPMENT_STATUS_INFO = {
  AVAILABLE: { en: 'Available for Booking', te: 'అద్దెకు సిద్ధంగా ఉంది', tone: 'bg-emerald-600 text-white' },
  BOOKED: { en: 'Equipment Reserved', te: 'యంత్రం రిజర్వ్ అయింది', tone: 'bg-blue-600 text-white' },
  IN_USE: { en: 'Equipment Currently in Use', te: 'యంత్రం ప్రస్తుతం పనిలో ఉంది', tone: 'bg-purple-600 text-white' },
  MAINTENANCE: { en: 'Under Repair', te: 'మరమ్మత్తులో ఉంది', tone: 'bg-amber-600 text-white' },
  DAMAGED: { en: 'Needs Repair', te: 'దెబ్బతిన్నది', tone: 'bg-red-600 text-white' },
  UNDER_INSPECTION: { en: 'Waiting for Approval', te: 'ఆమోదం కోసం వేచి ఉంది', tone: 'bg-amber-600 text-white' },
}

export const VERIFICATION_STATUS_INFO = {
  PENDING: { en: 'Waiting for Approval', te: 'ఆమోదం కోసం వేచి ఉంది', tone: 'bg-amber-100 text-amber-800' },
  VERIFIED: { en: 'Approved', te: 'ఆమోదించబడింది', tone: 'bg-emerald-100 text-emerald-800' },
  REJECTED: { en: 'Not Approved', te: 'ఆమోదించబడలేదు', tone: 'bg-red-100 text-red-800' },
}

export function getFriendlyBookingStatus(status, lang = 'en') {
  const key = String(status || '').toUpperCase()
  const entry = BOOKING_STATUS_INFO[key]
  if (!entry) {
    return {
      stepNumber: 1,
      tone: 'bg-slate-100 text-slate-700 border-slate-200',
      dot: 'bg-slate-400',
      label: lang === 'te' ? 'ప్రగతిలో ఉంది' : 'In Progress',
      happened: '',
      next: '',
    }
  }
  const locale = lang === 'te' ? entry.te : entry.en
  return {
    stepNumber: entry.stepNumber,
    tone: entry.tone,
    dot: entry.dot,
    ...locale,
  }
}

export function getFriendlyPaymentStatus(status, lang = 'en') {
  const key = String(status || '').toUpperCase()
  const entry = PAYMENT_STATUS_INFO[key]
  if (!entry) return lang === 'te' ? 'సమాచారం అందుబాటులో ఉంది' : 'Updated'
  return lang === 'te' ? entry.te : entry.en
}

export function getFriendlyEquipmentStatus(status, lang = 'en') {
  const key = String(status || '').toUpperCase()
  const entry = EQUIPMENT_STATUS_INFO[key]
  if (!entry) return { label: lang === 'te' ? 'పరిశీలనలో' : 'Updating', tone: 'bg-slate-600 text-white' }
  return { label: lang === 'te' ? entry.te : entry.en, tone: entry.tone }
}

export function getFriendlyVerificationStatus(status, lang = 'en') {
  const key = String(status || '').toUpperCase()
  const entry = VERIFICATION_STATUS_INFO[key]
  if (!entry) return { label: lang === 'te' ? 'పరిశీలనలో' : 'Checking', tone: 'bg-slate-100 text-slate-700' }
  return { label: lang === 'te' ? entry.te : entry.en, tone: entry.tone }
}
