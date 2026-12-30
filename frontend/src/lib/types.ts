/** With themePure on, dark turns near-black and light pure white (also when following the system). */
export type Theme = 'light' | 'dark' | 'system'
export type Language = 'pt-BR' | 'en'
export type BaseAccent = 'orange' | 'green' | 'amber' | 'clay'
/** The four free accents plus the five sold in the shop. */
export type Accent = BaseAccent | 'hoplite' | 'purple' | 'olive' | 'marble' | 'bronze' | 'pompeii' | 'patina'
export type AppIcon = 'light' | 'dark'
export const ACCENTS: { value: BaseAccent; dark: string; light: string }[] = [
  { value: 'orange', dark: '#ee6018', light: '#c94f0e' },
  { value: 'green', dark: '#a0ca92', light: '#437a36' },
  { value: 'amber', dark: '#d4a24c', light: '#9a6b12' },
  { value: 'clay', dark: '#c98a7c', light: '#9c5b4c' },
]
/** Sold in the shop (item ACCENT_<VALUE>). Light values keep ≥4.5:1 with white text on the solid button. */
export const EXTRA_ACCENTS: { value: Accent; dark: string; light: string }[] = [
  { value: 'hoplite', dark: '#6f9be0', light: '#2f5fa8' },
  { value: 'purple', dark: '#b08ae0', light: '#6d3fa8' },
  { value: 'olive', dark: '#b4b86a', light: '#5f6324' },
  { value: 'marble', dark: '#d8d2ca', light: '#5c5650' },
  { value: 'bronze', dark: '#c99a5b', light: '#8a5a1c' },
  { value: 'pompeii', dark: '#e0605a', light: '#b3322c' },
  { value: 'patina', dark: '#5fb8a8', light: '#25786a' },
]

export interface Settings {
  theme: Theme
  language: Language
  timezone: string
  dayStartTime: string
  closingTime: string
  primaryCurrency: string
  visibleCurrencies: string[]
  accent: Accent
  /** The AI that drafts meals from a sentence (off by default, like the others). */
  aiFood: boolean
  appIcon: AppIcon
  aiFinance: boolean
  aiRoutine: boolean
  aiTraining: boolean
  aiClosing: boolean
  onboarded: boolean
  /** The look, changed through the shop (PUT /api/shop/look); read here to apply on load. */
  workArea: WorkArea | null
  background: string | null
  backgroundOn: boolean
  palette: string | null
  themePure: boolean
}

export const WORK_AREAS = ['TECH', 'HEALTH', 'LAW', 'EDUCATION', 'ENGINEERING', 'FINANCE', 'BUSINESS', 'ARTS', 'SCIENCE', 'AGRO',
  'SECURITY', 'SERVICES', 'COMMUNICATION', 'SPORTS', 'FAITH', 'STUDENT', 'OTHER'] as const
export type WorkArea = typeof WORK_AREAS[number]
export interface Look { area: WorkArea | null; background: string | null; backgroundOn: boolean; palette: string | null }

export interface Me {
  id: string
  email: string
  displayName: string
  photoVersion: number | null
  settings: Settings
}

export interface Level { level: number; xpIntoLevel: number; xpForNext: number; totalXp: number }
export interface Rules { graceDays: number; penaltyBase: number; penaltyDailyCap: number; tokenFloor: number }
export interface GamificationEvent { module: string; kind: string; tokens: number; xp: number; reason: string; date: string }
export interface Gamification {
  tokens: number
  global: Level
  rankIndex: number
  levelCelebrated: number
  finance: Level
  routine: Level
  training: Level
  bjj: Level
  rules: Rules
  recent: GamificationEvent[]
  newAchievements?: Unlocked[]
}

export type AchModule = 'ROUTINE' | 'FINANCE' | 'TRAINING' | 'BJJ' | 'SYSTEM'
export interface Unlocked { code: string; tier: 1 | 2 | 3; medal?: 1 | 2 | 3 }
/** thresholds has one entry per tier (1 to 3); the last tier is always gold. */
export interface AchievementItem { code: string; module: AchModule; tier: 0 | 1 | 2 | 3; value: number; thresholds: number[]; unlockedAt: (string | null)[] }
export type ShopKind = 'TITLE' | 'FRAME' | 'ACCENT' | 'EFFECT' | 'BACKGROUND' | 'PALETTE'
export type Rarity = 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY'
export interface ShopItem { code: string; kind: ShopKind; rarity: Rarity; price: number; owned: boolean; free: boolean; unlocked: boolean; minRank: number | null; achievement: string | null; achievementTier: number }
export interface ShopState { tokens: number; rankIndex: number; title: string | null; frame: string | null; effects: boolean; effectsOff: string[]; look: Look; items: ShopItem[] }
export interface PersonalReward { id: string; name: string; icon: string; price: number; archived: boolean }
export interface Redemption { id: string; name: string; price: number; redeemedOn: string }
export interface RewardsState { tokens: number; rewards: PersonalReward[]; history: Redemption[] }

