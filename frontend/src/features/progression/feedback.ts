import { useSyncExternalStore } from 'react'

/** Every pop-up that celebrates something, each with its own sound and vibration switch. */
export const FEEDBACK_EVENTS = ['level', 'rank', 'achievement', 'purchase', 'reward', 'goal', 'water', 'day', 'project'] as const
export type FeedbackEvent = typeof FEEDBACK_EVENTS[number]
export interface FeedbackPick { sound: boolean; vibration: boolean }
export type FeedbackPrefs = Record<FeedbackEvent, FeedbackPick>

const KEY = 'zimbro.feedback.v2'
const OLD_KEY = 'zimbro.feedback'
const listeners = new Set<() => void>()
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb) } }

function defaults(): FeedbackPrefs {
  // on everywhere, unless the old single switch was turned off on this device
  const on = localStorage.getItem(OLD_KEY) !== '0'
  return Object.fromEntries(FEEDBACK_EVENTS.map((e) => [e, { sound: on, vibration: on }])) as FeedbackPrefs
}

let cacheRaw: string | null | undefined
let cache: FeedbackPrefs | null = null
/** Stable object between reads (useSyncExternalStore needs it), rebuilt only when storage changes. */
function read(): FeedbackPrefs {
  const raw = localStorage.getItem(KEY)
  if (cache && raw === cacheRaw) return cache
  const base = defaults()
  try {
    const saved = raw ? (JSON.parse(raw) as Partial<FeedbackPrefs>) : {}
    for (const e of FEEDBACK_EVENTS) if (saved[e]) base[e] = { sound: !!saved[e]!.sound, vibration: !!saved[e]!.vibration }
  } catch { /* bad value: defaults */ }
  cacheRaw = raw
  cache = base
  return base
}

/** Per pop-up sound and vibration, remembered on this device. */
export function useFeedbackPrefs(): [FeedbackPrefs, (next: FeedbackPrefs) => void] {
  const prefs = useSyncExternalStore(subscribe, read, defaults)
  const set = (next: FeedbackPrefs) => { localStorage.setItem(KEY, JSON.stringify(next)); listeners.forEach((l) => l()) }
  return [prefs, set]
}

let ctx: AudioContext | null = null

/** Short synthesized jingle (no audio file). Browsers only allow sound after a tap, so a failure is silent. */
function tones(notes: number[], step: number) {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    const start = ctx.currentTime + 0.02
    notes.forEach((hz, i) => {
      const osc = ctx!.createOscillator()
      const gain = ctx!.createGain()
      osc.type = 'triangle'
      osc.frequency.value = hz
      const t0 = start + i * step
      gain.gain.setValueAtTime(0.0001, t0)
      gain.gain.exponentialRampToValueAtTime(0.18, t0 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + step * 1.8)
      osc.connect(gain).connect(ctx!.destination)
      osc.start(t0)
      osc.stop(t0 + step * 2)
    })
  } catch { /* no audio available */ }
}

/**
 * Vibration: the Vibration API where it exists (Android). Safari on iPhone has none, but toggling a native
 * switch input gives one light tap of haptic (iOS 18+), so each pulse in the pattern becomes one tap there.
 */
function haptic(pattern: number[]) {
  if (typeof navigator.vibrate === 'function') { navigator.vibrate(pattern); return }
  const pulses = pattern.filter((_, i) => i % 2 === 0).length
  for (let k = 0; k < pulses; k++) window.setTimeout(iosTap, k * 90)
}
let tapper: HTMLLabelElement | null = null
function iosTap() {
  try {
    if (!tapper) {
      tapper = document.createElement('label')
      tapper.setAttribute('aria-hidden', 'true')
      tapper.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;left:-10px;top:0'
      const input = document.createElement('input')
      input.type = 'checkbox'
      input.setAttribute('switch', '')
      input.tabIndex = -1
      tapper.appendChild(input)
      document.body.appendChild(tapper)
    }
    tapper.click()
  } catch { /* no haptics available */ }
}

/** Each pop-up keeps its own little tune and pulse, so they can be told apart. */
const SOUNDS: Record<FeedbackEvent, [number[], number]> = {
  level: [[523.25, 783.99], 0.1],
  rank: [[392, 523.25, 659.25, 783.99, 1046.5], 0.12],
  achievement: [[659.25, 880, 1174.66], 0.11],
  purchase: [[783.99, 1046.5], 0.09],
  reward: [[880], 0.08],
  goal: [[523.25, 659.25, 783.99, 1046.5], 0.11],
  water: [[587.33, 880], 0.1],
  day: [[523.25, 659.25, 783.99, 987.77, 1046.5], 0.1],
  project: [[440, 554.37, 659.25, 880], 0.11],
}
const PULSES: Record<FeedbackEvent, number[]> = {
  level: [30, 40, 30],
  rank: [40, 50, 40, 50, 120],
  achievement: [30, 40, 30, 40, 80],
  purchase: [25, 40, 25],
  reward: [20],
  goal: [40, 50, 40, 50, 100],
  water: [20, 40, 20, 40, 60],
  day: [30, 40, 30, 40, 30, 40, 90],
  project: [35, 45, 35, 45, 110],
}

/** Plays what this pop-up is set to: its sound, its vibration, both or neither. */
export function feedback(event: FeedbackEvent, force?: Partial<FeedbackPick>) {
  const p = { ...read()[event], ...force }
  if (p.sound) tones(...SOUNDS[event])
  if (p.vibration) haptic(PULSES[event])
}
