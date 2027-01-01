import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { Button, Card, Eyebrow, Muted, SkeletonRows } from '../../components/ui'
import { api } from '../../lib/api'
import type { ClosingMonth as Month, ClosingMonthQuestion } from '../../lib/types'
import { WEEKDAY_KEYS } from '../routine/common'
import { monthDays, shiftMonth, tones } from './monthMath'

const TOPIC_COLOR: Record<ClosingMonthQuestion['topic'], string> = {
  ROUTINE: 'var(--mod-routine)', FINANCE: 'var(--mod-finance)', TRAINING: 'var(--mod-training)', BJJ: 'var(--mod-bjj)',
}

/** One question's month: a small Monday-first calendar, each answered day coloured by its answer. */
function QuestionMonth({ q, ym, today }: { q: ClosingMonthQuestion; ym: string; today: string }) {
  const { t } = useTranslation()
  const days = monthDays(ym)
  const tone = tones(q)
  const blanks = (new Date(`${days[0]}T12:00:00`).getDay() + 6) % 7
  const byDay = Object.fromEntries(q.answers.map((a) => [a.day, a.value]))
  const answered = Object.keys(tone).length
  return (
    <Card density="compact">
      <styled.p fontSize="14px" fontWeight="500" lineClamp="2" minH="2.6em">{q.prompt}</styled.p>
      <Muted fontSize="12px" mb="2">{t('closing.month.answered', { count: answered })}</Muted>
      <div className="cm-grid" style={{ ['--tc' as string]: TOPIC_COLOR[q.topic] }} role="grid" aria-label={q.prompt}>
        {WEEKDAY_KEYS.map((k) => <span key={k} className="cm-wd" aria-hidden>{t(`routine.weekday.${k}`).slice(0, 1)}</span>)}
        {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
        {days.map((d) => {
          const v = tone[d]
          const future = d > today
          return (
            <span key={d} className="cm-cell" data-tone={v ?? undefined} data-future={future || undefined} data-today={d === today || undefined}
              role="gridcell" title={byDay[d] ? `${Number(d.slice(8))}: ${byDay[d]}` : undefined}
              aria-label={`${Number(d.slice(8))}${byDay[d] ? `: ${byDay[d]}` : ''}`} />
          )
        })}
      </div>
    </Card>
  )
}

/** The closing answers as a month per question, grouped by topic. Read only. */
export function ClosingMonth() {
  const { t, i18n } = useTranslation()
  const [ym, setYm] = useState<string | null>(null)
  const q = useQuery({ queryKey: ['closing', 'month', ym], queryFn: () => api<Month>(`/api/closing/month${ym ? `?month=${ym}` : ''}`) })
  const data = q.data
  const cur = data?.month ?? ym
  const isLatest = !!data && data.month === data.today.slice(0, 7)
  const raw = cur ? new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric' }).format(new Date(`${cur}-15T12:00:00`)) : ''
  const title = raw.charAt(0).toUpperCase() + raw.slice(1)
  const topics = data ? [...new Set(data.questions.map((x) => x.topic))] : []
  return (
    <styled.section display="flex" flexDirection="column" gap="3" aria-label={t('closing.month.title')}>
      <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="2">
        <div>
          <Eyebrow>{t('closing.month.title')}</Eyebrow>
          <styled.p fontSize="18px" fontWeight="600">{title}</styled.p>
        </div>
        <styled.div display="flex" gap="1">
          <Button variant="outline" size="sm" px="2" minW="44px" aria-label={t('closing.month.prev')} disabled={!cur} onClick={() => cur && setYm(shiftMonth(cur, -1))} icon={<CaretLeft size={18} aria-hidden />} />
          <Button variant="outline" size="sm" px="2" minW="44px" aria-label={t('closing.month.next')} disabled={!cur || isLatest} onClick={() => cur && setYm(shiftMonth(cur, 1))} icon={<CaretRight size={18} aria-hidden />} />
        </styled.div>
      </styled.div>
      <Muted fontSize="12px">{t('closing.month.help')}</Muted>
      {!data ? <Card><SkeletonRows n={3} end="none" /></Card> : topics.map((tp) => (
        <div key={tp}>
          <styled.h3 fontSize="13px" fontWeight="600" color="muted" mb="2">{t(`closing.topics.${tp}`)}</styled.h3>
          <div className="cm-cards">
            {data.questions.filter((x) => x.topic === tp).map((x) => <QuestionMonth key={x.id} q={x} ym={data.month} today={data.today} />)}
          </div>
        </div>
      ))}
    </styled.section>
  )
}
