import { ArrowRight, CheckCircle, House, Moon, SkipForward } from '@phosphor-icons/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { ClosingSkeleton } from '../../components/skeletons'
import { useAuth } from '../../app/AuthContext'
import { api } from '../../lib/api'
import type { ClosingResult, DayPending, QuestionView } from '../../lib/types'
import { Button, Card, ChoiceGroup, Eyebrow, Input, Muted, ProgressBar } from '../../components/ui'
import { ModuleHeader } from '../../components/layout/ModuleHeader'
import { ClosingMonth } from './ClosingMonth'

function AnswerInput({ q, value, onChange }: { q: QuestionView; value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation()
  switch (q.type) {
    case 'YESNO':
      return <ChoiceGroup label={q.prompt} value={value} onChange={onChange}
        options={[{ value: 'yes', label: t('closing.yes') }, { value: 'no', label: t('closing.no') }]} />
    case 'SCALE':
      return <ChoiceGroup mark={false} label={q.prompt} value={value} onChange={onChange}
        options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n) }))} />
    case 'CHOICE':
      return <ChoiceGroup label={q.prompt} value={value} onChange={onChange} options={q.choices.map((c) => ({ value: c, label: c }))} />
    case 'NUMBER':
      return <Input type="number" inputMode="decimal" step="any" value={value} onChange={(e) => onChange(e.target.value)} aria-label={q.prompt} />
    default:
      return <Input value={value} maxLength={500} placeholder={t('closing.textPlaceholder')} onChange={(e) => onChange(e.target.value)} aria-label={q.prompt} />
  }
}

/** One topic at a time. The result (tokens/XP) is shown only after submitting, never the effect of each answer. */
export function ClosingPage() {
  const { t } = useTranslation()
  const { me } = useAuth()
  const qc = useQueryClient()
  const pending = useQuery({ queryKey: ['closing-pending'], queryFn: () => api<DayPending[]>('/api/closing/pending') })
  const [skipped, setSkipped] = useState<string[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [result, setResult] = useState<ClosingResult | null>(null)
  const [error, setError] = useState(false)

  const queue = (pending.data ?? []).flatMap((d) => d.topics.map((tp) => ({ day: d, topic: tp, key: `${d.day}|${tp.topic}` })))
  const current = queue.find((i) => !skipped.includes(i.key))
  const total = queue.length
  const index = current ? queue.indexOf(current) : total

  const submit = useMutation({
    mutationFn: () => api<ClosingResult>('/api/closing/submit', {
      method: 'POST',
      json: { day: current!.day.day, topic: current!.topic.topic, answers: current!.topic.questions.map((q) => ({ questionId: q.id, value: answers[q.id] ?? '' })) },
    }),
    onSuccess: (r) => { setResult(r); setError(false) },
    onError: () => setError(true),
  })

  // the next topic shows at once: the answered one leaves the cached queue, the rest refreshes behind it
  const advance = () => {
    if (current) {
      const { day, topic } = current
      qc.setQueryData<typeof pending.data>(['closing-pending'], (old) => old?.map((d) => d.day === day.day ? { ...d, topics: d.topics.filter((x) => x.topic !== topic.topic) } : d).filter((d) => d.topics.length > 0))
    }
    setResult(null); setAnswers({})
    void Promise.all([qc.invalidateQueries({ queryKey: ['closing-pending'] }), qc.invalidateQueries({ queryKey: ['gamification'] }), qc.invalidateQueries({ queryKey: ['closing', 'month'] })])
  }

  if (pending.isPending) return <ClosingSkeleton />

  return (
    <styled.div display="flex" flexDirection="column" gap="5" maxW="560px" mx="auto">
      <ModuleHeader module="close" icon={Moon} name={t('closing.title')} color="var(--accent)" iconColor="var(--colors-gray-12)" plain />

      {result && current ? (
        <Card>
          <styled.div display="flex" alignItems="center" gap="3" mb="2">
            <CheckCircle size={24} weight="light" aria-hidden />
            <styled.p fontFamily="display" fontSize="28px">{t('closing.closed')}</styled.p>
          </styled.div>
          <styled.p color={result.rewarded ? 'positive' : 'muted'}>
            {result.rewarded ? t('closing.earned', { tokens: result.tokens, xp: result.xp }) : t('closing.saved')}
          </styled.p>
          <Button mt="5" variant="solid" onClick={advance}>
            {t('closing.next')} <ArrowRight size={16} weight="light" aria-hidden />
          </Button>
        </Card>
      ) : current ? (
        <>
          <div>
            <styled.div display="flex" justifyContent="space-between" mb="2">
              <Eyebrow>{t('closing.step', { n: index + 1, total })}</Eyebrow>
              <Eyebrow>{current.day.isToday ? t('home.today') : t('closing.overdue', { count: current.day.overdueDays })}</Eyebrow>
            </styled.div>
            <ProgressBar label={t('closing.title')} value={(index / Math.max(1, total)) * 100} />
          </div>
          <Card>
            <Eyebrow mb="1">{t('closing.day', { date: new Date(current.day.day + 'T12:00:00').toLocaleDateString(me!.settings.language, { day: '2-digit', month: 'short' }) })}</Eyebrow>
            <styled.h2 fontSize="28px" fontWeight="400" letterSpacing="-0.03em" mb="2">{t(`closing.topics.${current.topic.topic}`)}</styled.h2>
            <Muted mb="5">{t('closing.optional')}</Muted>
            <styled.div display="flex" flexDirection="column" gap="6">
              {current.topic.questions.map((q) => (
                <styled.div key={q.id} display="flex" flexDirection="column" gap="3">
                  <styled.p>{q.prompt}</styled.p>
                  <AnswerInput q={q} value={answers[q.id] ?? ''} onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))} />
                </styled.div>
              ))}
            </styled.div>
            {error && <styled.p role="alert" mt="4" color="negative" fontSize="sm">{t('closing.error')}</styled.p>}
            <styled.div mt="6" display="flex" flexWrap="wrap" gap="3" alignItems="center">
              <Button variant="solid" disabled={submit.isPending} onClick={() => submit.mutate()}>{t('closing.submit')}</Button>
              <Button variant="outline" icon={<SkipForward size={20} weight="light" aria-hidden />} onClick={() => { setSkipped((s) => [...s, current.key]); setAnswers({}) }}>{t('closing.skip')}</Button>
            </styled.div>
            <Muted mt="3" fontSize="13px">{t('closing.skipHelp')}</Muted>
          </Card>
        </>
      ) : (
        <Card>
          <styled.p fontFamily="display" fontSize="28px" mb="2">{t('closing.done')}</styled.p>
          <Muted>{t('closing.doneHelp')}</Muted>
          <Link to="/"><Button mt="5" variant="outline" icon={<House size={20} weight="light" aria-hidden />}>{t('nav.home')}</Button></Link>
        </Card>
      )}
      {!(result && current) && <ClosingMonth />}
    </styled.div>
  )
}
