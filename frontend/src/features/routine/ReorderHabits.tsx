import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CaretDown, CaretUp, DotsSixVertical } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { IconRing, Muted } from '../../components/ui'
import { api } from '../../lib/api'
import type { Habit, RoutineOverview } from '../../lib/types'
import { habitIcon, useRefresh } from './common'
import { move } from './shifts'

const KEY = ['routine', 'overview']

/**
 * Every habit in one list, in the user's order. Drag a row by its handle (mouse, pen or finger) or use the
 * arrows; the new order shows at once and is saved when the drag ends.
 */
export function ReorderHabits({ habits }: { habits: Habit[] }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const refresh = useRefresh()
  const [order, setOrder] = useState(() => habits.map((h) => h.id))
  const [dragging, setDragging] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const rows = useRef(new Map<string, HTMLLIElement>())
  const byId = new Map(habits.map((h) => [h.id, h]))
  const list = order.map((id) => byId.get(id)).filter((h): h is Habit => !!h)

  const save = async (ids: string[]) => {
    setError(false)
    const before = qc.getQueryData<RoutineOverview>(KEY)
    if (before) {
      const pos = new Map(ids.map((id, i) => [id, i]))
      qc.setQueryData<RoutineOverview>(KEY, { ...before, habits: [...before.habits].sort((a, b) => (pos.get(a.habit.id) ?? 0) - (pos.get(b.habit.id) ?? 0)) })
    }
    try { await api('/api/routine/habits/order', { method: 'PUT', json: { ids } }); void refresh() } catch {
      if (before) qc.setQueryData(KEY, before)
      setError(true)
    }
  }
  const step = (i: number, d: -1 | 1) => { const next = move(order, i, i + d); if (next !== order) { setOrder(next); void save(next) } }

  /** The dragged row follows the finger slot by slot: it takes the place of the row whose middle the pointer passed. */
  const onMove = (e: React.PointerEvent, id: string) => {
    if (dragging !== id) return
    const from = order.indexOf(id)
    let to = from
    order.forEach((other, i) => {
      const r = rows.current.get(other)?.getBoundingClientRect()
      if (!r || other === id) return
      const mid = r.top + r.height / 2
      if (i < from && e.clientY < mid) to = Math.min(to, i)
      if (i > from && e.clientY > mid) to = Math.max(to, i)
    })
    if (to !== from) setOrder(move(order, from, to))
  }
  const end = () => { if (dragging) { setDragging(null); void save(order) } }

  return (
    <div>
      <Muted fontSize="13px" mb="2">{t('routine.reorder.help')}</Muted>
      <styled.ol listStyle="none" p="0" m="0">
        {list.map((h, i) => (
          <styled.li key={h.id} ref={(el) => { if (el) rows.current.set(h.id, el); else rows.current.delete(h.id) }} className="habit-row"
            data-dragging={dragging === h.id ? 'true' : undefined}
            display="flex" alignItems="center" gap="2" minH="56px" py="1">
            <styled.button type="button" aria-label={t('routine.reorder.handle', { name: h.name })} className="drag-handle"
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDragging(h.id) }}
              onPointerMove={(e) => onMove(e, h.id)} onPointerUp={end} onPointerCancel={end}
              w="44px" h="44px" display="grid" placeItems="center" bg="transparent" borderWidth="0" borderRadius="control" color="muted" cursor="grab" flexShrink="0">
              <DotsSixVertical size={22} weight="bold" aria-hidden />
            </styled.button>
            <IconRing icon={habitIcon(h.icon)} size={36} color={h.color} />
            <styled.span flex="1" minW="0" fontSize="15px" truncate>{h.name}</styled.span>
            <styled.button type="button" aria-label={t('routine.reorder.up', { name: h.name })} onClick={() => step(i, -1)} disabled={i === 0}
              className="icon-ghost" w="44px" h="44px" display="grid" placeItems="center" bg="transparent" borderWidth="0" borderRadius="pill" cursor="pointer" opacity={i === 0 ? 0.3 : 1}>
              <CaretUp size={20} weight="light" aria-hidden />
            </styled.button>
            <styled.button type="button" aria-label={t('routine.reorder.down', { name: h.name })} onClick={() => step(i, 1)} disabled={i === list.length - 1}
              className="icon-ghost" w="44px" h="44px" display="grid" placeItems="center" bg="transparent" borderWidth="0" borderRadius="pill" cursor="pointer" opacity={i === list.length - 1 ? 0.3 : 1}>
              <CaretDown size={20} weight="light" aria-hidden />
            </styled.button>
          </styled.li>
        ))}
      </styled.ol>
      {error && <Muted role="alert" color="negative" mt="2">{t('routine.reorder.saveError')}</Muted>}
    </div>
  )
}
