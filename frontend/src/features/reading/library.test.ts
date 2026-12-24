import { describe, expect, it } from 'vitest'
import { LIBRARY_PT } from './library.pt'

describe('ready library', () => {
  it('has unique keys the server accepts and every theme', () => {
    const keys = LIBRARY_PT.map((b) => b.key)
    expect(new Set(keys).size).toBe(keys.length)
    for (const k of keys) expect(k).toMatch(/^[a-z0-9-]{2,40}$/)
    expect(new Set(LIBRARY_PT.map((b) => b.theme))).toEqual(new Set(['SPIRIT', 'STOIC', 'BR', 'GROWTH']))
  })
  it('gives every part a title, a summary, three ideas and a question', () => {
    for (const b of LIBRARY_PT) {
      expect(b.parts.length, b.key).toBeGreaterThan(1)
      for (const p of b.parts) {
        expect(p.t.length, b.key).toBeGreaterThan(2)
        expect(p.s.length, `${b.key}: ${p.t}`).toBeGreaterThan(60)
        expect(p.i, `${b.key}: ${p.t}`).toHaveLength(3)
        expect(p.q.endsWith('?'), `${b.key}: ${p.t}`).toBe(true)
      }
    }
  })
})