export interface Day { today: string; weekStart: string; zone: string; closingDue: boolean; closingTime: string }
export interface FxRate { code: string; kind: 'fiat' | 'crypto'; usdPerUnit: number; fetchedAt: string }
export interface Rates { stale: boolean; rates: FxRate[] }

export const CURRENCIES: { code: string; kind: 'fiat' | 'crypto' }[] = [
  { code: 'BRL', kind: 'fiat' },
  { code: 'USD', kind: 'fiat' },
  { code: 'EUR', kind: 'fiat' },
  { code: 'BTC', kind: 'crypto' },
  { code: 'ETH', kind: 'crypto' },
  { code: 'USDT', kind: 'crypto' },
  { code: 'SOL', kind: 'crypto' },
  { code: 'LTC', kind: 'crypto' },
]

export type Topic = 'ROUTINE' | 'FINANCE' | 'TRAINING' | 'BJJ'
export const TOPICS: Topic[] = ['ROUTINE', 'FINANCE', 'TRAINING', 'BJJ']
export type QType = 'YESNO' | 'SCALE' | 'NUMBER' | 'TEXT' | 'CHOICE'
export type PositiveRule = 'NONE' | 'YES' | 'NO' | 'GTE' | 'IN'

/** Editor view: includes the user's own scoring rule. */
export interface QuestionDef {
  id: string
  topic: Topic
  prompt: string
  type: QType
  choices: string[]
  positiveRule: PositiveRule
  threshold: number | null
  positiveValues: string[]
  position: number
  active: boolean
}
export type QuestionInput = Omit<QuestionDef, 'id' | 'position'>

/** Closing flow view: no scoring rule, so answers are given impartially. */
export interface QuestionView { id: string; prompt: string; type: QType; choices: string[] }
export interface TopicPending { topic: Topic; questions: QuestionView[] }
export interface DayPending { day: string; isToday: boolean; overdueDays: number; topics: TopicPending[] }
export interface ClosingResult { tokens: number; xp: number; rewarded: boolean }
export interface ClosingMonthAnswer { day: string; value: string; positive: boolean }
export interface ClosingMonthQuestion { id: string; topic: 'ROUTINE' | 'FINANCE' | 'TRAINING' | 'BJJ'; prompt: string; type: 'YESNO' | 'SCALE' | 'NUMBER' | 'TEXT' | 'CHOICE'; answers: ClosingMonthAnswer[] }
export interface ClosingMonth { month: string; today: string; questions: ClosingMonthQuestion[] }

