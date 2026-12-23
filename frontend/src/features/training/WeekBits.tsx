import { useTranslation } from 'react-i18next'
import { Moon, Play } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { Badge, Button, Card, Eyebrow, Muted } from '../../components/ui'
import type { TrOverview } from '../../lib/types'

/** Seven circles for the week (filled on days with a session, today ringed) and this week's numbers. */
export function WeekCard({ data }: { data: TrOverview }) {
  const { t, i18n } = useTranslation()
  const wd = (d: string) => new Intl.DateTimeFormat(i18n.language, { weekday: 'short' }).format(new Date(`${d}T12:00:00`)).replace('.', '')
  const goal = data.settings.weeklyGoal
  const stats: [string, number | string][] = [
    [t('training.week.sessions'), `${data.weekDays}/${goal}`],
    [t('training.week.minutes'), data.summary.minutes],
    [t('training.week.sets'), data.summary.sets],
    [t('training.week.bjj'), data.summary.bjj],
  ]
  return (
    <Card>
      <styled.div display="flex" alignItems="center" justifyContent="space-between" mb="3">
        <Eyebrow>{t('training.week.title')}</Eyebrow>
        <Badge tone={data.weekDays >= goal ? 'positive' : 'muted'}>{data.weekDays >= goal ? t('training.week.met') : t('training.week.left', { count: goal - data.weekDays })}</Badge>
      </styled.div>
      <styled.ol display="grid" gridTemplateColumns="repeat(7, minmax(0, 1fr))" gap="1" listStyle="none" p="0" m="0" aria-label={t('training.week.title')}>
        {data.week.map((c) => (
          <styled.li key={c.day} display="flex" flexDirection="column" alignItems="center" gap="1"
            aria-label={`${wd(c.day)}: ${c.sessions ? t('training.week.trained') : t('training.week.none')}`}>
            <Muted fontSize="11px" style={{ textTransform: 'capitalize' }} aria-hidden>{wd(c.day)}</Muted>
            <span className="tr-day" data-on={c.sessions > 0 || undefined} data-today={c.today || undefined} aria-hidden>{Number(c.day.slice(8))}</span>
          </styled.li>
        ))}
      </styled.ol>
      <styled.dl display="grid" gridTemplateColumns="repeat(4, minmax(0, 1fr))" gap="2" mt="4" m="0">
        {stats.map(([k, v]) => (
          <styled.div key={k} display="flex" flexDirection="column-reverse" alignItems="center" gap="0.5" textAlign="center">
            <Muted as="dt" fontSize="11px">{k}</Muted>
            <styled.dd m="0" fontSize="18px" fontWeight="600" fontVariantNumeric="tabular-nums">{v}</styled.dd>
          </styled.div>
        ))}
      </styled.dl>
    </Card>
  )
}

/** Nothing logged today and the week allows it: say so plainly, and leave the form one tap away. */
export function RestCard({ goalMet, onTrain }: { goalMet: boolean; onTrain: () => void }) {
  const { t } = useTranslation()
  return (
    <Card>
      <styled.div display="flex" alignItems="flex-start" gap="3">
        <styled.span className="tr-rest-icon" aria-hidden><Moon size={22} weight="light" /></styled.span>
        <styled.div flex="1" minW="0" display="flex" flexDirection="column" gap="1">
          <styled.p fontSize="17px" fontWeight="600">{t('training.rest.title')}</styled.p>
          <Muted fontSize="13px">{goalMet ? t('training.rest.goalMet') : t('training.rest.afterSession')}</Muted>
        </styled.div>
      </styled.div>
      <styled.div display="flex" gap="2" mt="4" flexWrap="wrap">
        <Button variant="outline" size="sm" onClick={onTrain} icon={<Play size={16} weight="light" aria-hidden />}>{t('training.rest.trainAnyway')}</Button>
      </styled.div>
    </Card>
  )
}

