import { CreditCard } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { ModuleHeader } from '../../components/layout/ModuleHeader'
import { NavHint } from '../../components/NavHint'
import { Card, Muted } from '../../components/ui'
import { CardShell } from './CardFace'
import { PATTERNS } from './cardSeeds'
import { institutionOf } from './institutions'

/** Three real bank colours, so each design is seen on purple, orange and black. */
const SAMPLES = [
  { bank: 'nubank', name: 'Cartão de crédito', last4: '4821', network: 'MASTERCARD' as const },
  { bank: 'itau', name: 'Itaú Click', last4: '0937', network: 'VISA' as const },
  { bank: 'c6', name: 'C6 Carbon', last4: '7710', network: 'MASTERCARD' as const },
]

/** A gallery of the card artworks, for picking which ones the cards use. Each sample has its own seed, as each real card does. */
export function CardDesignsPage() {
  const { t } = useTranslation()
  return (
    <styled.div display="flex" flexDirection="column" gap="5" pb="24">
      <ModuleHeader icon={CreditCard} name={t('finance.designs.title')} tagline={t('finance.designs.hint')} color="var(--mod-finance)" plain />
      <NavHint to="/financeiro?aba=contas">{t('finance.designs.back')}</NavHint>
      {PATTERNS.map((p, n) => (
        <Card key={p.id}>
          <styled.p fontSize="15px" fontWeight="600"><Muted as="span" fontVariantNumeric="tabular-nums" mr="2">{n + 1}.</Muted>{p.name}</styled.p>
          <styled.div mt="4" display="grid" gridTemplateColumns={{ base: '1fr', md: 'repeat(3, 1fr)' }} gap="4" justifyItems="center">
            {SAMPLES.map((s, i) => {
              const bank = institutionOf(s.bank)!
              return <CardShell key={s.bank} bg={bank.bg} fg={bank.fg} bank={bank} name={s.name} last4={s.last4} network={s.network} pattern={p.id} seed={(n + 1) * 7919 + i * 104729} />
            })}
          </styled.div>
        </Card>
      ))}
    </styled.div>
  )
}