/* ---------- finance ---------- */
/** PREPAID: the hidden balance of a prepaid card (shown inside the card, not as an account). */
export type AccountKind = 'CHECKING' | 'SALARY' | 'WALLET' | 'SAVINGS' | 'INVESTMENT' | 'CRYPTO' | 'PREPAID'
export type EntryKind = 'EXPENSE' | 'INCOME'
export interface FinAccount { id: string; name: string; kind: AccountKind; currency: string; initialBalance: number; balance: number; archived: boolean; institution: string | null }
export interface FinCategory { id: string; name: string; kind: EntryKind; icon: string; color: string; monthlyLimit: number | null; limitCurrency: string | null }
/** TRANSFER: a prepaid top-up (toAccountId set) or an invoice payment; it moves money but isn't income or spending. */
export interface FinTx {
  id: string; accountId: string; categoryId: string | null; kind: EntryKind | 'TRANSFER'; amount: number; currency: string; date: string; note: string
  cardId?: string | null; toAccountId?: string | null; onCredit?: boolean; invoiceId?: string | null
  installmentGroup?: string | null; installmentNo?: number | null; installmentCount?: number | null; purchasedOn?: string | null; monthOverride?: string | null
  /** ride: the ride app of a transport expense. recurrenceId: made by (or started) a recurring entry. */
  ride?: 'UBER' | 'NINETY9' | 'INDRIVE' | null; recurrenceId?: string | null
}
export type CardKind = 'CREDIT' | 'DEBIT' | 'PREPAID'
/** closed: the period is over; closesOn is the day after it ends. */
export interface FinInvoice { id: string; cardId: string; start: string; end: string; closesOn: string; dueOn: string; paidOn: string | null; total: number; closed: boolean }
export interface FinCard {
  id: string; accountId: string; walletAccountId: string | null; name: string; kind: CardKind; closingDay: number | null; dueDay: number | null; limit: number | null
  color: string; autoPay: boolean; archived: boolean; currency: string; current: FinInvoice | null; used: number | null; balance: number | null
  /** institution: the card's own bank when it differs from the account's. */
  institution: string | null; network: CardNetwork | null; last4: string | null
}
export type CardNetwork = 'VISA' | 'MASTERCARD' | 'ELO' | 'AMEX' | 'HIPERCARD' | 'OTHER'
export interface FinInvoiceDetail { invoice: FinInvoice; previousId: string | null; nextId: string | null; entries: FinTx[] }
/** A financial month: named after the month it starts in. */
export interface FinPeriod { label: string; start: string; end: string }
export type MonthMode = 'CALENDAR' | 'CLOSING' | 'DUE' | 'CUSTOM'
export interface FinMonthRule { mode: MonthMode; day: number; cardId: string | null; next: { from: string; mode: MonthMode; day: number; cardId: string | null } | null; preview: FinPeriod[] }
export interface FinGoal { id: string; name: string; currency: string; target: number; saved: number; deadline: string | null; completedOn: string | null; image: string | null; imageFocus: number; imageVersion: number; createdOn: string; habits: LinkedHabit[]; bonusTokens: number; bonusXp: number }
/** Personal and professional goals (/api/goals). */
export type GoalArea = 'PERSONAL' | 'PROFESSIONAL' | 'FINANCIAL' | 'HEALTH' | 'STUDY' | 'RELATIONSHIP' | 'OTHER'
export type GoalMode = 'STEPS' | 'NUMBER'
/** How a goal is tracked; any mix, at least one. */
export interface GoalParts { steps: boolean; number: boolean; money: boolean }
/** The money part: a Finance savings goal (contributions go through Finance). */
export interface GoalMoney { goalId: string; currency: string; target: number; saved: number; completedOn: string | null }
export interface LifeGoalStep { id: string; title: string; position: number; doneOn: string | null }
export interface LinkedHabit { id: string; name: string; icon: string; color: string; streak: number; monthPct: number | null }
export interface LifeGoal {
  id: string; area: GoalArea; areas: GoalArea[]; name: string; why: string | null; mode: GoalMode | null; parts: GoalParts; money: GoalMoney | null; target: number | null; current: number; unit: string | null
  deadline: string | null; completedOn: string | null; image: string | null; imageFocus: number; imageVersion: number; position: number
  steps: LifeGoalStep[]; habits: LinkedHabit[]; createdOn: string; bonusTokens: number; bonusXp: number
}
/** reached / reopened: the change made the goal reach its end, or undid that. */
export interface GoalChange { goal: LifeGoal; reward: FinReward; reached: boolean; reopened: boolean }
export type RecurrenceFrequency = 'WEEKLY' | 'MONTHLY' | 'YEARLY'
/** cardId: charged on a card. subscription: listed on the Subscriptions tab. currency: of the account it's paid from. */
export interface FinRecurrence { id: string; accountId: string; categoryId: string | null; kind: EntryKind; amount: number; note: string; frequency: RecurrenceFrequency; nextOn: string; active: boolean; cardId: string | null; subscription: boolean; currency: string; /** a known service's key (its logo), or null */ service?: string | null; /** >0 when the user uploaded their own logo */ logoVersion?: number }
export interface FinBudgetLine { categoryId: string; name: string; icon: string; limit: number; currency: string; spent: number }
export interface FinSummary {
  today: string; month: string; primaryCurrency: string; totalBalance: number; monthIncome: number; monthExpense: number; streak: number
  ratesMissing: boolean; accounts: FinAccount[]; budgets: FinBudgetLine[]; goals: FinGoal[]; spending: FinSlice[]; period?: FinPeriod
  /** income by category, like `spending` */
  earning: FinSlice[]
  /** the month's ceiling for all spending, when set */
  budget?: FinBudgetTotal | null
}
export interface FinBudgetTotal { limit: number; currency: string; spent: number }
export interface FinSlice { categoryId: string | null; name: string; icon: string; color: string; amount: number }
export interface FinReward { tokens: number; xp: number }
export interface FinImportRow { date: string; description: string; amount: number; kind: EntryKind; hash: string; duplicate: boolean }

