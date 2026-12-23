import { ark } from '@ark-ui/react/factory'
import { Dialog } from '@ark-ui/react/dialog'
import { Portal } from '@ark-ui/react/portal'
import { Select as ArkSelect, createListCollection } from '@ark-ui/react/select'
import { CaretDown, Check, Eye, EyeSlash } from '@phosphor-icons/react'
import { useState, type ComponentProps, type ReactNode } from 'react'
import { css, cx } from 'styled-system/css'
import { styled } from 'styled-system/jsx'
import { button, dialog, input, select as selectRecipe } from 'styled-system/recipes'

/* ---------- Buttons: `solid` is filled with the accent (one per screen), `outline` has a hairline that lights up, `ghost` is accent text. ---------- */
const StyledButton = styled(ark.button, button)
export function Button({ variant, className, icon, children, ...props }: ComponentProps<typeof StyledButton> & { icon?: ReactNode }) {
  const solid = variant === 'solid'
  const outline = variant === 'outline'
  return (
    <StyledButton
      variant={solid ? undefined : variant}
      className={cx(solid && 'btn-solid', outline && 'edge-chip btn-outline', variant === 'ghost' && 'btn-ghost', className)}
      borderRadius={solid ? 'pill' : 'control'} fontWeight={solid ? '500' : '400'} minH="44px" px={solid ? '6' : '4'} letterSpacing="-0.01em"
      display="inline-flex" alignItems="center" justifyContent="center" gap="2"
      {...(outline ? { borderWidth: '0', bg: 'transparent' } : solid ? { borderWidth: '0', cursor: 'pointer', position: 'relative' } : {})}
      {...props}
    >
      {icon}{children}
    </StyledButton>
  )
}

/** Buttons side by side: same height and equal width. Wraps to a column on very narrow screens. */
export function ButtonRow({ children, ...rest }: ComponentProps<typeof styled.div>) {
  return (
    <styled.div display="grid" gap="2" alignItems="stretch" gridTemplateColumns="repeat(auto-fit, minmax(140px, 1fr))" {...rest}>
      {children}
    </styled.div>
  )
}

/* ---------- Inputs ---------- */
const StyledInput = styled(ark.input, input)
export function Input(props: ComponentProps<typeof StyledInput>) {
  return <StyledInput className={cx('edge-field', props.className)} borderRadius="control" minH="44px" px="4" bg="surface.panel" borderWidth="0" {...props} />
}

/** Password field with a show/hide eye button. */
export function PasswordInput({ showLabel, hideLabel, ...props }: ComponentProps<typeof StyledInput> & { showLabel: string; hideLabel: string }) {
  const [shown, setShown] = useState(false)
  return (
    <styled.div position="relative">
      <Input {...props} type={shown ? 'text' : 'password'} pr="12" />
      <styled.button type="button" onClick={() => setShown((v) => !v)} aria-label={shown ? hideLabel : showLabel} aria-pressed={shown}
        position="absolute" top="0" right="0" h="full" w="44px" display="inline-flex" alignItems="center" justifyContent="center"
        bg="transparent" borderWidth="0" cursor="pointer" color="muted" borderRadius="control" _hover={{ color: 'gray.default' }}>
        {shown ? <EyeSlash size={20} weight="light" aria-hidden /> : <Eye size={20} weight="light" aria-hidden />}
      </styled.button>
    </styled.div>
  )
}

export function NativeSelect(props: ComponentProps<typeof ark.select>) {
  return (
    <styled.select className="edge-field" minH="44px" px="3" borderRadius="control" borderWidth="0" bg="surface.panel"
      color="gray.12" fontSize="sm" width="full" {...(props as object)} />
  )
}

export interface Option { value: string; label: string; icon?: ReactNode }

