import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import i18n from '../i18n'
import { api, refreshSession, setAccessToken, setSessionLostHandler, fetchBlob } from '../lib/api'
import type { Look, Me, Settings } from '../lib/types'
import { paletteKey } from '../features/look/palettes'

type Status = 'loading' | 'anon' | 'authed'

interface AuthValue {
  status: Status
  me: Me | null
  photoUrl: string | null
  login: (email: string, password: string) => Promise<void>
  register: (input: { email: string; password: string; displayName: string; language: string }) => Promise<void>
  logout: () => Promise<void>
  /** Erases the account for good (the password is asked again), then ends the session here. */
  deleteAccount: (password: string) => Promise<void>
  saveSettings: (patch: Partial<Settings>) => Promise<void>
  /** The look was saved through the shop: mirror it into the settings so it applies at once. */
  setLook: (look: Look) => void
  saveName: (name: string) => Promise<void>
  uploadPhoto: (blob: Blob) => Promise<void>
  removePhoto: () => Promise<void>
}

const Ctx = createContext<AuthValue | null>(null)
export const useAuth = () => {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth outside AuthProvider')
  return v
}

/** The browser bar takes the canvas colour: the theme's, or the palette's when one is on. */
function syncThemeColor() {
  const canvas = getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim()
  if (canvas) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', canvas)
}

function applyTheme(theme: Settings['theme'], pure: boolean) {
  const dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  const root = document.documentElement
  root.classList.toggle('dark', dark)
  root.classList.toggle('light', !dark)
  // "Tom puro" rides on top: near-black in dark, pure white in light
  if (pure) root.dataset.theme = dark ? 'black' : 'white'
  else delete root.dataset.theme
  syncThemeColor()
}

function applyAccent(accent: string) {
  document.documentElement.dataset.accent = accent
}

