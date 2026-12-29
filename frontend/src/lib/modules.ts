/**
 * The parts of Zimbro, each with its own name. One place to read them from, so a part can later become its own app.
 * `brand` is the part's name (never with "Zimbro"); the plain name in the language stays in the menus, so nothing gets harder to find.
 */
export const MODULES = {
  finance: { brand: 'Finance', route: '/financeiro', plain: 'nav.finance' },
  central: { brand: 'Central', route: '/rotina', plain: 'nav.routine' },
  forge: { brand: 'Forge', route: '/treino', plain: 'nav.training' },
  fuel: { brand: 'Fuel', route: '/alimentacao', plain: 'nav.food' },
  quest: { brand: 'Quest', route: '/metas', plain: 'nav.goals' },
  vault: { brand: 'Vault', route: '/conquistas', plain: 'progress.title' },
  close: { brand: 'Close', route: '/fechamento', plain: 'nav.closing' },
} as const

export type ModuleId = keyof typeof MODULES
