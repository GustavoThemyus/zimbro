import { Airplane, Baby, Briefcase, Bus, Car, Church, FilmStrip, ForkKnife, Gift, GraduationCap, Heartbeat, House, Lightning, PawPrint, PiggyBank, ShoppingCart, Tag, TShirt, WifiHigh, Wine, type Icon } from '@phosphor-icons/react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import type { FinAccount, FinCard, FinCategory, FinGoal, FinMonthRule, FinPeriod, FinRecurrence, FinSummary, FinTx, PayPlan } from '../../lib/types'

/** "1.234,56", "1234.56" and "12,5" all work. Returns null when it is not a number. */
export function parseMoney(s: string): number | null {
  const t = s.trim().replace(/\s/g, '')
  if (!t) return null
  const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t)
  return Number.isFinite(n) ? n : null
}

export const CATEGORY_ICONS: Record<string, Icon> = {
  house: House, 'fork-knife': ForkKnife, car: Car, heartbeat: Heartbeat, 'film-strip': FilmStrip, 'graduation-cap': GraduationCap, tag: Tag, briefcase: Briefcase,
  cart: ShoppingCart, bus: Bus, bills: Lightning, internet: WifiHigh, clothes: TShirt, gift: Gift, travel: Airplane, drinks: Wine,
  pets: PawPrint, kids: Baby, savings: PiggyBank, church: Church,
}
/** Palette for category icons and chart slices: readable on dark and light. */
export const CATEGORY_COLORS = ['#e8a33d', '#ee6018', '#e05252', '#e0607e', '#c76bc4', '#9b7fd1', '#6f6fe0', '#6c8ebf', '#4a9be0', '#5bb5d6', '#4fb3a9', '#3fa37a', '#7fc46b', '#a8b83f', '#d9d36a', '#d4a373', '#c98a7c', '#8a8380']
export const iconFor = (name: string): Icon => CATEGORY_ICONS[name] ?? Tag

export const useSummary = () => useQuery({ queryKey: ['fin', 'summary'], queryFn: () => api<FinSummary>('/api/finance/summary') })
/** The user's accounts; a prepaid card's own balance account is left out (it shows inside the card). */
export const useAccounts = () => useQuery({ queryKey: ['fin', 'accounts'], queryFn: () => api<FinAccount[]>('/api/finance/accounts'), select: (l) => l.filter((a) => a.kind !== 'PREPAID') })
export const useCards = () => useQuery({ queryKey: ['fin', 'cards'], queryFn: () => api<FinCard[]>('/api/finance/cards') })
export const usePeriod = (month: string) => useQuery({ queryKey: ['fin', 'month', month], queryFn: () => api<FinPeriod>(`/api/finance/month?month=${month}`), staleTime: 60_000 })
export const useMonthRule = () => useQuery({ queryKey: ['fin', 'month-rule'], queryFn: () => api<FinMonthRule>('/api/finance/month-rule') })

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** "Março de 2026" for a calendar month; "Março · 5 mar – 4 abr" when the month starts on another day. */
export function periodLabel(p: FinPeriod | undefined, month: string, lng: string): { title: string; range: string | null } {
  const title = cap(new Intl.DateTimeFormat(lng, { month: 'long', year: 'numeric' }).format(new Date(`${month}-01T12:00:00`)))
  if (!p) return { title, range: null }
  const start = new Date(`${p.start}T12:00:00`), end = new Date(`${p.end}T12:00:00`)
  const calendar = start.getDate() === 1 && new Date(end.getFullYear(), end.getMonth() + 1, 0).getDate() === end.getDate() && start.getMonth() === end.getMonth()
  if (calendar) return { title, range: null }
  return { title, range: shortRange(p.start, p.end, lng) }
}
/** "5 mar – 4 abr" */
export function shortRange(a: string, b: string, lng: string) {
  const f = new Intl.DateTimeFormat(lng, { day: 'numeric', month: 'short' })
  return `${f.format(new Date(`${a}T12:00:00`)).replace('.', '')} – ${f.format(new Date(`${b}T12:00:00`)).replace('.', '')}`
}
export const shortDay = (d: string, lng: string) => new Intl.DateTimeFormat(lng, { day: 'numeric', month: 'short' }).format(new Date(`${d}T12:00:00`)).replace('.', '')
export const useCategories = () => useQuery({ queryKey: ['fin', 'categories'], queryFn: () => api<FinCategory[]>('/api/finance/categories') })
export const useGoals = () => useQuery({ queryKey: ['fin', 'goals'], queryFn: () => api<FinGoal[]>('/api/finance/goals') })
export const usePayPlans = () => useQuery({ queryKey: ['fin', 'pay'], queryFn: () => api<PayPlan[]>('/api/finance/pay-plans') })
export const useRecurrences = () => useQuery({ queryKey: ['fin', 'rec'], queryFn: () => api<FinRecurrence[]>('/api/finance/recurrences') })
export const useTransactions = (month: string, accountId: string) =>
  useQuery({ queryKey: ['fin', 'tx', month, accountId], queryFn: () => api<FinTx[]>(`/api/finance/transactions?month=${month}${accountId ? `&accountId=${accountId}` : ''}`) })

/** Everything finance changes (balances, budgets, streak) plus levels and tokens. */
export function useRefresh() {
  const qc = useQueryClient()
  return () => Promise.all([qc.invalidateQueries({ queryKey: ['fin'] }), qc.invalidateQueries({ queryKey: ['gamification'] })])
}

export const todayIso = () => new Date().toLocaleDateString('sv-SE')
export const shiftMonth = (ym: string, delta: number) => {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
