import { useState, useEffect, useCallback, useMemo } from 'react'
import LanguageContext from './LanguageContext'
import useAuth from '../hooks/useAuth'
import { translations } from '../i18n/translations'

const GLOBAL_LANG_KEY = 'agrirent_language'

function getUserLangKey(userId) {
  return userId ? `agrirent_language_u_${userId}` : null
}

function readStoredLanguage(userId) {
  try {
    const userKey = getUserLangKey(userId)
    const userLang = userKey ? localStorage.getItem(userKey) : null
    if (userLang === 'te' || userLang === 'en') return userLang
    const globalLang = localStorage.getItem(GLOBAL_LANG_KEY)
    if (globalLang === 'te' || globalLang === 'en') return globalLang
  } catch {
    // ignore storage failures
  }
  return 'en'
}

function LanguageProviderInner({ userId, children }) {
  const [language, setLanguageState] = useState(() => readStoredLanguage(userId))

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language === 'te' ? 'te' : 'en'
    }
  }, [language])

  const setLanguage = useCallback(
    (nextLang) => {
      const valid = nextLang === 'te' ? 'te' : 'en'
      setLanguageState(valid)
      try {
        localStorage.setItem(GLOBAL_LANG_KEY, valid)
        const userKey = getUserLangKey(userId)
        if (userKey) {
          localStorage.setItem(userKey, valid)
        }
      } catch {
        // ignore storage quota errors
      }
    },
    [userId]
  )

  const toggleLanguage = useCallback(() => {
    setLanguage(language === 'te' ? 'en' : 'te')
  }, [language, setLanguage])

  const t = useCallback(
    (key, vars = null) => {
      const dict = translations[language] || translations.en
      let text = dict[key] ?? translations.en[key] ?? key
      if (vars && typeof text === 'string') {
        Object.entries(vars).forEach(([k, v]) => {
          text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v ?? ''))
        })
      }
      return text
    },
    [language]
  )

  const value = useMemo(
    () => ({
      language,
      isTelugu: language === 'te',
      setLanguage,
      toggleLanguage,
      t,
    }),
    [language, setLanguage, toggleLanguage, t]
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function LanguageProvider({ children }) {
  const { user } = useAuth()
  const userId = user?.id || null

  return (
    <LanguageProviderInner key={userId || 'guest'} userId={userId}>
      {children}
    </LanguageProviderInner>
  )
}

export default LanguageProvider