// ---- routine ----
export type HabitFrequency = 'DAILY' | 'WEEKDAYS' | 'TIMES_PER_WEEK'
/** Optional part of the day; null = any time. */
export type Shift = 'MORNING' | 'AFTERNOON' | 'NIGHT'
export interface Habit { id: string; name: string; icon: string; color: string; frequency: HabitFrequency; weekdays: string; timesPerWeek: number; archived: boolean; shift: Shift | null; image: string | null; challenge: boolean; prayerRule: 'ANY' | 'ALL'; prayerIds: string[]; /** ml of water logged when marked done, or null */ waterMl?: number | null; kind?: HabitKind }
export type HabitKind = 'HEALTH' | 'MIND' | 'STUDY' | 'WORK' | 'FAITH' | 'HOME' | 'SOCIAL' | 'FINANCE' | 'OTHER'
export interface HabitToday { habit: Habit; scheduledToday: boolean; status: 'DONE' | 'SKIP' | null; streak: number; weekCount: number; weekTarget: number; doneTotal: number }
export interface DayCell { day: string; scheduled: number; done: number; skipped: number; excused: boolean; today: boolean; doneAny: number }
export type TaskPriority = 'LOW' | 'NORMAL' | 'HIGH'
export interface RoutineTask { id: string; title: string; notes: string; priority: TaskPriority; dueOn: string | null; doneOn: string | null; overdue: boolean; startedOn: string | null; projectId: string | null }
/** A project groups tasks; its work area brings its own fields (features/routine/projectFields.ts). completed: 2+ tasks and none open. */
export interface RoutineProject {
  id: string; name: string; area: WorkArea; color: string; deadline: string | null; fields: Record<string, string>; notes: string
  archivedOn: string | null; total: number; done: number; doing: number; completed: boolean
}
export interface TaskResult { task: RoutineTask; reward: FinReward; projectDone: boolean }
export interface Wildcards { limit: number; used: number }
export interface RoutineOverview { today: string; weekStart: string; habits: HabitToday[]; week: DayCell[]; lastWeek: DayCell[]; tasks: RoutineTask[]; wildcards: Wildcards; excusedToday: boolean; shift: Shift; /** days in a row with every scheduled habit covered */ dayStreak?: number }
export interface RoutineCheck { reward: FinReward; streak: number }
/** Month grid: one cell per habit per day. */
export type MonthCell = 'DONE' | 'SKIP' | 'EXCUSED' | 'MISSED' | 'OPEN' | 'OFF'
export interface MonthHabit { id: string; name: string; icon: string; color: string; shift: Shift | null; frequency: HabitFrequency; cells: MonthCell[]; done: number; met: number; due: number; pct: number | null; prevPct: number | null; streak: number }
export interface MonthDay { day: string; due: number; met: number; pct: number | null; excused: boolean; editable: boolean }
export interface RoutineMonth { month: string; today: string; habits: MonthHabit[]; days: MonthDay[] }