/** Swaps manifest, apple-touch-icon and favicon. Installed home-screen icons are fixed by the OS at install time. */
function applyAppIcon(icon: 'light' | 'dark') {
  const set = (sel: string, attr: string, value: string) => document.querySelector(sel)?.setAttribute(attr, value)
  set('link[rel="manifest"]', 'href', `/manifest-${icon}.webmanifest`)
  set('link[rel="apple-touch-icon"]', 'href', `/brand/icon-${icon}-180.png`)
  set('link[rel="icon"]', 'href', `/brand/icon-${icon}.svg`)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading')
  const [me, setMe] = useState<Me | null>(null)
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const qc = useQueryClient()
  const saveSeq = useRef(0)

  const loadMe = useCallback(async () => {
    const data = await api<Me>('/api/me')
    setMe(data)
    setStatus('authed')
    return data
  }, [])

  const clear = useCallback(() => {
    setAccessToken(null)
    setMe(null)
    setPhotoUrl(null)
    setStatus('anon')
    qc.clear()
  }, [qc])

  useEffect(() => {
    setSessionLostHandler(clear)
    void (async () => {
      const t = await refreshSession()
      if (!t) return setStatus('anon')
      try { await loadMe() } catch { clear() }
    })()
  }, [clear, loadMe])

  // theme + language follow the saved settings (and are remembered locally to avoid a flash on next load)
  const theme = me?.settings.theme
  const themePure = me?.settings.themePure
  const language = me?.settings.language
  const accent = me?.settings.accent
  const mix = me ? (me.settings.accent2 && me.settings.accent3 ? `${me.settings.accent2},${me.settings.accent3}` : '') : undefined
  const appIcon = me?.settings.appIcon
  const palette = me ? paletteKey(me.settings.palette) : undefined
  useEffect(() => {
    if (palette === undefined) return
    if (palette) { document.documentElement.dataset.palette = palette; localStorage.setItem('zimbro.palette', palette) }
    else { delete document.documentElement.dataset.palette; localStorage.removeItem('zimbro.palette') }
    syncThemeColor()
  }, [palette])
  useEffect(() => {
    if (!accent) return
    applyAccent(accent)
    localStorage.setItem('zimbro.accent', accent)
  }, [accent])
  // three accents by area: the second and third ride on <html>, the page picks which one paints its buttons
  useEffect(() => {
    if (mix === undefined) return
    const d = document.documentElement.dataset
    if (mix) { const [a2, a3] = mix.split(','); d.accent2 = a2; d.accent3 = a3; localStorage.setItem('zimbro.accentMix', mix) }
    else { delete d.accent2; delete d.accent3; localStorage.removeItem('zimbro.accentMix') }
  }, [mix])
  useEffect(() => {
    if (!appIcon) return
    applyAppIcon(appIcon)
    localStorage.setItem('zimbro.icon', appIcon)
  }, [appIcon])
  useEffect(() => {
    const t = theme ?? ((localStorage.getItem('zimbro.theme') as Settings['theme'] | null) ?? 'system')
    const pure = themePure ?? localStorage.getItem('zimbro.pure') === '1'
    applyTheme(t, pure)
    if (theme) localStorage.setItem('zimbro.theme', theme)
    if (themePure !== undefined) localStorage.setItem('zimbro.pure', themePure ? '1' : '0')
    if (t !== 'system') return
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const on = () => applyTheme('system', pure)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [theme, themePure])
  useEffect(() => {
    if (!language) return
    void i18n.changeLanguage(language)
    localStorage.setItem('zimbro.lang', language)
    document.documentElement.lang = language
  }, [language])

  // profile photo (needs the bearer token, so it is fetched as a blob)
  const photoVersion = me?.photoVersion ?? null
  useEffect(() => {
    let url: string | null = null
    let cancelled = false
    if (photoVersion === null) { setPhotoUrl(null); return }
    void fetchBlob('/api/me/photo').then((b) => {
      if (cancelled || !b) return
      url = URL.createObjectURL(b)
      setPhotoUrl(url)
    })
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url) }
  }, [photoVersion])

  const value = useMemo<AuthValue>(() => ({
    status, me, photoUrl,
    async login(email, password) {
      const r = await api<{ accessToken: string }>('/api/auth/login', { method: 'POST', json: { email, password } })
      setAccessToken(r.accessToken)
      await loadMe()
    },
    async register(input) {
      const r = await api<{ accessToken: string }>('/api/auth/register', { method: 'POST', json: input })
      setAccessToken(r.accessToken)
      await loadMe()
    },
    async logout() {
      try { await api('/api/auth/logout', { method: 'POST', headers: { 'X-Zimbro-Client': 'web' } }) } finally { clear() }
    },
    async deleteAccount(password) {
      await api('/api/me', { method: 'DELETE', json: { password } })
      clear()
    },
    setLook(look) {
      setMe((m) => (m ? { ...m, settings: { ...m.settings, workArea: look.area, background: look.background, backgroundOn: look.backgroundOn, palette: look.palette } } : m))
    },
    async saveSettings(patch) {
      if (!me) return
      // Optimistic: the screen changes at once; the server confirms (or we roll back) afterwards.
      const before = me.settings
      const next = { ...before, ...patch }
      const seq = ++saveSeq.current
      setMe((m) => (m ? { ...m, settings: { ...m.settings, ...patch } } : m))
      try {
        const saved = await api<Settings>('/api/settings', { method: 'PUT', json: next })
        if (seq === saveSeq.current) setMe((m) => (m ? { ...m, settings: saved } : m))
      } catch (e) {
        if (seq === saveSeq.current) setMe((m) => (m ? { ...m, settings: before } : m))
        throw e
      }
    },
    async saveName(name) {
      await api('/api/me/profile', { method: 'PUT', json: { displayName: name } })
      await loadMe()
    },
    async uploadPhoto(blob) {
      const form = new FormData()
      form.append('file', blob, 'photo.webp')
      await api('/api/me/photo', { method: 'PUT', body: form })
      await loadMe()
    },
    async removePhoto() {
      await api('/api/me/photo', { method: 'DELETE' })
      await loadMe()
    },
  }), [status, me, photoUrl, loadMe, clear])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
