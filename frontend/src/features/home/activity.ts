import type { TFunction } from 'i18next'

/**
 * The server stores what earned (or cost) tokens as a short code: "routine.habit", "finance.streak.7", "closing:FINANCE",
 * "achievement:FIRST_STEP:BRONZE". This turns each one into a sentence; an unknown code falls back to its module, never to the raw code.
 */
export function reasonLabel(reason: string, t: TFunction): string {
  // an undone reward (habit unchecked, task reopened) reads as the original with an "undone" mark
  if (reason.startsWith('revoke:')) return t('activity.undone', { what: reasonLabel(reason.slice('revoke:'.length), t) })
  const [kind, code, tier] = reason.split(':')
  if (kind === 'achievement' && code) return `${(t(`progress.ach.${code}`, { returnObjects: true }) as string[])[0]} · ${t(`progress.tiers.${tier}`) as string}`
  if (kind === 'shop' && code) return `${t('progress.tabs.shop') as string}: ${t(`progress.items.${code}`) as string}`
  if (kind === 'reward' && code) return `${t('progress.rewards.redeem') as string}: ${reason.slice('reward:'.length)}`
  if (kind === 'closing' && code) return t('activity.closing', { topic: t(`closing.topics.${code}`, { defaultValue: code }) })
  if (kind === 'closing-pending' && code) return t('activity.closingPending', { topic: t(`closing.topics.${code}`, { defaultValue: code }) })

  if (reason === 'water.goal') return t('activity.water')
  if (reason === 'goals.overshoot' || reason === 'finance.goal.overshoot') return t('activity.overshoot')
  const [module, what, extra] = reason.split('.')
  if (!['finance', 'routine', 'training', 'goals'].includes(module)) return t('activity.other')
  const n = Number(extra)
  if (what === 'streak' && Number.isFinite(n)) return t(`activity.${module}.streak`, { count: n })
  if (what === 'daystreak' && Number.isFinite(n)) return t('activity.routine.dayStreak', { count: n })
  if (what === 'budget') return t('activity.finance.budget')
  if (what === 'goal') return t(extra === 'completed' ? 'activity.finance.goalCompleted' : 'activity.finance.goalContribution')
  return t(`activity.${module}.${what}`, { defaultValue: t(`activity.${module}.other`) })
}
