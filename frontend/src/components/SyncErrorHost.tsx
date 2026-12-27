import { WarningCircle } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { onSyncError } from '../lib/optimistic'

/** Mounted once: when a background save fails, says so for a few seconds (the change was already undone on screen). */
export function SyncErrorHost() {
  const { t } = useTranslation()
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => onSyncError((m) => setMsg(m || t('sync.generic'))), [t])
  useEffect(() => {
    if (msg === null) return
    const id = window.setTimeout(() => setMsg(null), 4500)
    return () => window.clearTimeout(id)
  }, [msg])
  if (msg === null) return null
  return (
    <div className="sync-toast" role="alert">
      <WarningCircle size={18} weight="light" aria-hidden />
      <div><p className="sync-toast-title">{t('sync.failed')}</p><p className="sync-toast-sub">{msg}</p></div>
    </div>
  )
}
