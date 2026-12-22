import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../../lib/api'
import { BellRinging, BellSlash } from '@phosphor-icons/react'
import { Button, Badge, Muted } from '../../components/ui'

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

function keyToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

export function PushToggle() {
  const { t } = useTranslation()
  const cfg = useQuery({ queryKey: ['push-config'], queryFn: () => api<{ enabled: boolean; publicKey: string }>('/api/push/config') })
  const [on, setOn] = useState(false)
  const [denied, setDenied] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!supported()) return
    void navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((s) => setOn(!!s)).catch(() => undefined)
  }, [])

  if (!supported()) return <Muted>{t('closing.push.unsupported')}</Muted>
  if (cfg.data && !cfg.data.enabled) return <Muted>{t('closing.push.unavailable')}</Muted>

  const enable = async () => {
    setBusy(true)
    try {
      if ((await Notification.requestPermission()) !== 'granted') { setDenied(true); return }
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(cfg.data!.publicKey) })
      await api('/api/push/subscribe', { method: 'POST', json: sub.toJSON() })
      setOn(true); setDenied(false)
    } finally { setBusy(false) }
  }
  const disable = async () => {
    setBusy(true)
    try {
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription()
      if (sub) {
        await api('/api/push/unsubscribe', { method: 'POST', json: { endpoint: sub.endpoint } })
        await sub.unsubscribe()
      }
      setOn(false)
    } finally { setBusy(false) }
  }

  return (
    <div>
      <Muted mb="3">{t('closing.push.help')}</Muted>
      {on ? (
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <Badge tone="positive">{t('closing.push.on')}</Badge>
          <Button variant="outline" icon={<BellSlash size={18} weight="light" aria-hidden />} disabled={busy} onClick={() => void disable()}>{t('closing.push.disable')}</Button>
        </div>
      ) : (
        <Button variant="outline" icon={<BellRinging size={18} weight="light" aria-hidden />} disabled={busy || !cfg.data} onClick={() => void enable()}>{t('closing.push.enable')}</Button>
      )}
      {denied && <Muted mt="3" fontSize="13px">{t('closing.push.denied')}</Muted>}
    </div>
  )
}
