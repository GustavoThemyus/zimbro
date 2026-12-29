import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Archive, ArrowSquareOut, CaretLeft, FolderSimplePlus, PencilSimpleLine, Trash } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { useAuth } from '../../app/AuthContext'
import { useConfirm } from '../../components/ui/Confirm'
import { Badge, Button, ButtonRow, Card, Field, Input, Muted, NativeSelect, Textarea } from '../../components/ui'
import { api } from '../../lib/api'
import { formatMoney } from '../../lib/money'
import { WORK_AREAS, type RoutineProject, type WorkArea } from '../../lib/types'
import { CATEGORY_COLORS } from '../finance/common'
import { PROJECT_FIELDS, keepFor, lostOnSwitch } from './projectFields'
import { projectsKey, useProjects } from './projectsShared'


const shortDate = (d: string, lng: string) => new Intl.DateTimeFormat(lng, { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${d}T12:00:00`))

/** Progress ring: done over total, in the project's colour, the open count in the middle. */
function Ring({ p, size = 44 }: { p: RoutineProject; size?: number }) {
  const r = (size - 6) / 2, c = 2 * Math.PI * r
  const frac = p.total ? p.done / p.total : 0
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden style={{ flexShrink: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--colors-hairline-strong, rgba(255,255,255,.12))" strokeWidth="3" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.color} strokeWidth="3" strokeLinecap="round"
        strokeDasharray={`${c * frac} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} className="ring-fill" />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fontSize={size * 0.3} fontWeight="600" fill="currentColor">{p.total - p.done}</text>
    </svg>
  )
}

/** Top of the Tasks tab: "Novo projeto" first, then one card per open project; completed ones after, archived behind a toggle. */
export function ProjectsStrip({ onOpen, onNew }: { onOpen: (id: string) => void; onNew: () => void }) {
  const { t, i18n } = useTranslation()
  const { data } = useProjects()
  const [showArchived, setShowArchived] = useState(false)
  const all = data ?? []
  const live = all.filter((p) => !p.archivedOn)
  const shown = [...live.filter((p) => !p.completed), ...live.filter((p) => p.completed), ...(showArchived ? all.filter((p) => p.archivedOn) : [])]
  const archived = all.filter((p) => p.archivedOn).length
  return (
    <styled.section aria-label={t('routine.projects.title')} mb="4">
      <styled.div display="flex" alignItems="baseline" justifyContent="space-between" gap="3" mb="2">
        <styled.h3 fontSize="13px" fontWeight="600">{t('routine.projects.title')}</styled.h3>
        {archived > 0 && (
          <styled.button type="button" onClick={() => setShowArchived((v) => !v)} className="nav-hint" bg="transparent" borderWidth="0" cursor="pointer" color="muted" fontSize="12px" p="0">
            {showArchived ? t('routine.projects.hideArchived') : t('routine.projects.showArchived', { count: archived })}
          </styled.button>
        )}
      </styled.div>
      <div className="project-strip">
        <button type="button" className="project-card project-new card-glass edge-dashed" onClick={onNew}>
          <FolderSimplePlus size={22} weight="light" aria-hidden />
          <span>{t('routine.projects.new')}</span>
        </button>
        {shown.map((p) => (
          <button key={p.id} type="button" className="project-card card-glass edge edge-row" onClick={() => onOpen(p.id)} data-archived={p.archivedOn ? true : undefined}
            aria-label={`${p.name}: ${t('routine.projects.progress', { done: p.done, total: p.total })}`}>
            <Ring p={p} />
            <styled.span display="flex" flexDirection="column" minW="0" textAlign="left" gap="0.5">
              <styled.span fontSize="14px" fontWeight="600" truncate>{p.name}</styled.span>
              <styled.span fontSize="12px" color="muted" fontVariantNumeric="tabular-nums">
                {p.completed ? <Badge tone="positive" pill>{t('routine.projects.completed')}</Badge> : t('routine.projects.progress', { done: p.done, total: p.total })}
              </styled.span>
              {p.deadline && !p.completed && <styled.span fontSize="11px" color="muted">{t('routine.projects.until', { date: shortDate(p.deadline, i18n.language) })}</styled.span>}
            </styled.span>
          </button>
        ))}
      </div>
    </styled.section>
  )
}

