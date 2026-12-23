import { Atlas, Discobolus } from '../../components/icons/Classical'
import { rankIndex } from './levelUp'

/** Discobolus while the rank is still being earned, Atlas once the sky is borne (rank 19+). */
export function RankIcon({ level, size = 24, strokeWidth, className }: { level: number; size?: number; strokeWidth?: number; className?: string }) {
  const Icon = rankIndex(level) >= 19 ? Atlas : Discobolus
  return <Icon size={size} strokeWidth={strokeWidth} className={className} />
}
