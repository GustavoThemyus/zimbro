import { ChatCircleText, FloppyDisk, PencilSimple, Plus, Trash } from '@phosphor-icons/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { useConfirm } from '../../components/ui/Confirm'
import { api } from '../../lib/api'
import { TOPICS, type PositiveRule, type QType, type QuestionDef, type QuestionInput, type Topic } from '../../lib/types'
import { Button, Chip, ChoiceGroup, Eyebrow, Field, Input, Muted, NativeSelect, Sheet, Toggle, EmptyState } from '../../components/ui'

const TYPES: QType[] = ['YESNO', 'SCALE', 'NUMBER', 'TEXT', 'CHOICE']
const rulesFor = (type: QType): PositiveRule[] =>
  type === 'YESNO' ? ['NONE', 'YES', 'NO'] : type === 'SCALE' || type === 'NUMBER' ? ['NONE', 'GTE'] : type === 'CHOICE' ? ['NONE', 'IN'] : ['NONE']
const empty = (topic: Topic): QuestionInput => ({ topic, prompt: '', type: 'YESNO', choices: [], positiveRule: 'NONE', threshold: null, positiveValues: [], active: true })
const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean)

function QuestionForm({ initial, id, onDone }: { initial: QuestionInput; id?: string; onDone: () => void }) {
  const { t } = useTranslation()
  const confirm = useConfirm()
  const qc = useQueryClient()
  const [q, setQ] = useState(initial)
  const [choices, setChoices] = useState(initial.choices.join('\n'))
  const [positive, setPositive] = useState(initial.positiveValues.join('\n'))
  const [error, setError] = useState(false)
  const rules = rulesFor(q.type)

  const save = useMutation({
    mutationFn: () => {
      const body = { ...q, choices: q.type === 'CHOICE' ? lines(choices) : [], positiveValues: q.positiveRule === 'IN' ? lines(positive) : [],
        threshold: q.positiveRule === 'GTE' ? q.threshold : null }
      return id ? api(`/api/closing/questions/${id}`, { method: 'PUT', json: body }) : api('/api/closing/questions', { method: 'POST', json: body })
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['closing-questions'] }); await qc.invalidateQueries({ queryKey: ['closing-pending'] }); onDone() },
    onError: () => setError(true),
  })
  const remove = useMutation({
    mutationFn: () => api(`/api/closing/questions/${id}`, { method: 'DELETE' }),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['closing-questions'] }); await qc.invalidateQueries({ queryKey: ['closing-pending'] }); onDone() },
  })

  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Field label={t('closing.editor.prompt')}><Input value={q.prompt} maxLength={200} onChange={(e) => setQ({ ...q, prompt: e.target.value })} /></Field>
      <Field label={t('closing.editor.topic')}>
        <NativeSelect value={q.topic} onChange={(e) => setQ({ ...q, topic: e.target.value as Topic })}>
          {TOPICS.map((x) => <option key={x} value={x}>{t(`closing.topics.${x}`)}</option>)}
        </NativeSelect>
      </Field>
      <Field label={t('closing.editor.type')}>
        <NativeSelect value={q.type} onChange={(e) => { const type = e.target.value as QType; setQ({ ...q, type, positiveRule: 'NONE' }) }}>
          {TYPES.map((x) => <option key={x} value={x}>{t(`closing.editor.types.${x}`)}</option>)}
        </NativeSelect>
      </Field>
      {q.type === 'CHOICE' && (
        <Field label={t('closing.editor.choices')}>
          <styled.textarea className="edge-field" rows={4} value={choices} onChange={(e) => setChoices(e.target.value)} minH="96px" p="3" borderRadius="control" borderWidth="0" bg="surface.panel" color="gray.12" outline="none" />
        </Field>
      )}
      <Field group label={t('closing.editor.rule')}>
        <ChoiceGroup<PositiveRule> label={t('closing.editor.rule')} value={q.positiveRule} onChange={(positiveRule) => setQ({ ...q, positiveRule })}
          options={rules.map((r) => ({ value: r, label: t(`closing.editor.rules.${r}`) }))} />
      </Field>
      {q.positiveRule === 'GTE' && (
        <Field label={t('closing.editor.threshold')}>
          <Input type="number" inputMode="decimal" step="any" value={q.threshold ?? ''} onChange={(e) => setQ({ ...q, threshold: e.target.value === '' ? null : Number(e.target.value) })} />
        </Field>
      )}
      {q.positiveRule === 'IN' && (
        <Field label={t('closing.editor.positiveValues')}>
          <styled.textarea className="edge-field" rows={3} value={positive} onChange={(e) => setPositive(e.target.value)} minH="72px" p="3" borderRadius="control" borderWidth="0" bg="surface.panel" color="gray.12" outline="none" />
        </Field>
      )}
      <Toggle label={t('closing.editor.active')} checked={q.active} onChange={(active) => setQ({ ...q, active })} />
      {error && <styled.p role="alert" color="negative" fontSize="sm">{t('closing.error')}</styled.p>}
      <styled.div display="flex" gap="3" justifyContent="space-between">
        <Button variant="solid" icon={<FloppyDisk size={20} weight="light" aria-hidden />} disabled={save.isPending || !q.prompt.trim()} onClick={() => save.mutate()}>{t('common.save')}</Button>
        {id && <Button variant="outline" icon={<Trash size={20} weight="light" aria-hidden />} onClick={async () => { if ((await confirm(t('closing.editor.removeConfirm')))) remove.mutate() }}>{t('closing.editor.remove')}</Button>}
      </styled.div>
    </styled.div>
  )
}