/** Opened project: back arrow, name, area, deadline, the area's filled fields and the edit button, above its tasks. */
export function ProjectHeader({ p, onBack, onEdit }: { p: RoutineProject; onBack: () => void; onEdit: () => void }) {
  const { t, i18n } = useTranslation()
  const { me } = useAuth()
  const filled = PROJECT_FIELDS[p.area].filter((f) => p.fields[f.key])
  const show = (kind: string, v: string) => kind === 'date' ? shortDate(v, i18n.language)
    : kind === 'money' ? formatMoney(Number(v), me?.settings.primaryCurrency ?? 'BRL', i18n.language) : v
  return (
    <Card mb="3" style={{ borderLeft: `3px solid ${p.color}` }}>
      <styled.div display="flex" alignItems="center" gap="3">
        <Button variant="ghost" size="sm" px="2" aria-label={t('routine.projects.back')} onClick={onBack} icon={<CaretLeft size={18} aria-hidden />} />
        <Ring p={p} size={52} />
        <styled.div flex="1" minW="0">
          <styled.h2 fontSize="17px" fontWeight="600" lineClamp="2">{p.name}</styled.h2>
          <styled.p fontSize="12px" color="muted">
            {t(`look.areas.${p.area}`)} · {t('routine.projects.progress', { done: p.done, total: p.total })}
            {p.doing > 0 && ` · ${t('routine.projects.doing', { count: p.doing })}`}
          </styled.p>
        </styled.div>
        {p.completed && <Badge tone="positive" pill>{t('routine.projects.completed')}</Badge>}
        {p.archivedOn && <Badge pill>{t('routine.projects.archived')}</Badge>}
        <Button variant="ghost" size="sm" px="2" aria-label={t('routine.projects.edit')} onClick={onEdit} icon={<PencilSimpleLine size={20} weight="light" aria-hidden />} />
      </styled.div>
      {(p.deadline || filled.length > 0 || p.notes) && (
        <styled.dl mt="3" pt="3" borderTopWidth="1px" borderStyle="dashed" borderColor="hairlineStrong" display="grid" gridTemplateColumns={{ base: '1fr 1fr', md: 'repeat(4, minmax(0, 1fr))' }} gap="3">
          {p.deadline && <div><Muted as="dt" fontSize="12px">{t('routine.projects.deadline')}</Muted><styled.dd fontSize="14px">{shortDate(p.deadline, i18n.language)}</styled.dd></div>}
          {filled.map((f) => (
            <styled.div key={f.key} minW="0">
              <Muted as="dt" fontSize="12px">{t(`routine.projects.fields.${f.key}`)}</Muted>
              <styled.dd fontSize="14px" overflowWrap="anywhere">
                {f.kind === 'url'
                  ? <styled.a href={p.fields[f.key]} target="_blank" rel="noopener noreferrer" className="nav-hint" display="inline-flex" alignItems="center" gap="1" color="accent">
                      {t('routine.projects.openLink')}<ArrowSquareOut size={14} aria-hidden />
                    </styled.a>
                  : show(f.kind, p.fields[f.key])}
              </styled.dd>
            </styled.div>
          ))}
          {p.notes && <styled.div gridColumn="1 / -1"><Muted as="dt" fontSize="12px">{t('routine.notes')}</Muted><styled.dd fontSize="14px" whiteSpace="pre-wrap">{p.notes}</styled.dd></styled.div>}
        </styled.dl>
      )}
    </Card>
  )
}

