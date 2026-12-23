import { Crown, Medal } from '@phosphor-icons/react'
import { Atlas, Discobolus } from '../../components/icons/Classical'
import { rankIndex } from './levelUp'

/**
 * Large sizes show the traced Discobolus (rank still being earned) or Atlas (rank 19+).
 * Small sizes use a clean medal/crown: the line-art figure turns into a stick figure below ~100px.
 */
export function RankIcon({ level, size = 24, strokeWidth, className }: { level: number; size?: number; strokeWidth?: number; className?: string }) {
  const atlas = rankIndex(level) >= 19
  if (size < 100) {
    const P = atlas ? Crown : Medal
    return <P size={size} weight="fill" className={className} aria-hidden />
  }
  const Icon = atlas ? Atlas : Discobolus
  return <Icon size={size} strokeWidth={strokeWidth} className={className} />
}
