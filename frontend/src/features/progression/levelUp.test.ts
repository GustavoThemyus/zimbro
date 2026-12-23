import { describe, expect, it } from 'vitest'
import { celebrationFor, rankIndex } from './levelUp'

describe('rankIndex', () => {
  it('changes every ten levels and tops out at 20', () => {
    expect(rankIndex(1)).toBe(0)
    expect(rankIndex(9)).toBe(0)
    expect(rankIndex(10)).toBe(1)
    expect(rankIndex(199)).toBe(19)
    expect(rankIndex(200)).toBe(20)
    expect(rankIndex(250)).toBe(20)
  })
})

describe('celebrationFor', () => {
  it('does nothing before the marker is initialised or when nothing new was reached', () => {
    expect(celebrationFor(5, 0).kind).toBe('none')
    expect(celebrationFor(5, 5).kind).toBe('none')
    expect(celebrationFor(4, 5).kind).toBe('none')
  })
  it('shows a toast for a normal level', () => {
    expect(celebrationFor(6, 5)).toEqual({ kind: 'toast', level: 6 })
  })
  it('collapses several levels into one toast for the highest', () => {
    expect(celebrationFor(8, 5)).toEqual({ kind: 'toast', level: 8 })
  })
  it('shows the rank screen when a multiple of ten is crossed', () => {
    expect(celebrationFor(10, 9)).toEqual({ kind: 'rank', level: 10, rank: 1 })
    expect(celebrationFor(23, 8)).toEqual({ kind: 'rank', level: 23, rank: 2 })
  })
  it('never repeats a level that was already celebrated after a drop', () => {
    expect(celebrationFor(44, 45).kind).toBe('none')
    expect(celebrationFor(45, 45).kind).toBe('none')
    expect(celebrationFor(46, 45)).toEqual({ kind: 'toast', level: 46 })
  })
})