/** New or edit: name, colour, area (the user's work area by default) and its fields, deadline and notes. */
export function ProjectForm({ project, onDone, onDeleted }: { project: RoutineProject | null; onDone: (saved?: RoutineProject) => void; onDeleted?: () => void }) {
  const { t } = useTranslation()
  const { me } = useAuth()
  const qc = useQueryClient()
  const confirm = useConfirm()
  const [name, setName] = useState(project?.name ?? '')
  const [color, setColor] = useState(project?.color ?? CATEGORY_COLORS[0])
  const [area, setArea] = useState<WorkArea>(project?.area ?? me?.settings.workArea ?? 'OTHER')
  const [deadline, setDeadline] = useState(project?.deadline ?? '')
  const [notes, setNotes] = useState(project?.notes ?? '')
  const [values, setValues] = useState<Record<string, string>>(project?.fields ?? {})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const switchArea = async (to: WorkArea) => {
    const lost = lostOnSwitch(area, to, values)
    if (lost.length && !(await confirm({ message: t('routine.projects.switchArea', { fields: lost.map((k) => t(`routine.projects.fields.${k}`)).join(', ') }), confirmLabel: t('routine.projects.switchAreaOk') }))) return
    setArea(to)
  }
  const save = async () => {
    if (!name.trim()) return setError(t('routine.nameRequired'))
    setBusy(true); setError(null)
    try {
      const body = { name: name.trim(), area, color, deadline: deadline || null, notes, fields: keepFor(area, values) }
      const saved = await api<RoutineProject>(project ? `/api/routine/projects/${project.id}` : '/api/routine/projects', { method: project ? 'PUT' : 'POST', json: body })
      qc.setQueryData<RoutineProject[]>(projectsKey, (list) => project ? (list ?? []).map((x) => (x.id === saved.id ? saved : x)) : [...(list ?? []), saved])
      onDone(saved)
    } catch { setError(t('routine.projects.saveError')) } finally { setBusy(false) }
  }
  const archive = async () => {
    if (!project) return
    const saved = await api<RoutineProject>(`/api/routine/projects/${project.id}/archive`, { method: 'POST', json: { on: !project.archivedOn } })
    qc.setQueryData<RoutineProject[]>(projectsKey, (list) => (list ?? []).map((x) => (x.id === saved.id ? saved : x)))
    onDone(saved)
  }
  const remove = async () => {
    if (!project || !(await confirm(t('routine.projects.deleteConfirm')))) return
    await api(`/api/routine/projects/${project.id}`, { method: 'DELETE' })
    qc.setQueryData<RoutineProject[]>(projectsKey, (list) => (list ?? []).filter((x) => x.id !== project.id))
    void qc.invalidateQueries({ queryKey: ['routine'] })
    onDeleted?.()
  }
  const set = (k: string, v: string) => setValues((x) => ({ ...x, [k]: v }))
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Field label={t('routine.projects.name')}><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder={t('routine.projects.namePlaceholder')} /></Field>
      <Field label={t('routine.projects.area')} hint={t('routine.projects.areaHint')}>
        <NativeSelect value={area} onChange={(e) => void switchArea(e.target.value as WorkArea)}>
          {WORK_AREAS.map((a) => <option key={a} value={a}>{t(`look.areas.${a}`)}</option>)}
        </NativeSelect>
      </Field>
      {PROJECT_FIELDS[area].map((f) => (
        <Field key={f.key} label={t(`routine.projects.fields.${f.key}`)}>
          <Input value={values[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} maxLength={120}
            type={f.kind === 'date' ? 'date' : f.kind === 'url' ? 'url' : 'text'} inputMode={f.kind === 'money' ? 'decimal' : f.kind === 'url' ? 'url' : undefined}
            placeholder={f.kind === 'url' ? 'https://' : f.kind === 'money' ? '0,00' : undefined} />
        </Field>
      ))}
      <Field label={t('routine.projects.deadline')}><Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></Field>
      <Field group label={t('finance.color')}>
        <styled.div role="radiogroup" aria-label={t('finance.color')} display="flex" flexWrap="wrap" gap="3">
          {CATEGORY_COLORS.map((c) => (
            <styled.button key={c} type="button" role="radio" aria-checked={color === c} aria-label={c} onClick={() => setColor(c)} w="32px" h="32px" borderRadius="pill" cursor="pointer" borderWidth="0"
              style={{ background: c, boxShadow: color === c ? '0 0 0 2px var(--canvas), 0 0 0 4px ' + c : 'none' }} />
          ))}
        </styled.div>
      </Field>
      <Field label={t('routine.notes')}><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} rows={3} /></Field>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={save} disabled={busy}>{t('finance.save')}</Button>
        {project && <Button variant="outline" icon={<Archive size={20} weight="light" aria-hidden />} onClick={archive}>{project.archivedOn ? t('routine.projects.unarchive') : t('routine.projects.archive')}</Button>}
        {project && <Button variant="outline" icon={<Trash size={20} weight="light" aria-hidden />} onClick={remove}>{t('finance.delete')}</Button>}
      </ButtonRow>
    </styled.div>
  )
}
