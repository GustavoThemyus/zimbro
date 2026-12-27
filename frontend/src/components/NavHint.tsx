import { ArrowUpRight } from '@phosphor-icons/react'
import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'

/** A small "go there" line under or above a card: what it opens, then the up-right arrow. */
export function NavHint({ to, children, align = 'start', style }: { to: string; children: ReactNode; align?: 'start' | 'end'; style?: CSSProperties }) {
  return (
    <Link to={to} className="nav-hint" style={{ alignSelf: align === 'end' ? 'flex-end' : 'flex-start', ...style }}>
      {children}
      <ArrowUpRight size={14} weight="bold" aria-hidden />
    </Link>
  )
}
