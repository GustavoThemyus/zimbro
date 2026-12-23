import { BookOpen, BookBookmark, Barbell, Bed, Bicycle, Brain, Broom, Church, Code, Coffee, CookingPot, CheckCircle, Cross, DeviceMobileSlash, Dog, Drop, Flame, FlowerLotus, Footprints, Guitar, HandHeart, HandsPraying, Heart, Laptop, Leaf, MoonStars, MusicNotes, PaintBrush, PencilSimple, PersonSimpleRun, Pill, Plant, Shower, Sun, SwimmingPool, Timer, Tooth, Translate, Users, Wallet, type Icon } from '@phosphor-icons/react'
import { Rosary } from '../../components/icons/Rosary'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import type { RoutineOverview } from '../../lib/types'

export const HABIT_ICONS: Record<string, Icon> = {
  'check-circle': CheckCircle, book: BookOpen, barbell: Barbell, drop: Drop, moon: MoonStars, brain: Brain, run: PersonSimpleRun,
  coffee: Coffee, heart: Heart, pencil: PencilSimple, music: MusicNotes, leaf: Leaf, sun: Sun,
  // faith
  rosary: Rosary, praying: HandsPraying, cross: Cross, church: Church, bible: BookBookmark, flame: Flame,
  // body and care
  bed: Bed, tooth: Tooth, pill: Pill, shower: Shower, bicycle: Bicycle, swim: SwimmingPool, walk: Footprints, lotus: FlowerLotus, cook: CookingPot,
  // mind, work, home
  language: Translate, laptop: Laptop, code: Code, guitar: Guitar, paint: PaintBrush, timer: Timer, 'no-phone': DeviceMobileSlash,
  broom: Broom, plant: Plant, dog: Dog, family: Users, kindness: HandHeart, money: Wallet,
}
export const habitIcon = (name: string): Icon => HABIT_ICONS[name] ?? CheckCircle

export const useOverview = () => useQuery({ queryKey: ['routine', 'overview'], queryFn: () => api<RoutineOverview>('/api/routine/overview') })

/** Everything routine changes, plus levels and tokens. */
export function useRefresh() {
  const qc = useQueryClient()
  return () => Promise.all([qc.invalidateQueries({ queryKey: ['routine'] }), qc.invalidateQueries({ queryKey: ['gamification'] }), qc.invalidateQueries({ queryKey: ['closing'] }), qc.invalidateQueries({ queryKey: ['achievements'] })])
}

/** Weekday mask, Monday first. */
export const WEEKDAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
