import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import type { Icon } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { Button } from '../../components/ui'
import type { ShopItem } from '../../lib/types'
import { ItemPreview } from '../look/ItemPreview'

/** Shown in the centre right after a purchase: the item large, its rarity and name, and the choice to use it now. */
export function PurchaseSpotlight({ item, name, titleIcon, onUse, onClose }: {
  item: ShopItem; name: string; titleIcon?: Icon; onUse?: () => void; onClose: () => void
}) {
  const { t } = useTranslation()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return createPortal(
    <div className="rank-overlay" role="dialog" aria-modal="true" aria-labelledby="buy-title" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="ach-spot buy-spot" data-rarity={item.rarity}>
        <div className="buy-spot-preview"><ItemPreview item={{ ...item, owned: true }} name={name} titleIcon={titleIcon} /></div>
        <p className="ach-spot-eyebrow buy-spot-eyebrow">{t('progress.purchase.title')} · {t(`progress.rarity.${item.rarity}`)}</p>
        <h2 id="buy-title" className="ach-spot-name">{name}</h2>
        <p className="ach-spot-what">{t(`progress.purchase.kind.${item.kind}`)}</p>
        <styled.div mt="6" w="full" display="flex" flexDirection="column" gap="2">
          {onUse && <Button w="full" variant="solid" autoFocus onClick={() => { onUse(); onClose() }}>{t('progress.purchase.useNow')}</Button>}
          <Button w="full" variant={onUse ? 'outline' : 'solid'} autoFocus={!onUse} onClick={onClose}>{t('progress.purchase.later')}</Button>
        </styled.div>
      </div>
    </div>,
    document.body,
  )
}
