import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './en'
import ptBR from './pt-BR'

const saved = (() => { try { return localStorage.getItem('zimbro.lang') } catch { return null } })()
const initial = saved === 'en' || saved === 'pt-BR' ? saved : navigator.language.toLowerCase().startsWith('en') ? 'en' : 'pt-BR'

void i18n.use(initReactI18next).init({
  resources: { 'pt-BR': { translation: ptBR }, en: { translation: en } },
  lng: initial,
  fallbackLng: 'pt-BR',
  interpolation: { escapeValue: false },
})

export default i18n