/** Ark UI select with an icon per option (used for currencies). */
export function IconSelect({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: Option[]; label: string }) {
  const c = selectRecipe()
  const collection = createListCollection({ items: options })
  const current = options.find((o) => o.value === value)
  return (
    <ArkSelect.Root collection={collection} value={[value]} onValueChange={(d) => d.value[0] && onChange(d.value[0])} positioning={{ sameWidth: true }}
      className={cx(c.root, css({ width: 'full' }))}>
      <ArkSelect.Label className={css({ srOnly: true })}>{label}</ArkSelect.Label>
      <ArkSelect.Control className={c.control}>
        <ArkSelect.Trigger className={cx(c.trigger, cx('edge-field', css({ minH: '44px', borderRadius: 'control', bg: 'surface.panel', borderWidth: '0', justifyContent: 'space-between', gap: '3' })))}>
          <styled.span display="inline-flex" alignItems="center" gap="3">{current?.icon}<span>{current?.label}</span></styled.span>
          <CaretDown size={16} weight="light" aria-hidden />
        </ArkSelect.Trigger>
      </ArkSelect.Control>
      <Portal>
        <ArkSelect.Positioner className={c.positioner}>
          <ArkSelect.Content className={cx(c.content, 'edge-sheet', css({ borderWidth: '0', borderRadius: 'card', p: '1' }))}>
            {options.map((o) => (
              <ArkSelect.Item key={o.value} item={o} className={cx(c.item, css({ minH: '44px', borderRadius: 'control', gap: '3', justifyContent: 'space-between' }))}>
                <styled.span display="inline-flex" alignItems="center" gap="3">{o.icon}<ArkSelect.ItemText>{o.label}</ArkSelect.ItemText></styled.span>
                <ArkSelect.ItemIndicator><Check size={16} weight="light" aria-hidden /></ArkSelect.ItemIndicator>
              </ArkSelect.Item>
            ))}
          </ArkSelect.Content>
        </ArkSelect.Positioner>
      </Portal>
      <ArkSelect.HiddenSelect />
    </ArkSelect.Root>
  )
}

/* ---------- Empty state: dashed frame, thin icon, one sentence on what to do, optional action ---------- */
export function EmptyState({ icon: Icon, children, action }: { icon?: React.ElementType; children: ReactNode; action?: ReactNode }) {
  return (
    <styled.div className="edge-dashed" borderRadius="control" p="4" display="flex" alignItems="center" gap="3" flexWrap="wrap">
      {Icon && <Icon size={20} weight="light" aria-hidden style={{ color: 'var(--colors-muted)', flexShrink: 0 }} />}
      <styled.p flex="1" minW="180px" fontSize="13px" lineHeight="1.5" color="muted">{children}</styled.p>
      {action}
    </styled.div>
  )
}

/* ---------- Layout atoms ---------- */
export function Card({ children, hero, hot, dashed, ...rest }: { hero?: boolean; hot?: boolean; dashed?: boolean } & ComponentProps<typeof styled.div>) {
  return (
    <styled.div className={cx(dashed ? 'edge-dashed' : 'edge', hot && 'edge-hot', hero && 'edge-hero')} bg="surface.card"
      borderWidth="0" borderRadius="card" p={{ base: '4', md: '6' }} {...rest}>
      {children}
    </styled.div>
  )
}

/** Mono 12px uppercase: the "instrument" voice of Factory. */
export function Eyebrow({ children, dash, ...rest }: { dash?: boolean } & ComponentProps<typeof styled.p>) {
  return (
    <styled.p className={dash ? 'eyebrow-dash' : undefined} fontFamily="mono" fontSize="12px" lineHeight="1" letterSpacing="0.06em" textTransform="uppercase" color="gray.11" fontWeight="500" {...rest}>
      {children}
    </styled.p>
  )
}

/** Page title: Geist 400, tight tracking. */
export function Display({ children, size = 'md', ...rest }: { children: ReactNode; size?: 'md' | 'lg' } & ComponentProps<typeof styled.h1>) {
  return (
    <styled.h1 fontWeight="400" lineHeight="1.1" color="gray.default" letterSpacing={size === 'lg' ? '-0.025em' : '-0.03em'}
      fontSize={size === 'lg' ? { base: '36px', md: '44px' } : { base: '28px', md: '36px' }} {...rest}>
      {children}
    </styled.h1>
  )
}

