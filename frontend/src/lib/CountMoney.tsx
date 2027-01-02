import { formatMoney } from './money'
import { useCountUp } from './useCountUp'

/** A money amount that counts up to its value (see useCountUp). `hidden` shows the eye mask instead. */
export function CountMoney({ value, currency, locale, hidden }: { value: number; currency: string; locale: string; hidden?: boolean }) {
  const shown = useCountUp(value, 2)
  if (hidden) return <>••••</>
  return <span className="money">{formatMoney(shown, currency, locale)}</span>
}
