import { DatePicker, parseDate, type DateValue } from '@ark-ui/react/date-picker'
import { Portal } from '@ark-ui/react/portal'
import { CalendarBlank, CaretLeft, CaretRight } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'

const toValue = (iso: string | undefined) => {
  if (!iso) return undefined
  try { return parseDate(iso) } catch { return undefined }
}
const localIso = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const pad = (n: number) => String(n).padStart(2, '0')

/**
 * A date in the app's own look: a field you can type in (dd/mm/aaaa, or mm/dd/yyyy in English) and a calendar that opens
 * from the button, with month and year views for dates far away (a birth date). Value and onChange use ISO "YYYY-MM-DD"
 * ("" when empty), like the native date input it replaces.
 */
export function DateField({ value, onChange, min, max, clearable = true }: {
  value: string; onChange: (iso: string) => void; min?: string; max?: string; clearable?: boolean
}) {
  const { t, i18n } = useTranslation()
  const us = i18n.language.startsWith('en')
  const v = toValue(value)
  const today = localIso()
  const minV = toValue(min), maxV = toValue(max)
  const allowed = (iso: string) => (!min || iso >= min) && (!max || iso <= max)
  return (
    <DatePicker.Root
      className="dp"
      locale={i18n.language}
      startOfWeek={0}
      value={v ? [v] : []}
      onValueChange={(d) => onChange(d.value[0]?.toString() ?? '')}
      min={minV}
      max={maxV}
      positioning={{ placement: 'bottom-start', gutter: 6 }}
      lazyMount
      unmountOnExit
      format={(d: DateValue) => (us ? `${pad(d.month)}/${pad(d.day)}/${d.year}` : `${pad(d.day)}/${pad(d.month)}/${d.year}`)}
      parse={(text: string) => {
        const m = text.trim().match(/^(\d{1,2})\D(\d{1,2})\D(\d{4})$/)
        if (!m) return undefined
        const [a, b, y] = [Number(m[1]), Number(m[2]), Number(m[3])]
        const [day, month] = us ? [b, a] : [a, b]
        try { return parseDate(`${y}-${pad(month)}-${pad(day)}`) } catch { return undefined }
      }}
    >
      <DatePicker.Control className="dp-control edge-field">
        <DatePicker.Input className="dp-input" placeholder={us ? 'mm/dd/yyyy' : 'dd/mm/aaaa'} inputMode="numeric" />
        <DatePicker.Trigger className="dp-trigger icon-ghost" aria-label={t('date.open')}>
          <CalendarBlank size={20} weight="light" aria-hidden />
        </DatePicker.Trigger>
      </DatePicker.Control>
      <Portal>
        <DatePicker.Positioner className="dp-positioner">
          <DatePicker.Content className="dp-content">
            <DatePicker.View view="day">
              <DatePicker.Context>
                {(api) => api.view === 'day' && (
                  <>
                    <Head />
                    <DatePicker.Table className="dp-table">
                      <DatePicker.TableHead>
                        <DatePicker.TableRow>
                          {api.weekDays.map((w, i) => <DatePicker.TableHeader key={i} className="dp-wd">{w.narrow}</DatePicker.TableHeader>)}
                        </DatePicker.TableRow>
                      </DatePicker.TableHead>
                      <DatePicker.TableBody>
                        {api.weeks.map((week, i) => (
                          <DatePicker.TableRow key={i}>
                            {week.map((day, j) => (
                              <DatePicker.TableCell key={j} value={day}>
                                <DatePicker.TableCellTrigger className="dp-cell">{day.day}</DatePicker.TableCellTrigger>
                              </DatePicker.TableCell>
                            ))}
                          </DatePicker.TableRow>
                        ))}
                      </DatePicker.TableBody>
                    </DatePicker.Table>
                    <div className="dp-foot">
                      {clearable && value ? <button type="button" className="dp-link" onClick={() => onChange('')}>{t('date.clear')}</button> : <span />}
                      {allowed(today) && <button type="button" className="dp-link" onClick={() => { onChange(today); api.setOpen(false) }}>{t('date.today')}</button>}
                    </div>
                  </>
                )}
              </DatePicker.Context>
            </DatePicker.View>
            <DatePicker.View view="month">
              <DatePicker.Context>
                {(api) => api.view === 'month' && (
                  <>
                    <Head />
                    <DatePicker.Table className="dp-table dp-grid">
                      <DatePicker.TableBody>
                        {api.getMonthsGrid({ columns: 3, format: 'short' }).map((row, i) => (
                          <DatePicker.TableRow key={i}>
                            {row.map((m, j) => (
                              <DatePicker.TableCell key={j} value={m.value}>
                                <DatePicker.TableCellTrigger className="dp-cell dp-wide">{m.label.replace('.', '')}</DatePicker.TableCellTrigger>
                              </DatePicker.TableCell>
                            ))}
                          </DatePicker.TableRow>
                        ))}
                      </DatePicker.TableBody>
                    </DatePicker.Table>
                  </>
                )}
              </DatePicker.Context>
            </DatePicker.View>
            <DatePicker.View view="year">
              <DatePicker.Context>
                {(api) => api.view === 'year' && (
                  <>
                    <Head />
                    <DatePicker.Table className="dp-table dp-grid">
                      <DatePicker.TableBody>
                        {api.getYearsGrid({ columns: 3 }).map((row, i) => (
                          <DatePicker.TableRow key={i}>
                            {row.map((y, j) => (
                              <DatePicker.TableCell key={j} value={y.value}>
                                <DatePicker.TableCellTrigger className="dp-cell dp-wide">{y.label}</DatePicker.TableCellTrigger>
                              </DatePicker.TableCell>
                            ))}
                          </DatePicker.TableRow>
                        ))}
                      </DatePicker.TableBody>
                    </DatePicker.Table>
                  </>
                )}
              </DatePicker.Context>
            </DatePicker.View>
          </DatePicker.Content>
        </DatePicker.Positioner>
      </Portal>
    </DatePicker.Root>
  )
}

/** Month (or year range) in the middle opens the wider view; arrows on each side step through it. */
function Head() {
  const { t } = useTranslation()
  return (
    <DatePicker.ViewControl className="dp-head">
      <DatePicker.PrevTrigger className="dp-nav icon-ghost" aria-label={t('date.prev')}><CaretLeft size={18} aria-hidden /></DatePicker.PrevTrigger>
      <DatePicker.ViewTrigger className="dp-view"><DatePicker.RangeText /></DatePicker.ViewTrigger>
      <DatePicker.NextTrigger className="dp-nav icon-ghost" aria-label={t('date.next')}><CaretRight size={18} aria-hidden /></DatePicker.NextTrigger>
    </DatePicker.ViewControl>
  )
}
