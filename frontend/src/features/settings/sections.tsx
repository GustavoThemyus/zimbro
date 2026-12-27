import { Translate } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { NavHint } from '../../components/NavHint'
import { useAuth } from '../../app/AuthContext'
import { ACCENTS, type Accent, type BaseAccent, type Settings, CURRENCIES, EXTRA_ACCENTS, WORK_AREAS, type AppIcon, type Language, type Theme, type WorkArea } from '../../lib/types'
import { useLook } from '../look/useLook'
import { CurrencyIcon } from '../../components/CurrencyIcon'
import { Chip, Segmented, Field, IconSelect, Input, Muted, NativeSelect, Toggle } from '../../components/ui'
import { useShop } from '../../lib/progress'
import { Lock } from '@phosphor-icons/react'
import { useNavigate } from 'react-router-dom'

/** Each theme with a small two-tone swatch: its ground and its glow. */
const THEME_OPTIONS: { value: Theme; swatch: string }[] = [
  { value: 'system', swatch: 'linear-gradient(135deg, #f6f4f2 50%, #101010 50%)' },
  { value: 'light', swatch: 'radial-gradient(circle at 30% 30%, #f3d9c9, #f6f4f2 70%)' },
  { value: 'dark', swatch: 'radial-gradient(circle at 30% 30%, #4a2a18, #101010 70%)' },
]

