export interface Starter { key: string; icon: string; color: string; image: string; frequency: 'DAILY' | 'WEEKDAYS'; shift: 'MORNING' | 'AFTERNOON' | 'NIGHT' | null }
/** Eight habits most fresh starts are built on; names come from i18n (routine.starter.<key>). */
export const STARTERS: Starter[] = [
  { key: 'wake', icon: 'sun', color: '#e0a040', image: 'superacao-3', frequency: 'DAILY', shift: 'MORNING' },
  { key: 'water', icon: 'drop', color: '#4fa3d9', image: 'desenvolvimento-7', frequency: 'DAILY', shift: null },
  { key: 'train', icon: 'barbell', color: '#d9604f', image: 'saude-9', frequency: 'WEEKDAYS', shift: null },
  { key: 'read', icon: 'book', color: '#9b7fd1', image: 'estudo-2', frequency: 'DAILY', shift: 'NIGHT' },
  { key: 'pray', icon: 'praying', color: '#c9a35a', image: 'igreja-1', frequency: 'DAILY', shift: 'MORNING' },
  { key: 'study', icon: 'pencil', color: '#5fb08a', image: 'estudo-4', frequency: 'WEEKDAYS', shift: 'AFTERNOON' },
  { key: 'plan', icon: 'check-circle', color: '#7fc46b', image: 'desenvolvimento-6', frequency: 'DAILY', shift: 'MORNING' },
  { key: 'sleep', icon: 'bed', color: '#6c7bd1', image: 'desenvolvimento-4', frequency: 'DAILY', shift: 'NIGHT' },
]
