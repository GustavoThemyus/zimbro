import { Drop, Wallet } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { styled } from 'styled-system/jsx'
import { Card, Muted, ProgressBar } from '../../components/ui'

/** Same content in every sample, so only the edge changes. */
function Sample({ className, title, hint }: { className?: string; title: string; hint: ReactNode }) {
  return (
    <styled.div display="flex" flexDirection="column" gap="2">
      <styled.p fontSize="13px" fontWeight="600">{title}</styled.p>
      <Muted fontSize="12px">{hint}</Muted>
      <styled.div display="grid" gridTemplateColumns={{ base: '1fr', md: '1fr 1fr' }} gap="3">
        <Card className={className}>
          <styled.div display="flex" alignItems="center" gap="2"><Drop size={18} weight="light" color="#4a9be0" /><styled.p fontSize="15px" fontWeight="600">Água</styled.p></styled.div>
          <styled.p mt="3" fontSize="26px" fontWeight="600" fontVariantNumeric="tabular-nums">1,2 L <Muted as="span" fontSize="14px" fontWeight="400">de 2,5 L</Muted></styled.p>
          <styled.div mt="3"><ProgressBar value={48} label="Água" /></styled.div>
        </Card>
        <Card className={className}>
          <styled.div display="flex" alignItems="center" gap="2"><Wallet size={18} weight="light" color="var(--mod-finance)" /><styled.p fontSize="15px" fontWeight="600">Saldo do mês</styled.p></styled.div>
          <styled.p mt="3" fontSize="26px" fontWeight="600" fontVariantNumeric="tabular-nums">R$ 2.340,18</styled.p>
          <Muted mt="1" fontSize="13px">Sobrou 31% da renda</Muted>
        </Card>
      </styled.div>
    </styled.div>
  )
}

/** Temporary preview: today's card edge next to a softer iPhone-glass edge, for choosing. */
export function EdgeLabPage() {
  return (
    <styled.div display="flex" flexDirection="column" gap="8" pb="24">
      <styled.h1 fontSize="22px" fontWeight="600">Bordas dos cards</styled.h1>
      <Sample title="Como é hoje" hint="Fio fino e igual nos quatro lados." />
      <Sample className="card-liquid" title="Vidro (proposta)" hint="Luz em cima, um pouco menos embaixo, esquerda bem fraca, direita com fio escuro invertido." />
      <Sample className="card-liquid card-liquid-b" title="Vidro, variação" hint="Igual, mas a direita acende de baixo para cima, ao contrário do topo." />
    </styled.div>
  )
}