/** Playfair is reserved for the home greeting and key numbers. */
export function Greeting({ children, ...rest }: ComponentProps<typeof styled.h1>) {
  return (
    <styled.h1 fontFamily="display" fontWeight="400" lineHeight="1.1" letterSpacing="0.005em" color="gray.default"
      fontSize={{ base: '36px', md: '44px' }} {...rest}>
      {children}
    </styled.h1>
  )
}

export function Muted({ children, ...rest }: ComponentProps<typeof styled.p>) {
  return <styled.p color="muted" fontSize="sm" lineHeight="1.5" {...rest}>{children}</styled.p>
}

export function Stat({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div>
      <styled.p fontFamily="display" fontSize="36px" lineHeight="1.05" letterSpacing="0.005em" color="gray.default" fontVariantNumeric="tabular-nums">{value}</styled.p>
      <styled.p mt="1.5" fontSize="13px" color="muted">{label}</styled.p>
    </div>
  )
}

/** Thin-stroke icon in a hairline square; `color` tints it with a module colour. */
export function IconRing({ icon: Icon, size = 40, color }: { icon: React.ElementType; size?: number; color?: string }) {
  return (
    <styled.span className="edge-quiet" display="inline-flex" alignItems="center" justifyContent="center" flexShrink="0" borderRadius="control" color="gray.11"
      style={{ width: size, height: size, ...(color ? { color, background: `color-mix(in srgb, ${color} 16%, transparent)` } : {}) }}>
      <Icon size={Math.round(size * 0.5)} weight="light" aria-hidden />
    </styled.span>
  )
}

export function Chip({ children, active, ball, ...rest }: { active?: boolean; ball?: boolean } & ComponentProps<typeof styled.button>) {
  return (
    <styled.button type="button" className={cx('edge-chip', active && !ball && 'chip-on')} borderRadius="chip" borderWidth="0" px="3" minH="44px" minW="44px" fontSize="13px" cursor="pointer"
      display="inline-flex" alignItems="center" justifyContent="center" gap="2"
      color={active ? 'gray.default' : 'muted'} bg={active ? 'surface.panel' : 'transparent'}
      aria-pressed={!!active} {...rest}>
      {ball && <CheckBall checked={!!active} size={20} />}
      {children}
    </styled.button>
  )
}

/** Progress bar with ruler ticks every 10%. Colour is meaning: green = fine, amber = close to the limit, orange = over. `color` overrides with a module colour. */
export function ProgressBar({ value, label, tone = 'positive', color }: { value: number; label: string; tone?: 'positive' | 'warning' | 'negative'; color?: string }) {
  const pct = Math.max(0, Math.min(100, value))
  return (
    <styled.div role="progressbar" aria-label={label} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}
      className="ruler" position="relative" h="6px" borderRadius="pill" bg="gray.4" overflow="hidden">
      <styled.div h="full" bg={color ? undefined : tone} borderRadius="pill" style={{ width: `${pct}%`, transition: 'width .5s cubic-bezier(0.4,0,0.2,1)', ...(color ? { background: color } : {}) }} />
    </styled.div>
  )
}

export function Badge({ tone = 'muted', children, pulse }: { tone?: 'muted' | 'positive' | 'negative'; children: ReactNode; pulse?: boolean }) {
  return (
    <styled.span className="edge-quiet" display="inline-flex" alignItems="center" gap="2" borderRadius="chip" borderWidth="0" px="2.5" minH="26px"
      fontSize="13px" fontWeight="500" fontVariantNumeric="tabular-nums" color={tone === 'muted' ? 'gray.11' : tone}
      style={tone === 'muted' ? undefined : { background: `color-mix(in srgb, var(--colors-${tone}) 12%, transparent)` }}>
      {pulse && <span className="pulse" />}{children}
    </styled.span>
  )
}

/** `group`: the children are buttons/chips, not one input. A <label> there would pass :hover and clicks to the first button. */
export function Field({ label, hint, children, group }: { label: string; hint?: string; children: ReactNode; group?: boolean }) {
  return (
    <styled.label as={group ? 'div' : 'label'} role={group ? 'group' : undefined} aria-label={group ? label : undefined} display="flex" flexDirection="column" gap="2">
      <styled.span fontSize="13px" fontWeight="500" color="gray.11">{label}</styled.span>
      {children}
      {hint && <Muted fontSize="13px">{hint}</Muted>}
    </styled.label>
  )
}

