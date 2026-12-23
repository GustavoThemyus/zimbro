/** Where a bead counter stands: done/total, and for a rosary-sized count (multiples of 10, over 10) the decade too. */
export function beadState(count: number, beads: number) {
  const done = Math.max(0, Math.min(count, beads))
  const decades = beads > 10 && beads % 10 === 0
  if (!decades) return { done, total: beads, decade: null as number | null, inDecade: done, of: beads, complete: done >= beads }
  const decade = done >= beads ? beads / 10 : Math.floor(done / 10) + 1
  const inDecade = done >= beads ? 10 : done % 10
  return { done, total: beads, decade, inDecade, of: 10, complete: done >= beads }
}

export type Line = { kind: 'V' | 'R' | 'text' | 'gap'; text: string }
/** Splits a prayer into lines; "V." and "R." (versicle and response) are marked so they can be set apart. */
export function prayerLines(body: string): Line[] {
  return body.split('\n').map((raw) => {
    const l = raw.trim()
    if (!l) return { kind: 'gap', text: '' }
    const m = /^([VR])\.\s*(.*)$/.exec(l)
    return m ? { kind: m[1] as 'V' | 'R', text: m[2] } : { kind: 'text', text: l }
  })
}
