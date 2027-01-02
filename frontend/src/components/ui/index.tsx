import { ark } from '@ark-ui/react/factory'
import { Dialog } from '@ark-ui/react/dialog'
import { Portal } from '@ark-ui/react/portal'
import { Select as ArkSelect, createListCollection } from '@ark-ui/react/select'
import { CaretDown, CaretRight, Check, Eye, EyeSlash, PencilSimpleLine, X } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Children, isValidElement, lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react'
import { css, cx } from 'styled-system/css'
import { styled } from 'styled-system/jsx'
import { button, dialog, input, select as selectRecipe } from 'styled-system/recipes'

/* ---------- Buttons: `solid` is filled with the accent (one per screen), `outline` has a hairline that lights up, `ghost` is accent text,
   `quiet` is a secondary action in normal text colour (edit, delete) that lights up like a list row (.edge-row: edge, glow, faint fill). ---------- */
const StyledButton = styled(ark.button, button)
type ButtonProps = Omit<ComponentProps<typeof StyledButton>, 'variant'> & { variant?: ComponentProps<typeof StyledButton>['variant'] | 'quiet'; icon?: ReactNode }
export function Button({ variant, className, icon, children, ...props }: ButtonProps) {
  const solid = variant === 'solid'
  const outline = variant === 'outline'
  const quiet = variant === 'quiet'
  return (
    <StyledButton
      variant={solid ? undefined : quiet ? 'ghost' : variant}
      className={cx(solid && 'btn-solid', outline && 'edge-chip btn-outline', variant === 'ghost' && 'btn-ghost', quiet && 'edge-row btn-quiet', className)}
      borderRadius={solid ? 'pill' : 'control'} fontWeight={solid ? '500' : '400'} minH="44px" px={solid ? '6' : '4'} letterSpacing="-0.01em"
      display="inline-flex" alignItems="center" justifyContent="center" gap="2"
      {...(outline ? { borderWidth: '0', bg: 'transparent' } : solid ? { borderWidth: '0', cursor: 'pointer', position: 'relative' } : {})}
      {...props}
    >
      {icon}{children}
    </StyledButton>
  )
}

/**
 * The one edit button: a pencil in a round ghost button (accent on hover). Items never open their editor by being tapped;
 * this is the way in. `label` names what it edits ("Editar: Netflix"); with `text` the word shows beside the pencil.
 */
