import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import ptBR from './pt-BR'

const saved = (() => { try { return localStorage.getItem('zimbro.lang') } catch { return null } })()
const initial = saved === 'en' || saved === 'pt-BR' ? saved : navigator.language.toLowerCase().startsWith('en') ? 'en' : 'pt-BR'

void i18n.use(initReactI18next).init({
  resources: { 'pt-BR': { translation: ptBR } },
  lng: 'pt-BR',
  fallbackLng: 'pt-BR',
  interpolation: { escapeValue: false },
})

/** English ships in its own file, loaded only by who uses it (Portuguese is in the main bundle). */
export async function setLanguage(lng: string) {
  if (lng === 'en' && !i18n.hasResourceBundle('en', 'translation')) {
    const en = (await import('./en')).default
    i18n.addResourceBundle('en', 'translation', en)
  }
  await i18n.changeLanguage(lng)
}

/** Resolves once the starting language is ready: at once in Portuguese, after the English file otherwise. */
export const languageReady = initial === 'en' ? setLanguage('en') : Promise.resolve()

export default i18n
