import { Globe } from 'lucide-react'
import useLanguage from '../../hooks/useLanguage'

export default function LanguageToggle({ compact = false }) {
  const { language, setLanguage } = useLanguage()

  return (
    <div
      className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 shrink-0"
      role="group"
      aria-label="Language selector / భాష ఎంపిక"
    >
      <span className="hidden sm:inline-flex items-center px-2 text-slate-500" aria-hidden="true">
        <Globe className="w-3.5 h-3.5" />
      </span>

      <button
        type="button"
        onClick={() => setLanguage('en')}
        aria-pressed={language === 'en'}
        className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer min-h-[32px] sm:min-h-[34px] ${
          language === 'en'
            ? 'bg-[#166534] text-white shadow-2xs'
            : 'text-slate-700 hover:bg-white/80'
        }`}
      >
        {compact ? 'EN' : 'English'}
      </button>

      <button
        type="button"
        onClick={() => setLanguage('te')}
        aria-pressed={language === 'te'}
        className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer min-h-[32px] sm:min-h-[34px] ${
          language === 'te'
            ? 'bg-[#166534] text-white shadow-2xs'
            : 'text-slate-700 hover:bg-white/80'
        }`}
      >
        తెలుగు
      </button>
    </div>
  )
}