export function EditButton({ label, text, size = 44, onClick, className, ...rest }: { label: string; text?: string; size?: number; onClick: () => void } & Omit<ComponentProps<'button'>, 'onClick' | 'children'>) {
  return (
    <button type="button" aria-label={text ? undefined : label} onClick={(e) => { e.stopPropagation(); onClick() }}
      className={cx('icon-ghost edit-btn', text && 'edit-btn-text', className)} style={text ? undefined : { width: size, height: size }} {...rest}>
      <PencilSimpleLine size={size >= 40 ? 20 : 18} weight="light" aria-hidden />{text && <span>{text}</span>}
    </button>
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

const StyledTextarea = styled(ark.textarea, input)
/** Long text (a prayer, a note): same look as Input, grows with rows. */
export function Textarea(props: ComponentProps<typeof StyledTextarea>) {
  return <StyledTextarea className={cx('edge-field', props.className)} borderRadius="control" minH="120px" px="4" py="3" bg="surface.panel" borderWidth="0" lineHeight="1.6" resize="vertical" {...props} />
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

interface SelectItem { value: string; label: string; disabled?: boolean }

/** Reads `<option>` children (also inside arrays and fragments) into select items. */
function optionsOf(children: ReactNode): SelectItem[] {
  const out: SelectItem[] = []
  Children.forEach(children, (c) => {
    if (!isValidElement(c)) return
    const p = c.props as { value?: string | number; children?: ReactNode; disabled?: boolean }
    if (c.type === 'option') {
      const text = Children.toArray(p.children).filter((x) => typeof x === 'string' || typeof x === 'number').join('')
      out.push({ value: String(p.value ?? text), label: text, disabled: p.disabled })
    } else if (p.children) out.push(...optionsOf(p.children))
  })
  return out
}

/**
 * The app's own drop-down menu (Ark UI select in the site's look). Same API as a native `<select>`:
 * `<option>` children, `value`, and `onChange` receiving `{ target: { value } }`, so call sites stay as they were.
 */
export function NativeSelect({ value, onChange, children, disabled, ...rest }: {
  value?: string | number
  onChange?: (e: { target: { value: string }; currentTarget: { value: string } }) => void
  children?: ReactNode
  disabled?: boolean
  'aria-label'?: string
}) {
  const c = selectRecipe()
  const items = optionsOf(children)
  const collection = createListCollection({ items, isItemDisabled: (i: SelectItem) => !!i.disabled })
  const v = value === undefined ? '' : String(value)
  const current = items.find((o) => o.value === v)
  return (
    <ArkSelect.Root collection={collection} value={[v]} disabled={disabled} positioning={{ sameWidth: true, gutter: 6 }}
      onValueChange={(d) => { const nv = d.value[0]; if (nv !== undefined) onChange?.({ target: { value: nv }, currentTarget: { value: nv } }) }}
      className={cx(c.root, css({ width: 'full' }))}>
      {rest['aria-label'] && <ArkSelect.Label className={css({ srOnly: true })}>{rest['aria-label']}</ArkSelect.Label>}
      <ArkSelect.Control className={c.control}>
        <ArkSelect.Trigger className={cx(c.trigger, 'edge-field', css({ minH: '44px', px: '4', borderRadius: 'control', bg: 'surface.panel', borderWidth: '0', justifyContent: 'space-between', gap: '3', color: 'gray.12', fontSize: 'sm', cursor: 'pointer', textAlign: 'left' }))}>
          <styled.span truncate>{current?.label ?? ''}</styled.span>
          <ArkSelect.Indicator className="select-caret"><CaretDown size={16} weight="light" aria-hidden /></ArkSelect.Indicator>
        </ArkSelect.Trigger>
      </ArkSelect.Control>
      <Portal>
        <ArkSelect.Positioner className={c.positioner}>
          <ArkSelect.Content className={cx(c.content, 'edge-sheet select-menu', css({ borderWidth: '0', borderRadius: 'card', p: '1', maxH: '320px', overflowY: 'auto' }))}>
            {items.map((o) => (
              <ArkSelect.Item key={o.value} item={o} className={cx(c.item, 'select-item', css({ minH: '44px', borderRadius: 'control', gap: '3', px: '3', justifyContent: 'flex-start', fontSize: 'sm' }))}>
                <RadioDot checked={o.value === v} />
                <ArkSelect.ItemText>{o.label}</ArkSelect.ItemText>
              </ArkSelect.Item>
            ))}
          </ArkSelect.Content>
        </ArkSelect.Positioner>
      </Portal>
      <ArkSelect.HiddenSelect />
    </ArkSelect.Root>
  )
}

interface Option { value: string; label: string; icon?: ReactNode }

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

/* ---------- Skeleton: the shape of the real content, with a soft sheen passing over it ---------- */
export function Skeleton({ w = 'full', h = '14px', radius = '6px', ...rest }: { w?: string; h?: string; radius?: string } & Omit<ComponentProps<typeof styled.span>, 'children'>) {
  return <styled.span className="skeleton" aria-hidden display="block" flexShrink="0" style={{ width: w === 'full' ? '100%' : w, height: h, borderRadius: radius }} {...rest} />
}

/** Wraps a skeleton layout: announces "loading" once to screen readers, hides the blocks from them. */
export function Loading({ label, children, ...rest }: { label: string; children: ReactNode } & ComponentProps<typeof styled.div>) {
  return (
    <styled.div role="status" aria-busy="true" {...rest}>
      <styled.span srOnly>{label}</styled.span>
      {children}
    </styled.div>
  )
}

/** A list of rows: thin icon square, two lines of text, something round at the end. */
export function SkeletonRows({ n = 4, end = 'ball' }: { n?: number; end?: 'ball' | 'value' | 'none' }) {
  const widths = ['62%', '48%', '70%', '40%', '56%', '66%']
  return (
    <styled.div display="flex" flexDirection="column">
      {Array.from({ length: n }, (_, i) => (
        <styled.div key={i} display="flex" alignItems="center" gap="3" minH="60px" style={i ? { borderTop: '1px solid var(--colors-hairline)' } : undefined}>
          <Skeleton w="40px" h="40px" radius="999px" />
          <styled.div flex="1" display="flex" flexDirection="column" gap="2"><Skeleton w={widths[i % widths.length]} h="13px" /><Skeleton w="28%" h="10px" /></styled.div>
          {end === 'ball' && <Skeleton w="32px" h="32px" radius="999px" />}
          {end === 'value' && <Skeleton w="64px" h="13px" />}
        </styled.div>
      ))}
    </styled.div>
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
/**
 * One padding rhythm for every card. `density` names the only exceptions:
 * dense = the whole card is a tappable list (search results, entries), so rows bring their own padding;
 * compact = small repeated tiles (shop items).
 */
const CARD_PAD = { regular: { base: '4', md: '6' }, compact: { base: '3', md: '4' }, dense: '2' } as const
const HERO_COLOR = { finance: 'var(--check)', routine: 'var(--mod-routine)', training: 'var(--mod-training)' } as const
/** hero: true = the user's accent (Home); a module name = that module's colour. */
export function Card({ children, hero, hot, dashed, density = 'regular', className, style, ...rest }: { hero?: boolean | keyof typeof HERO_COLOR; hot?: boolean; dashed?: boolean; density?: keyof typeof CARD_PAD } & ComponentProps<typeof styled.div>) {
  const heroStyle = typeof hero === 'string' ? { '--hero-color': HERO_COLOR[hero], ...style } as CSSProperties : style
  return (
    <styled.div className={cx('card-glass', dashed ? 'edge-dashed' : 'edge', hot && 'edge-hot', hero && 'edge-hero', className)} bg="surface.card"
      borderWidth="0" borderRadius="card" p={CARD_PAD[density]} style={heroStyle} {...rest}>
      {children}
    </styled.div>
  )
}

/**
 * A row in a list inside a card: icon, title, one line of detail, caret. Its text lines up with the card's heading;
 * the hover highlight reaches a little into the card's padding and the separator between rows stays aligned with the text.
 */
export function RowLink({ to, icon, title, desc, end }: { to: string; icon?: ReactNode; title: ReactNode; desc?: ReactNode; end?: ReactNode }) {
  return (
    <Link to={to} className="list-row edge-row" style={{ textDecoration: 'none' }}>
      {icon}
      <styled.span flex="1" minW="0" display="flex" flexDirection="column">
        <styled.span fontSize="15px" fontWeight="500" truncate>{title}</styled.span>
        {desc && <styled.span fontSize="13px" color="muted" truncate>{desc}</styled.span>}
      </styled.span>
      {end ?? <CaretRight size={16} weight="light" aria-hidden style={{ color: 'var(--colors-muted)', flexShrink: 0 }} />}
    </Link>
  )
}

/** Section heading: Inter 600, 15px, sentence case; `dash` draws the short line above it. */
export function Eyebrow({ children, dash, ...rest }: { dash?: boolean } & ComponentProps<typeof styled.h2>) {
  return (
    <styled.h2 className={dash ? 'eyebrow-dash' : undefined} fontSize="15px" lineHeight="1.3" letterSpacing="-0.015em" color="gray.12" fontWeight="600" {...rest}>
      {children}
    </styled.h2>
  )
}

/** Page title: Inter 600, tight tracking. */
export function Display({ children, size = 'md', ...rest }: { children: ReactNode; size?: 'md' | 'lg' } & ComponentProps<typeof styled.h1>) {
  return (
    // page titles (md) are set in capitals with open tracking; the large one is a sentence and stays as written
    <styled.h1 fontWeight="600" lineHeight="1.1" color="gray.default" letterSpacing={size === 'lg' ? '-0.025em' : '0.04em'}
      textTransform={size === 'lg' ? undefined : 'uppercase'} fontFamily={size === 'lg' ? undefined : 'caps'}
      fontSize={size === 'lg' ? { base: '36px', md: '44px' } : { base: '22px', md: '28px' }} {...rest}>
      {children}
    </styled.h1>
  )
}

/** The italic serif is reserved for the home greeting and key numbers. */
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

/** Thin-stroke icon in a hairline square; `color` tints it with a module colour. */
/** Item icon. Bare by default: the glyph alone, as large as the old square, in the item's colour.
 *  `framed` keeps the tinted square (settings list and toolbar buttons only). */
export function IconRing({ icon: Icon, size = 40, color, framed }: { icon: React.ElementType; size?: number; color?: string; framed?: boolean }) {
  if (!framed) {
    return (
      <styled.span display="inline-flex" alignItems="center" justifyContent="center" flexShrink="0" color="gray.11" style={{ width: size, height: size, ...(color ? { color } : {}) }}>
        <Icon size={Math.round(size * 0.8)} weight="light" aria-hidden />
      </styled.span>
    )
  }
  return (
    <styled.span className="edge-quiet" display="inline-flex" alignItems="center" justifyContent="center" flexShrink="0" borderRadius="control" color="gray.11"
      style={{ width: size, height: size, ...(color ? { color, background: `color-mix(in srgb, ${color} 16%, transparent)` } : {}) }}>
      <Icon size={Math.round(size * 0.5)} weight="light" aria-hidden />
    </styled.span>
  )
}

export function Chip({ children, active, ball, mark, dotColor, ...rest }: { active?: boolean; ball?: boolean; mark?: 'check' | 'radio' | false; dotColor?: string } & ComponentProps<typeof styled.button>) {
  // check = turning something on / adding to a set (green ✓); radio = picking one of several (accent dot)
  const m = mark ?? (ball ? 'check' : false)
  return (
    <styled.button type="button" className={cx('edge-chip', active && !m && 'chip-on')} borderRadius="chip" borderWidth="0" px="3" minH="44px" minW="44px" fontSize="13px" cursor="pointer"
      display="inline-flex" alignItems="center" justifyContent="center" gap="2"
      color={active ? 'gray.default' : 'muted'} bg={active ? 'surface.panel' : 'transparent'}
      aria-pressed={rest.role === 'radio' ? undefined : !!active} {...rest}>
      {m === 'check' && <CheckBall checked={!!active} size={20} />}
      {m === 'radio' && <RadioDot checked={!!active} size={20} color={dotColor} />}
      {children}
    </styled.button>
  )
}

/** Progress bar with ruler ticks every 10%. Colour is meaning: green = fine, amber = close to the limit, orange = over. `color` overrides with a module colour. */
/** over: how much of the target was done (1.25 = 125%); past 1 the bar is full and its last part turns blue (--over), in proportion (200% = half). */
export function ProgressBar({ value, label, tone = 'positive', color, glow, over }: { value: number; label: string; tone?: 'positive' | 'warning' | 'negative'; color?: string; glow?: boolean; over?: number }) {
  const pct = Math.max(0, Math.min(100, value))
  const extra = over && over > 1 ? (1 - 1 / over) * 100 : 0
  // ten blocks for the target; going past adds blocks in proportion (200% = 20), so each one gets narrower
  const blocks = extra ? Math.min(60, Math.round(10 * over!)) : 10
  // mount at 0 and grow to the value on the next frame (--dur-open, like the charts); later changes use the same transition
  const [grown, setGrown] = useState(false)
  useEffect(() => { const id = requestAnimationFrame(() => setGrown(true)); return () => cancelAnimationFrame(id) }, [])
  return (
    <styled.div role="progressbar" aria-label={label} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-valuetext={extra ? `${Math.round(over! * 100)}%` : undefined}
      className="ruler" position="relative" h="6px" borderRadius="pill" bg="gray.4" overflow="hidden" style={blocks !== 10 ? { '--seg': `${100 / blocks}%` } as CSSProperties : undefined}>
      <styled.div className={glow ? 'bar-fill bar-glow' : 'bar-fill'} h="full" borderRadius="pill" style={{ width: `${grown ? pct : 0}%`, '--bar': color ?? `var(--colors-${tone})`, background: color ?? `var(--colors-${tone})` } as CSSProperties} />
      {extra > 0 && <span className="bar-over" style={{ width: `${grown ? extra : 0}%` }} aria-hidden />}
    </styled.div>
  )
}

/** `solid`: the solid pill in the state green (e.g. "68% da meta") with an icon on the left, under Zimbro's glass edge. */
export function Badge({ tone = 'muted', children, pulse, pill, solid, icon }: { tone?: 'muted' | 'positive' | 'negative'; children: ReactNode; pulse?: boolean; pill?: boolean; solid?: boolean; icon?: ReactNode }) {
  if (solid) return <span className="pill-solid">{icon}{children}</span>
  return (
    <styled.span className="edge-quiet" display="inline-flex" alignItems="center" gap="2" borderRadius={pill ? 'pill' : 'chip'} borderWidth="0" px={pill ? '3' : '2.5'} minH="26px"
      fontSize="13px" fontWeight="500" fontVariantNumeric="tabular-nums" color={tone === 'muted' ? 'gray.11' : tone}
      style={tone === 'muted' ? undefined : { background: `color-mix(in srgb, var(--colors-${tone}) 12%, transparent)` }}>
      {pulse && <span className="pulse" />}{children}
    </styled.span>
  )
}

/** `group`: the children are buttons/chips, not one input. A <label> there would pass :hover and clicks to the first button. */
/** group: for several controls (icon grids, chips). A <label> forwards hover, press and clicks to its first control, so it must wrap only one. */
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

/** One-of-several marker: same ring as CheckBall, filled with the accent (or `color`) and no tick. */
function RadioDot({ checked, size = 20, color }: { checked: boolean; size?: 20 | 24; color?: string }) {
  return <span className="radio-dot" data-checked={checked ? 'true' : 'false'} data-tinted={color ? 'true' : undefined} aria-hidden style={{ width: size, height: size, ...(color ? { '--dot': color } as CSSProperties : {}) }} />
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

/**
 * Segmented control: rounded track, options as wide as they need (equal when they fit), and a glass indicator that
 * slides to the active one. The indicator is measured from the active button, so long labels on a narrow screen
 * ("Recompensas", "Compromissos") never leave it off-centre.
 */
export function Segmented<T extends string>({ value, onChange, options, label }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: ReactNode }[]; label: string
}) {
  const n = options.length
  const idx = Math.max(0, options.findIndex((o) => o.value === value))
  const track = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<{ x: number; w: number } | null>(null)
  useLayoutEffect(() => {
    const el = track.current
    if (!el) return
    const measure = () => {
      const b = el.querySelectorAll<HTMLElement>('[role="radio"]')[idx]
      if (b) setBox({ x: b.offsetLeft, w: b.offsetWidth })
      // when the options do not fit (phones), the row pages sideways like the iOS Notes toolbar: it rests either at the
      // start or at the end. Show the page that holds the chosen option.
      if (b && el.scrollWidth > el.clientWidth) el.scrollTo({ left: b.offsetLeft + b.offsetWidth > el.clientWidth ? el.scrollWidth : 0, behavior: 'smooth' })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [idx, n])
  return (
    <styled.div ref={track} role="radiogroup" aria-label={label} className="seg-track" position="relative" display="grid" p="1" borderRadius="14px" bg="surface.panel" overflowX="auto"
      style={{ gridTemplateColumns: `repeat(${n}, minmax(max-content, 1fr))` }}>
      <styled.span aria-hidden className="seg-ind" position="absolute" top="1" bottom="1" left="0" borderRadius="control" pointerEvents="none"
        style={box
          ? { width: box.w, transform: `translateX(${box.x}px)`, transition: 'transform .2s cubic-bezier(0.4,0,0.2,1), width .2s cubic-bezier(0.4,0,0.2,1)' }
          : { width: `calc((100% - 8px) / ${n})`, transform: `translateX(calc(4px + ${idx * 100}%))` }} />
      {options.map((o) => (
        <styled.button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          position="relative" display="inline-flex" alignItems="center" justifyContent="center" gap="2" minH="44px" px={{ base: '2', sm: '3' }} fontSize="13px" whiteSpace="nowrap" cursor="pointer"
          bg="transparent" borderWidth="0" borderRadius="control" outline="none" _focusVisible={{ outline: '1px solid var(--focus)' }} color={value === o.value ? 'gray.default' : 'muted'} transition="color .15s">
          {o.icon}{o.label}
        </styled.button>
      ))}
    </styled.div>
  )
}

export function ChoiceGroup<T extends string>({ value, onChange, options, label, mark = 'radio' }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: ReactNode }[]; label: string; mark?: 'radio' | false
}) {
  return (
    <styled.div role="radiogroup" aria-label={label} display="flex" flexWrap="wrap" gap="2">
      {options.map((o) => (
        <Chip key={o.value} mark={mark} role="radio" aria-checked={value === o.value} active={value === o.value} onClick={() => onChange(o.value)}>
          {o.icon}{o.label}
        </Chip>
      ))}
    </styled.div>
  )
}

/* ---------- Sheet: modal on desktop, bottom sheet on mobile. No shadow; border + scrim. ---------- */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const c = dialog()
  const { t } = useTranslation()
  const body = useRef<HTMLDivElement>(null)
  // focus still lands on the first field (or control) of the content, not on the X
  const firstField = () => body.current?.querySelector<HTMLElement>('input:not([type=hidden]):not([disabled]), textarea, select, button:not([disabled]), [tabindex]:not([tabindex="-1"])') ?? null
  return (
    <Dialog.Root open={open} onOpenChange={(d) => { if (!d.open) onClose() }} lazyMount unmountOnExit initialFocusEl={firstField}>
      <Portal>
        <Dialog.Backdrop className={cx(c.backdrop, css({ bg: 'blackAlpha.700' }))} />
        <Dialog.Positioner className={cx(c.positioner, css({ alignItems: { base: 'flex-end', md: 'center' }, p: { base: '0', md: '4' } }))}>
          {/* a frame that doesn't scroll (its edge drawn above everything), the title on top, then the part that scrolls */}
          <Dialog.Content className={cx(c.content, 'edge-sheet', 'sheet-frame', css({
            borderWidth: '0',
            borderRadius: { base: '20px 20px 0 0', md: '20px' }, width: 'full', maxW: { base: 'full', md: '440px' },
            maxH: '92dvh', p: '0',
          }))}>
            {/* the title stays at the top while the sheet scrolls, with an X to close it */}
            <div className="sheet-head">
              <Dialog.Title className={css({ fontSize: '22px', fontWeight: 600, letterSpacing: '-0.02em', color: 'gray.default', minW: '0' })}>{title}</Dialog.Title>
              <Dialog.CloseTrigger className="sheet-close" aria-label={t('common.close')} title={t('common.close')}>
                <X size={20} weight="bold" aria-hidden />
              </Dialog.CloseTrigger>
            </div>
            <div ref={body} className="sheet-body">{children}</div>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}

// the calendar (Ark date picker and its date library) is a large piece only forms use: it loads on its own, warmed up with the screens
const LazyDateField = lazy(() => import('./DateField').then((m) => ({ default: m.DateField })))
export function DateField(props: ComponentProps<typeof LazyDateField>) {
  return (
    <Suspense fallback={<div className="dp-control edge-field" aria-hidden><input className="dp-input" disabled tabIndex={-1} /></div>}>
      <LazyDateField {...props} />
    </Suspense>
  )
}