/** Empty ball that fills green with a soft glow when checked. Use as the one "done / selected" mark everywhere. */
export function CheckBall({ checked, size = 24, ...rest }: { checked: boolean; size?: 20 | 24 | 32 | 44 } & Omit<ComponentProps<'span'>, 'children'>) {
  return (
    <span className="check-ball" data-checked={checked ? 'true' : 'false'} aria-hidden style={{ width: size, height: size }} {...rest}>
      <Check size={Math.round(size * 0.58)} weight="bold" />
    </span>
  )
}

/** On/off row: label on the left, check ball on the right (replaces the sliding switch). */
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <styled.button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="edge-chip"
      display="flex" alignItems="center" justifyContent="space-between" gap="3" w="full" minH="48px" px="4" borderRadius="control" borderWidth="0" bg="transparent" color="inherit" cursor="pointer" textAlign="left">
      <styled.span flex="1" fontSize="sm">{label}</styled.span>
      <CheckBall checked={checked} size={24} />
    </styled.button>
  )
}

/** Segmented control: rounded track, equal-width options, glass indicator that slides to the active one. */
export function Segmented<T extends string>({ value, onChange, options, label }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: ReactNode }[]; label: string
}) {
  const n = options.length
  const idx = Math.max(0, options.findIndex((o) => o.value === value))
  return (
    <styled.div role="radiogroup" aria-label={label} position="relative" display="grid" p="1" borderRadius="14px" bg="surface.panel"
      style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
      <styled.span aria-hidden className="seg-ind" position="absolute" top="1" bottom="1" left="1" borderRadius="10px" pointerEvents="none"
        style={{ width: `calc((100% - 8px) / ${n})`, transform: `translateX(${idx * 100}%)`, transition: 'transform .2s cubic-bezier(0.4,0,0.2,1)' }} />
      {options.map((o) => (
        <styled.button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          position="relative" display="inline-flex" alignItems="center" justifyContent="center" gap="2" minH="40px" px="3" fontSize="13px" cursor="pointer"
          bg="transparent" borderWidth="0" borderRadius="10px" outline="none" _focusVisible={{ outline: '1px solid var(--focus)' }} color={value === o.value ? 'gray.default' : 'muted'} transition="color .15s">
          {o.icon}{o.label}
        </styled.button>
      ))}
    </styled.div>
  )
}

export function ChoiceGroup<T extends string>({ value, onChange, options, label, ball = true }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: ReactNode }[]; label: string; ball?: boolean
}) {
  return (
    <styled.div role="radiogroup" aria-label={label} display="flex" flexWrap="wrap" gap="2">
      {options.map((o) => (
        <Chip key={o.value} ball={ball} role="radio" aria-checked={value === o.value} active={value === o.value} onClick={() => onChange(o.value)}>
          {o.icon}{o.label}
        </Chip>
      ))}
    </styled.div>
  )
}

/* ---------- Sheet: modal on desktop, bottom sheet on mobile. No shadow; border + scrim. ---------- */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const c = dialog()
  return (
    <Dialog.Root open={open} onOpenChange={(d) => { if (!d.open) onClose() }} lazyMount unmountOnExit>
      <Portal>
        <Dialog.Backdrop className={cx(c.backdrop, css({ bg: 'blackAlpha.700' }))} />
        <Dialog.Positioner className={cx(c.positioner, css({ alignItems: { base: 'flex-end', md: 'center' }, p: { base: '0', md: '4' } }))}>
          <Dialog.Content className={cx(c.content, 'edge-sheet', css({
            borderWidth: '0',
            borderRadius: { base: '28px 28px 0 0', md: '28px' }, width: 'full', maxW: { base: 'full', md: '440px' },
            maxH: '92dvh', overflowY: 'auto', p: '5', pb: 'calc(20px + env(safe-area-inset-bottom))',
          }))}>
            <Dialog.Title className={css({ fontSize: '28px', fontWeight: 400, letterSpacing: '-0.03em', mb: '4', color: 'gray.default' })}>{title}</Dialog.Title>
            {children}
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}
