import { createContext, useContext, useEffect, useState } from 'react'
import { TRANSLATIONS } from './translations'

const LANG_STORAGE_KEY = 'ai_scam_shield_lang_v1'

const LanguageContext = createContext({
  lang: 'en',
  setLang: () => {},
  t: TRANSLATIONS.en,
})

function loadInitialLanguage() {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY)
    return saved === 'hi' ? 'hi' : 'en'
  } catch {
    return 'en'
  }
}

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(loadInitialLanguage)

  useEffect(() => {
    document.documentElement.lang = lang
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang)
    } catch {
      // Ignore storage errors cleanly
    }
  }, [lang])

  const value = {
    lang,
    setLang,
    t: TRANSLATIONS[lang] || TRANSLATIONS.en,
  }

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  return useContext(LanguageContext)
}
