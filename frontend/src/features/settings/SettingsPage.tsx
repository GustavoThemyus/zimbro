import { useEffect, useState, type ReactNode } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { useAuth } from '../../app/AuthContext'
import { api } from '../../lib/api'
import type { Gamification } from '../../lib/types'
import { Bell, CalendarDots, SpeakerHigh, Camera, CaretLeft, Clock, CurrencyCircleDollar, FloppyDisk, ListChecks, Palette, Scales, Sparkle, Trash, UserCircle, type Icon } from '@phosphor-icons/react'
import { Button, ButtonRow, Card, Display, Eyebrow, Field, Input, Toggle } from '../../components/ui'
import { UserAvatar } from '../../components/UserAvatar'
import { PhotoCropper } from './PhotoCropper'
import { PushToggle } from '../closing/PushToggle'
import { QuestionsEditor } from '../closing/QuestionsEditor'
import { AppearanceSection, CurrenciesSection, TimeSection, Hint } from './sections'
import { MonthRuleSection } from '../finance/MonthRule'
import { FeedbackSection } from './FeedbackSection'

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <Card>
      <Eyebrow mb="4">{title}</Eyebrow>
      {hint && <Hint>{hint}</Hint>}
      <styled.div mt={hint ? '4' : '0'}>{children}</styled.div>
    </Card>
  )
}

function ProfileSection() {
  const { t } = useTranslation()
  const { me, photoUrl, saveName, uploadPhoto, removePhoto } = useAuth()
  const [name, setName] = useState(me!.displayName)
  const [open, setOpen] = useState(false)
  const dirty = name.trim() !== me!.displayName && name.trim().length > 0
  return (
    <Section title={t('settings.profile')}>
      <styled.div display="flex" alignItems="center" gap="4" mb="5">
        <UserAvatar name={me!.displayName} src={photoUrl} size={72} />
        <ButtonRow flex="1">
          <Button variant="outline" icon={<Camera size={20} weight="light" aria-hidden />} onClick={() => setOpen(true)}>{t('settings.changePhoto')}</Button>
          {photoUrl && <Button variant="outline" icon={<Trash size={20} weight="light" aria-hidden />} onClick={() => void removePhoto()}>{t('settings.removePhoto')}</Button>}
        </ButtonRow>
      </styled.div>
      <Field label={t('settings.displayName')}>
        <styled.div display="flex" gap="2">
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          <Button variant="outline" icon={<FloppyDisk size={20} weight="light" aria-hidden />} disabled={!dirty} onClick={() => void saveName(name.trim())}>{t('common.save')}</Button>
        </styled.div>
      </Field>
      <styled.p mt="3" fontSize="13px" color="faint">{me!.email}</styled.p>
      <PhotoCropper open={open} onClose={() => setOpen(false)} onSave={uploadPhoto} />
    </Section>
  )
}

function AiSection() {
  const { t } = useTranslation()
  const { me, saveSettings } = useAuth()
  const s = me!.settings
  return (
    <Section title={t('settings.ai')} hint={t('settings.aiHelp')}>
      <styled.div display="flex" flexDirection="column">
        <Toggle label={t('settings.aiFinance')} checked={s.aiFinance} onChange={(v) => void saveSettings({ aiFinance: v })} />
        <Toggle label={t('settings.aiRoutine')} checked={s.aiRoutine} onChange={(v) => void saveSettings({ aiRoutine: v })} />
        <Toggle label={t('settings.aiTraining')} checked={s.aiTraining} onChange={(v) => void saveSettings({ aiTraining: v })} />
        <Toggle label={t('settings.aiFood')} checked={s.aiFood} onChange={(v) => void saveSettings({ aiFood: v })} />
        <Toggle label={t('settings.aiClosing')} checked={s.aiClosing} onChange={(v) => void saveSettings({ aiClosing: v })} />
      </styled.div>
    </Section>
  )
}