// ---- training ----
export type SessionKind = 'STRENGTH' | 'BJJ' | 'OTHER'
export type BjjType = 'TECHNIQUE' | 'SPARRING' | 'COMPETITION' | 'OPEN_MAT'
export type Belt = 'WHITE' | 'BLUE' | 'PURPLE' | 'BROWN' | 'BLACK'
export interface TrExercise { id: string; name: string; primary: string[]; secondary: string[]; musclesSource: 'AUTO' | 'MANUAL' | 'AI' }
export type TechPosition = 'GUARD' | 'PASSING' | 'SWEEP' | 'SUBMISSION' | 'DEFENSE' | 'TAKEDOWN' | 'MOUNT' | 'BACK' | 'OTHER'
export interface Technique { id: string; name: string; position: TechPosition; mastery: number; affinity: number; notes: string; lastDrilledOn: string | null; drilledCount: number }
export interface TrRoutine { id: string; name: string; exercises: TrExercise[] }
export interface TrSetView { exercise: string; setNo: number; reps: number; weight: number }
export interface TrSession { id: string; day: string; kind: SessionKind; routineId: string | null; name: string; durationMin: number | null; bjjType: BjjType | null; notes: string; source: 'MANUAL' | 'CLOSING'; sets: TrSetView[] }
export interface TrSettings { weeklyGoal: number; belt: Belt; stripes: number }
export interface TrDayCell { day: string; sessions: number; today: boolean }
export interface TrOverview { today: string; weekStart: string; settings: TrSettings; week: TrDayCell[]; weekDays: number; weekStreak: number; recent: TrSession[]; summary: { minutes: number; sets: number; bjj: number } }
export interface TrHistory { exercise: TrExercise; points: { day: string; best: number; weight: number }[]; lastSets: TrSetView[] }
export interface TrResult { session: TrSession; reward: FinReward; records: string[] }

// ---- ai ----
export type AiModule = 'FINANCE' | 'ROUTINE' | 'TRAINING'
export interface AiExpenseDraft { amount: number; kind: EntryKind; categoryId: string | null; accountId: string | null; date: string; note: string }
export interface AiSuggestion { routines: { name: string; exercises: string[] }[]; habits: { name: string; frequency: HabitFrequency; timesPerWeek: number }[] }

export type PrayerKind = 'PRAYER' | 'NOVENA' | 'LITANY'
export interface NovenaRun { startedOn: string; prayed: number; days: number; dayNow: number; missed: boolean; finishedOn: string | null }
export interface Prayer {
  id: string; kind: PrayerKind; name: string; purpose: string; description: string; body: string; beads: number; days: number; packKey: string | null
  prayedToday: boolean; habits: { id: string; name: string }[]; novena: NovenaRun | null
}
export interface PrayerCollection { today: string; prayers: Prayer[] }
export interface PrayResult { prayer: Prayer; habitsDone: string[]; reward: FinReward }

export type BookUnit = 'CHAPTER' | 'PAGE'
export interface Book {
  id: string; title: string; author: string; unit: BookUnit; total: number; page: number; libraryKey: string | null; finishedOn: string | null
  read: number[]; readToday: number; done: number; pct: number
}
export interface Shelf { today: string; books: Book[] }
export interface BookChange { book: Book; reward: FinReward; finished: boolean }

/* ---------- food and calories ---------- */
export type Meal = 'BREAKFAST' | 'LUNCH' | 'SNACK' | 'DINNER'
export const MEALS: Meal[] = ['BREAKFAST', 'LUNCH', 'SNACK', 'DINNER']
export type Activity = 'SEDENTARY' | 'LIGHT' | 'MODERATE' | 'ACTIVE' | 'VERY_ACTIVE'
export const ACTIVITIES: Activity[] = ['SEDENTARY', 'LIGHT', 'MODERATE', 'ACTIVE', 'VERY_ACTIVE']
export type BodyGoal = 'LOSE' | 'KEEP' | 'GAIN'
export interface BodyProfile { sex: 'M' | 'F'; birthDate: string; heightCm: number; weightKg: number; activity: Activity; goal: BodyGoal; age: number }
export interface NutriTarget { bmr: number; tdee: number; kcal: number; proteinG: number; carbsG: number; fatG: number }
export interface FoodItem { name: string; qty: string; kcal: number; protein: number; carbs: number; fat: number }
export interface FoodEntry extends FoodItem { id: string; meal: Meal }
export interface NutritionDay { day: string; today: string; profile: BodyProfile | null; target: NutriTarget | null; totals: { kcal: number; protein: number; carbs: number; fat: number }; entries: FoodEntry[] }
export interface FoodDraft { meal: Meal; items: FoodItem[] }

export type PayCadence = 'MONTHLY' | 'SEMIMONTHLY' | 'WEEKLY' | 'BIWEEKLY'
/** A pay day: received (txId: the income entry that recorded it) or expected; late once it has passed. */
export interface PayDay { dueOn: string; received: boolean; receivedOn: string | null; txId: string | null; late: boolean }
export interface PayPlan { id: string; name: string; amount: number | null; accountId: string | null; currency: string | null; cadence: PayCadence; days: number[]; startOn: string; active: boolean; payDays: PayDay[] }
