import { CheckCircle2 } from 'lucide-react'
import useLanguage from '../../hooks/useLanguage'

const STEP_KEYS = [
  'booking.step.1',
  'booking.step.2',
  'booking.step.3',
  'booking.step.4',
  'booking.step.5',
  'booking.step.6',
  'booking.step.7',
  'booking.step.8',
]

function mapBookingStatusToStep(status) {
  switch (String(status || '').toUpperCase()) {
    case 'PENDING':
      return 5
    case 'ACCEPTED':
      return 6
    case 'CONFIRMED':
      return 7
    case 'IN_PROGRESS':
      return 8
    case 'COMPLETED':
      return 9 // All 8 completed
    default:
      return 4
  }
}

export default function BookingProgressSteps({
  currentStep = 1,
  bookingStatus = null,
  compact = false,
}) {
  const { language, t } = useLanguage()
  const activeStep = bookingStatus ? mapBookingStatusToStep(bookingStatus) : Number(currentStep || 1)

  if (compact) {
    const clamped = Math.min(activeStep, 8)
    const isFinished = activeStep > 8
    const stepLabel = isFinished
      ? language === 'te'
        ? 'అన్ని 8 దశలు పూర్తయ్యాయి'
        : 'All 8 steps completed'
      : `STEP ${clamped} / 8: ${t(`booking.step.${clamped}`)}`

    return (
      <div className="space-y-1.5 w-full">
        <div className="flex items-center justify-between text-xs font-bold text-[#166534]">
          <span>{stepLabel}</span>
          <span>{isFinished ? '100%' : `${Math.round(((clamped - 1) / 8) * 100)}%`}</span>
        </div>
        <div className="grid grid-cols-8 gap-1">
          {STEP_KEYS.map((_, idx) => {
            const stepNum = idx + 1
            const done = stepNum < activeStep
            const current = stepNum === activeStep
            return (
              <div
                key={stepNum}
                className={`h-2 rounded-full transition-colors ${
                  done
                    ? 'bg-[#166534]'
                    : current
                    ? 'bg-[#22c55e] ring-2 ring-green-200'
                    : 'bg-slate-200'
                }`}
                title={`STEP ${stepNum}`}
              />
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3 text-left">
      <h4 className="text-sm font-black text-slate-900">{t('booking.steps.title')}</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {STEP_KEYS.map((key, idx) => {
          const stepNum = idx + 1
          const isCompleted = stepNum < activeStep
          const isCurrent = stepNum === activeStep
          return (
            <div
              key={key}
              className={`flex items-center gap-2.5 p-2.5 rounded-2xl border text-xs transition-colors ${
                isCompleted
                  ? 'bg-[#f0fdf4] border-green-300 text-[#166534]'
                  : isCurrent
                  ? 'bg-emerald-700 border-emerald-700 text-white shadow-xs'
                  : 'bg-slate-50 border-slate-200 text-slate-500'
              }`}
            >
              <span
                className={`w-7 h-7 rounded-xl flex items-center justify-center font-black shrink-0 text-xs ${
                  isCompleted
                    ? 'bg-[#166534] text-white'
                    : isCurrent
                    ? 'bg-white text-[#166534]'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {isCompleted ? <CheckCircle2 className="w-4 h-4" /> : stepNum}
              </span>
              <div className="min-w-0">
                <span className="block text-[10px] font-bold uppercase opacity-80">
                  STEP {stepNum}
                </span>
                <span className="font-bold leading-snug block">{t(key)}</span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