export function AppearanceSection() {
  const { t } = useTranslation()
  const { me, saveSettings } = useAuth()
  const s = me!.settings
  const shop = useShop()
  const navigate = useNavigate()
  const owned = (v: string) => !!shop.data?.items.find((i) => i.code === `ACCENT_${v.toUpperCase()}` && i.owned)
  const { look, save } = useLook()
  return (
    <styled.div display="flex" flexDirection="column" gap="5">
      <Field group label={t('settings.theme')}>
        <styled.div role="radiogroup" aria-label={t('settings.theme')} display="flex" flexWrap="wrap" gap="2">
          {THEME_OPTIONS.map((o) => (
            <Chip key={o.value} mark="radio" role="radio" aria-checked={s.theme === o.value} active={s.theme === o.value} onClick={() => void saveSettings({ theme: o.value })}>
              <styled.span display="inline-flex" alignItems="center" gap="2">
                <span aria-hidden className="theme-swatch" style={{ background: o.swatch }} />
                {t(`settings.themes.${o.value}`)}
              </styled.span>
            </Chip>
          ))}
        </styled.div>
        <styled.div mt="3">
          <Toggle label={t('settings.themePure')} checked={s.themePure} onChange={(v) => void saveSettings({ themePure: v })} />
          <Muted fontSize="12px" mt="1" px="4">{t('settings.themePureHint')}</Muted>
        </styled.div>
        <NavHint to="/conquistas?aba=loja&cat=PALETTE">{t('hints.palettes')}</NavHint>
      </Field>
      <Field group label={t('settings.language')}>
        <Segmented<Language> label={t('settings.language')} value={s.language} onChange={(language) => void saveSettings({ language })}
          options={[{ value: 'pt-BR', label: 'Português', icon: <Translate size={20} weight="light" aria-hidden /> }, { value: 'en', label: 'English', icon: <Translate size={20} weight="light" aria-hidden /> }]} />
      </Field>
      <Field group label={t('settings.accent')}>
        <styled.div role="radiogroup" aria-label={t('settings.accent')} display="grid" gridTemplateColumns={{ base: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' }} gap="2">
          {ACCENTS.map((a) => (
            <Chip key={a.value} w="full" justifyContent="flex-start" mark="radio" dotColor={a.dark} role="radio" aria-checked={s.accent === a.value} active={s.accent === a.value} onClick={() => void saveSettings(pickMain(s, a.value))}>
              {t(`settings.accentNames.${a.value}`)}
            </Chip>
          ))}
          {EXTRA_ACCENTS.map((a) => owned(a.value) ? (
            <Chip key={a.value} w="full" justifyContent="flex-start" mark="radio" dotColor={a.dark} role="radio" aria-checked={s.accent === a.value} active={s.accent === a.value} onClick={() => void saveSettings(pickMain(s, a.value))}>
              {t(`settings.accentNames.${a.value}`)}
            </Chip>
          ) : (
            // not bought yet: shows the colour and a lock, and opens the shop on the accents
            <Chip key={a.value} w="full" justifyContent="flex-start" mark={false} onClick={() => navigate('/conquistas?aba=loja&cat=ACCENT')} aria-label={`${t(`settings.accentNames.${a.value}`)}: ${t('progress.tabs.shop')}`}>
              <styled.span display="flex" alignItems="center" gap="2" opacity=".75" flex="1" minW="0">
                <span aria-hidden style={{ width: 20, height: 20, display: 'grid', placeItems: 'center', flexShrink: 0 }}><span style={{ width: 12, height: 12, borderRadius: 999, background: a.dark }} /></span>
                <styled.span truncate>{t(`settings.accentNames.${a.value}`)}</styled.span>
                <Lock size={14} weight="light" aria-hidden style={{ marginLeft: 'auto', flexShrink: 0 }} />
              </styled.span>
            </Chip>
          ))}
        </styled.div>
        <NavHint to="/conquistas?aba=loja&cat=ACCENT">{t('hints.accents')}</NavHint>
        <AccentMix />
      </Field>
      <Field label={t('look.area')} hint={t('look.areaHint')}>
        <NativeSelect value={look.area ?? ''} aria-label={t('look.area')} onChange={(e) => void save({ area: (e.target.value || null) as WorkArea | null })}>
          <option value="">{t('look.areaNone')}</option>
          {WORK_AREAS.map((a) => <option key={a} value={a}>{t(`look.areas.${a}`)}</option>)}
        </NativeSelect>
      </Field>
      {look.background && <Toggle label={t('look.showBackground')} checked={look.backgroundOn} onChange={(v) => void save({ backgroundOn: v })} />}
      <Field group label={t('settings.appIcon')} hint={t('settings.appIconHelp')}>
        <Segmented<AppIcon> label={t('settings.appIcon')} value={s.appIcon} onChange={(appIcon) => void saveSettings({ appIcon })}
          options={[
            { value: 'light', label: t('settings.iconLight'), icon: <img src="/brand/icon-light-192.png" alt="" width={28} height={28} style={{ borderRadius: 6 }} /> },
            { value: 'dark', label: t('settings.iconDark'), icon: <img src="/brand/icon-dark-192.png" alt="" width={28} height={28} style={{ borderRadius: 6 }} /> },
          ]} />
      </Field>
    </styled.div>
  )
}

export function CurrenciesSection() {
  const { t } = useTranslation()
  const { me, saveSettings } = useAuth()
  const s = me!.settings
  const toggle = (code: string) => {
    if (code === s.primaryCurrency) return
    const next = s.visibleCurrencies.includes(code) ? s.visibleCurrencies.filter((c) => c !== code) : [...s.visibleCurrencies, code]
    void saveSettings({ visibleCurrencies: next })
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="5">
      <Field group label={t('settings.primaryCurrency')}>
        <IconSelect label={t('settings.primaryCurrency')} value={s.primaryCurrency} onChange={(primaryCurrency) => void saveSettings({ primaryCurrency })}
          options={CURRENCIES.map((c) => ({ value: c.code, label: c.code, icon: <CurrencyIcon code={c.code} size={24} /> }))} />
      </Field>
      <Field group label={t('settings.visibleCurrencies')}>
        <styled.div display="flex" flexWrap="wrap" gap="2">
          {CURRENCIES.map((c) => (
            <Chip key={c.code} ball active={s.visibleCurrencies.includes(c.code)} onClick={() => toggle(c.code)}><CurrencyIcon code={c.code} size={20} />{c.code}</Chip>
          ))}
        </styled.div>
      </Field>
    </styled.div>
  )
}

const zones: string[] = (() => {
  try { return (Intl as unknown as { supportedValuesOf(k: string): string[] }).supportedValuesOf('timeZone') } catch { return ['America/Sao_Paulo', 'UTC'] }
})()

export function TimeSection() {
  const { t } = useTranslation()
  const { me, saveSettings } = useAuth()
  const s = me!.settings
  const zoneList = zones.includes(s.timezone) ? zones : [s.timezone, ...zones]
  return (
    <styled.div display="flex" flexDirection="column" gap="5">
      <Field label={t('settings.timezone')}>
        <NativeSelect value={s.timezone} onChange={(e) => void saveSettings({ timezone: e.target.value })}>
          {zoneList.map((z) => <option key={z} value={z}>{z}</option>)}
        </NativeSelect>
      </Field>
      <styled.div display="grid" gridTemplateColumns="1fr 1fr" gap="4">
        <Field label={t('settings.dayStart')}>
          <Input type="time" value={s.dayStartTime.slice(0, 5)} onChange={(e) => e.target.value && void saveSettings({ dayStartTime: e.target.value })} />
        </Field>
        <Field label={t('settings.closingTime')}>
          <Input type="time" value={s.closingTime.slice(0, 5)} onChange={(e) => e.target.value && void saveSettings({ closingTime: e.target.value })} />
        </Field>
      </styled.div>
    </styled.div>
  )
}

export function Hint({ children }: { children: string }) {
  return <Muted>{children}</Muted>
}

const FREE = ACCENTS.map((a) => a.value)
/** Picking the main accent with three colours on: a shop colour turns the three off; a colour used by another area swaps places with it. */
function pickMain(s: Settings, accent: Accent): Partial<Settings> {
  if (!s.accent2 || !s.accent3) return { accent }
  if (!(FREE as string[]).includes(accent)) return { accent, accent2: null, accent3: null }
  const old = s.accent as BaseAccent
  if (s.accent2 === accent) return { accent, accent2: old }
  if (s.accent3 === accent) return { accent, accent3: old }
  return { accent }
}
/** Three accents by area: one row per area, the four free colours in each, a colour used in another row is taken. */
function AccentMix() {
  const { t } = useTranslation()
  const { me, saveSettings } = useAuth()
  const s = me!.settings
  const on = !!(s.accent2 && s.accent3)
  const turnOn = (v: boolean) => {
    if (!v) { void saveSettings({ accent2: null, accent3: null }); return }
    // a shop colour can't be one of the three: the main one falls back to orange, the others take the next free ones
    const main = (FREE as string[]).includes(s.accent) ? (s.accent as BaseAccent) : 'orange'
    const rest = FREE.filter((c) => c !== main)
    void saveSettings({ accent: main, accent2: rest[0], accent3: rest[1] })
  }
  const slots = [
    { key: 'accent', label: t('settings.accentMix.main'), value: s.accent },
    { key: 'accent2', label: t('settings.accentMix.body'), value: s.accent2 },
    { key: 'accent3', label: t('settings.accentMix.finance'), value: s.accent3 },
  ] as const
  return (
    <styled.div mt="4">
      <Toggle label={t('settings.accentMix.toggle')} checked={on} onChange={turnOn} />
      <Muted fontSize="12px" mt="1" px="4">{t('settings.accentMix.hint')}</Muted>
      {on && (
        <styled.div mt="3" display="grid" gap="3">
          {slots.map((slot) => (
            <styled.div key={slot.key}>
              <styled.p id={`mix-${slot.key}`} fontSize="13px" color="muted" mb="1.5">{slot.label}</styled.p>
              <styled.div role="radiogroup" aria-labelledby={`mix-${slot.key}`} display="grid" gridTemplateColumns={{ base: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' }} gap="2">
                {ACCENTS.map((a) => {
                  const taken = slots.some((o) => o.key !== slot.key && o.value === a.value)
                  const active = slot.value === a.value
                  return (
                    <Chip key={a.value} w="full" justifyContent="flex-start" mark="radio" dotColor={a.dark} role="radio" aria-checked={active} active={active} disabled={taken}
                      title={taken ? t('settings.accentMix.taken') : undefined} onClick={() => { if (!taken && !active) void saveSettings({ [slot.key]: a.value }) }}>
                      {t(`settings.accentNames.${a.value}`)}
                    </Chip>
                  )
                })}
              </styled.div>
            </styled.div>
          ))}
        </styled.div>
      )}
    </styled.div>
  )
}
