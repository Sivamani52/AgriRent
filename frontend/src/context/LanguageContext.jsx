import { createContext } from 'react'

const LanguageContext = createContext({
  language: 'en',
  isTelugu: false,
  setLanguage: () => {},
  toggleLanguage: () => {},
  t: (key) => key,
})

export default LanguageContext
