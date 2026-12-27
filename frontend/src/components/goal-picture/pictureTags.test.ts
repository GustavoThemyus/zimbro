import { describe, expect, it } from 'vitest'
import { GOAL_PICTURES } from './pictures'
import { PICTURE_TAGS, searchPictures } from './pictureTags'

const theme = (t: string) => ({ casamento: 'Casamento', viagem: 'Viagem' } as Record<string, string>)[t] ?? t
const keys = (q: string, lang = 'pt-BR') => searchPictures(GOAL_PICTURES, q, lang, theme).map((p) => p.key)

describe('ready picture search', () => {
  it('every picture has words in both languages', () => {
    for (const p of GOAL_PICTURES) expect(PICTURE_TAGS[p.key]?.every((s) => s.length > 0), p.key).toBe(true)
  })
  it('ignores accents and case, and needs every word', () => {
    expect(keys('JIU JITSU')).toContain('jiujitsu-3')
    expect(keys('agua turquesa')).toEqual(['viagem-3'])
  })
  it('finds a photo outside its theme and by the theme name', () => {
    expect(keys('corrida')).toContain('superacao-3')
    expect(keys('casamento').length).toBeGreaterThanOrEqual(7)
  })
  it('searches the other language too, and nothing matches nonsense', () => {
    expect(keys('wedding rings')).toEqual(['casamento-7'])
    expect(keys('xyzzy')).toEqual([])
  })
})