export function QuestionsEditor() {
  const { t } = useTranslation()
  const [topic, setTopic] = useState<Topic>('ROUTINE')
  const [editing, setEditing] = useState<QuestionDef | 'new' | null>(null)
  const { data } = useQuery({ queryKey: ['closing-questions'], queryFn: () => api<QuestionDef[]>('/api/closing/questions') })
  const list = (data ?? []).filter((q) => q.topic === topic)

  return (
    <div>
      <Muted mb="4">{t('closing.editor.help')}</Muted>
      <styled.div display="flex" flexWrap="wrap" gap="2" mb="4">
        {TOPICS.map((x) => <Chip key={x} active={topic === x} onClick={() => setTopic(x)}>{t(`closing.topics.${x}`)}</Chip>)}
      </styled.div>
      <Button mb="2" alignSelf={{ lg: 'flex-start' }} variant="solid" icon={<Plus size={20} weight="bold" aria-hidden />} onClick={() => setEditing('new')}>{t('closing.editor.add')}</Button>
      <styled.div display="flex" flexDirection="column">
        {list.length === 0 && <EmptyState icon={ChatCircleText}>{t('closing.editor.empty')}</EmptyState>}
        {list.map((q, i) => (
          <styled.div key={q.id} display="flex" alignItems="center" justifyContent="space-between" gap="3" py="3" minH="56px" borderTopWidth={i ? '1px' : '0'} borderColor="hairline" opacity={q.active ? 1 : 0.5}>
            <div>
              <styled.p fontSize="sm">{q.prompt}</styled.p>
              <Eyebrow mt="2">{t(`closing.editor.types.${q.type}`)}</Eyebrow>
            </div>
            <Button size="sm" variant="ghost" aria-label={t('closing.editor.edit')} onClick={() => setEditing(q)}><PencilSimple size={20} weight="light" aria-hidden /></Button>
          </styled.div>
        ))}
      </styled.div>
      <Muted mt="4" fontSize="13px">{t('closing.editor.reward')}</Muted>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t('closing.editor.add') : t('closing.editor.edit')}>
        {editing && (
          <QuestionForm key={editing === 'new' ? 'new' : editing.id} id={editing === 'new' ? undefined : editing.id}
            initial={editing === 'new' ? empty(topic) : { topic: editing.topic, prompt: editing.prompt, type: editing.type, choices: editing.choices, positiveRule: editing.positiveRule, threshold: editing.threshold, positiveValues: editing.positiveValues, active: editing.active }}
            onDone={() => setEditing(null)} />
        )}
      </Sheet>
    </div>
  )
}