function RulesSection() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const { data } = useQuery({ queryKey: ['gamification'], queryFn: () => api<Gamification>('/api/gamification') })
  const [rules, setRules] = useState({ graceDays: 2, penaltyBase: 3, penaltyDailyCap: 10, tokenFloor: 0 })
  useEffect(() => { if (data) setRules(data.rules) }, [data])
  const save = async () => {
    await api('/api/gamification/rules', { method: 'PUT', json: rules })
    await qc.invalidateQueries({ queryKey: ['gamification'] })
  }
  const num = (key: keyof typeof rules) => (
    <Input type="number" inputMode="numeric" min={0} value={rules[key]}
      onChange={(e) => setRules({ ...rules, [key]: Math.max(0, Number(e.target.value) || 0) })} />
  )
  return (
    <Section title={t('settings.gamification')} hint={t('settings.gamificationHelp')}>
      <styled.div display="grid" gridTemplateColumns={{ base: '1fr', sm: '1fr 1fr' }} gap="4">
        <Field label={t('settings.graceDays')}>{num('graceDays')}</Field>
        <Field label={t('settings.penaltyBase')}>{num('penaltyBase')}</Field>
        <Field label={t('settings.penaltyCap')}>{num('penaltyDailyCap')}</Field>
        <Field label={t('settings.tokenFloor')}>{num('tokenFloor')}</Field>
      </styled.div>
      <Button mt="5" variant="outline" icon={<FloppyDisk size={20} weight="light" aria-hidden />} onClick={() => void save()}>{t('common.save')}</Button>
    </Section>
  )
}

type SectionDef = { id: string; icon: Icon; label: string; node: ReactNode }

export function useSections(): SectionDef[] {
  const { t } = useTranslation()
  return [
    { id: 'perfil', icon: UserCircle, label: t('settings.profile'), node: <ProfileSection /> },
    { id: 'aparencia', icon: Palette, label: t('settings.appearance'), node: <Section title={t('settings.appearance')}><AppearanceSection /></Section> },
    { id: 'som-e-vibracao', icon: SpeakerHigh, label: t('feedback.title'), node: <Section title={t('feedback.title')} hint={t('feedback.hint')}><FeedbackSection /></Section> },
    { id: 'moedas', icon: CurrencyCircleDollar, label: t('settings.currencies'), node: <Section title={t('settings.currencies')}><CurrenciesSection /></Section> },
    { id: 'mes-financeiro', icon: CalendarDots, label: t('finance.monthRule.title'), node: <Section title={t('finance.monthRule.title')} hint={t('finance.monthRule.hint')}><MonthRuleSection /></Section> },
    { id: 'horarios', icon: Clock, label: t('settings.time'), node: <Section title={t('settings.time')}><TimeSection /></Section> },
    { id: 'perguntas', icon: ListChecks, label: t('closing.editor.title'), node: <Section title={t('closing.editor.title')}><QuestionsEditor /></Section> },
    { id: 'notificacoes', icon: Bell, label: t('closing.push.title'), node: <Section title={t('closing.push.title')}><PushToggle /></Section> },
    { id: 'ia', icon: Sparkle, label: t('settings.ai'), node: <AiSection /> },
    { id: 'regras', icon: Scales, label: t('settings.gamification'), node: <RulesSection /> },
  ]
}

/** One settings section on its own page (reached from the "Mais" menu tiles). */
export function SettingsPage() {
  const { t } = useTranslation()
  const { section } = useParams()
  const sections = useSections()
  const current = sections.find((x) => x.id === section)
  if (!current) return <Navigate to="/mais" replace />
  return (
    <styled.div display="flex" flexDirection="column" gap="4" w="full" maxW="720px" mx={{ lg: 'auto' }}>
      <Link to="/mais" style={{ textDecoration: 'none', width: 'fit-content' }}>
        <Button variant="outline" borderRadius="pill" icon={<CaretLeft size={20} weight="light" aria-hidden />}>{t('nav.more')}</Button>
      </Link>
      <Display>{current.label}</Display>
      {current.node}
    </styled.div>
  )
}
