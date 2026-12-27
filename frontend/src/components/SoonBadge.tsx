import { PlugsConnected } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'

/** A quiet "Open Finance · coming soon" tag where a connected bank would fill things in. Not a button: nothing happens yet. */
export function SoonBadge({ label }: { label?: string }) {
  const { t } = useTranslation()
  const text = label ?? t('finance.openFinance.soon')
  return (
    <span className="soon-badge" title={t('finance.openFinance.help')} aria-label={`${text}. ${t('finance.openFinance.help')}`}>
      <PlugsConnected size={12} weight="light" aria-hidden />
      {text}
    </span>
  )
}
