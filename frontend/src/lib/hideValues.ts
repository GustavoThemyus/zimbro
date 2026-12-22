import { useSyncExternalStore } from 'react'

const KEY = 'zimbro.hideValues'
const listeners = new Set<() => void>()
const read = () => localStorage.getItem(KEY) === '1'
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb) } }

/** "Hide values" (eye) state, remembered on this device. Money/token numbers show •••• while on. */
export function useHideValues(): [boolean, () => void] {
  const hidden = useSyncExternalStore(subscribe, read, () => false)
  const toggle = () => { localStorage.setItem(KEY, read() ? '0' : '1'); listeners.forEach((l) => l()) }
  return [hidden, toggle]
}

export const mask = (hidden: boolean, value: React.ReactNode) => (hidden ? '••••' : value)
