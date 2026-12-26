import { useState, useEffect } from 'react'
import { Volume2, Square } from 'lucide-react'
import useLanguage from '../../hooks/useLanguage'

export default function SpeakButton({ text, langOverride = null, className = '' }) {
  const { language, t } = useLanguage()
  const [isSpeaking, setIsSpeaking] = useState(false)

  const supported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'

  useEffect(() => {
    return () => {
      if (supported && isSpeaking) {
        try {
          window.speechSynthesis.cancel()
        } catch {
          // ignore cleanup failures
        }
      }
    }
  }, [supported, isSpeaking])

  if (!supported || !text) {
    return null
  }

  const targetLang = langOverride || (language === 'te' ? 'te-IN' : 'en-IN')

  const handleToggle = () => {
    try {
      if (isSpeaking) {
        window.speechSynthesis.cancel()
        setIsSpeaking(false)
        return
      }

      window.speechSynthesis.cancel()
      const utterance = new window.SpeechSynthesisUtterance(String(text))
      utterance.lang = targetLang
      utterance.rate = 0.92

      // Prefer matching installed voice cleanly if available
      const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : []
      const langPrefix = targetLang.split('-')[0]
      const matchingVoice = voices.find((v) => v.lang?.toLowerCase().startsWith(langPrefix))
      if (matchingVoice) {
        utterance.voice = matchingVoice
      }

      utterance.onend = () => setIsSpeaking(false)
      utterance.onerror = () => setIsSpeaking(false)

      setIsSpeaking(true)
      window.speechSynthesis.speak(utterance)
    } catch {
      setIsSpeaking(false)
    }
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={isSpeaking ? t('common.stopAudio') : t('common.listen')}
      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer min-h-[38px] ${
        isSpeaking
          ? 'bg-red-50 border-red-300 text-red-700 hover:bg-red-100'
          : 'bg-[#f0fdf4] border-green-300 text-[#166534] hover:bg-green-100'
      } ${className}`}
    >
      {isSpeaking ? (
        <>
          <Square className="w-3.5 h-3.5 fill-current shrink-0" />
          <span>{t('common.stopAudio')}</span>
        </>
      ) : (
        <>
          <Volume2 className="w-4 h-4 shrink-0" />
          <span>{t('common.listen')}</span>
        </>
      )}
    </button>
  )
}
