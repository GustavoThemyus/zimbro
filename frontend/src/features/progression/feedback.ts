import { useSyncExternalStore } from 'react'

const KEY = 'zimbro.feedback'
const listeners = new Set<() => void>()
const read = () => localStorage.getItem(KEY) === '1'
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb) } }

/** Sound and vibration on level ups. Off by default, remembered on this device. */
export function useFeedbackPref(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribe, read, () => false)
  const set = (v: boolean) => { localStorage.setItem(KEY, v ? '1' : '0'); listeners.forEach((l) => l()) }
  return [on, set]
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

export function levelFeedback(kind: 'toast' | 'rank') {
  if (localStorage.getItem(KEY) !== '1') return
  if (kind === 'rank') {
    tones([392, 523.25, 659.25, 783.99, 1046.5], 0.12)
    navigator.vibrate?.([40, 50, 40, 50, 120])
  } else {
    tones([523.25, 783.99], 0.1)
    navigator.vibrate?.([30, 40, 30])
  }
}
