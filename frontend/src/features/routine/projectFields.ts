import type { WorkArea } from '../../lib/types'

/** Mirror of backend ProjectFields: the extra fields a project gets from its work area. Labels: routine.projects.fields.<key>. */
export type FieldKind = 'text' | 'url' | 'date' | 'money'
export interface ProjectField { key: string; kind: FieldKind }

const t = (key: string): ProjectField => ({ key, kind: 'text' })
const u = (key: string): ProjectField => ({ key, kind: 'url' })
const d = (key: string): ProjectField => ({ key, kind: 'date' })
const m = (key: string): ProjectField => ({ key, kind: 'money' })

export const PROJECT_FIELDS: Record<WorkArea, ProjectField[]> = {
  TECH: [t('client'), u('repo'), t('sprint'), d('release')],
  HEALTH: [t('patient'), t('record'), d('nextVisit')],
  LAW: [t('caseNumber'), t('client'), t('court'), d('hardDeadline')],
  EDUCATION: [t('classGroup'), t('subject'), d('examDate')],
  STUDENT: [t('subject'), t('teacher'), d('examDate')],
  ENGINEERING: [t('client'), t('site'), t('art'), d('delivery')],
  FINANCE: [t('client'), t('period'), d('filingDeadline')],
  BUSINESS: [t('client'), m('dealValue'), d('closeDate')],
  ARTS: [t('client'), u('brief'), d('delivery')],
  SCIENCE: [t('funding'), u('data'), d('submission')],
  AGRO: [t('plot'), t('crop'), d('harvest')],
  SECURITY: [t('unit'), t('operation'), d('date')],
  SERVICES: [t('client'), t('address'), d('scheduled')],
  COMMUNICATION: [t('client'), t('channel'), d('publish')],
  SPORTS: [t('competition'), t('category'), d('eventDate')],
  FAITH: [t('community'), d('eventDate')],
  OTHER: [],
}

/** Keeps only the values the area has (what the server accepts), so switching area drops the old ones. */
export function keepFor(area: WorkArea, values: Record<string, string>): Record<string, string> {
  return Object.fromEntries(PROJECT_FIELDS[area].filter((f) => values[f.key]?.trim()).map((f) => [f.key, values[f.key].trim()]))
}

/** Filled values that the new area would drop (to warn before switching). */
export function lostOnSwitch(from: WorkArea, to: WorkArea, values: Record<string, string>): string[] {
  const keep = new Set(PROJECT_FIELDS[to].map((f) => f.key))
  return PROJECT_FIELDS[from].filter((f) => values[f.key]?.trim() && !keep.has(f.key)).map((f) => f.key)
}
