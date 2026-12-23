import { Dialog } from '@ark-ui/react/dialog'
import { Portal } from '@ark-ui/react/portal'
import { Warning } from '@phosphor-icons/react'
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { css, cx } from 'styled-system/css'
import { styled } from 'styled-system/jsx'
import { dialog } from 'styled-system/recipes'
import { Button } from './index'

interface Ask { message: string; confirmLabel?: string; danger?: boolean }
type ConfirmFn = (ask: Ask | string) => Promise<boolean>

const Ctx = createContext<ConfirmFn | null>(null)

/** `const confirm = useConfirm(); if (!(await confirm('Excluir?'))) return` — the app's own dialog, never the browser's. */
export function useConfirm(): ConfirmFn {
  const fn = useContext(Ctx)
  if (!fn) throw new Error('useConfirm outside ConfirmProvider')
  return fn
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [ask, setAsk] = useState<Ask | null>(null)
  const resolver = useRef<((ok: boolean) => void) | null>(null)
  const confirm = useCallback<ConfirmFn>((a) => new Promise<boolean>((resolve) => {
    resolver.current?.(false)
    resolver.current = resolve
    setAsk(typeof a === 'string' ? { message: a, danger: true } : { danger: true, ...a })
  }), [])
  const close = (ok: boolean) => { resolver.current?.(ok); resolver.current = null; setAsk(null) }
  const c = dialog()
  return (
    <Ctx.Provider value={confirm}>
      {children}
      <Dialog.Root open={!!ask} role="alertdialog" onOpenChange={(d) => { if (!d.open) close(false) }} lazyMount unmountOnExit>
        <Portal>
          <Dialog.Backdrop className={cx(c.backdrop, css({ bg: 'blackAlpha.700', zIndex: '1500' }))} />
          <Dialog.Positioner className={cx(c.positioner, css({ alignItems: { base: 'flex-end', md: 'center' }, p: { base: '0', md: '4' }, zIndex: '1501' }))}>
            <Dialog.Content className={cx(c.content, 'edge-sheet', css({
              borderWidth: '0', borderRadius: { base: '20px 20px 0 0', md: '20px' }, width: 'full', maxW: { base: 'full', md: '400px' },
              p: '5', pb: 'calc(20px + env(safe-area-inset-bottom))',
            }))}>
              <styled.div display="flex" gap="3" alignItems="flex-start">
                {ask?.danger && (
                  <styled.span display="grid" placeItems="center" w="40px" h="40px" borderRadius="control" flexShrink="0"
                    style={{ color: 'var(--colors-negative)', background: 'color-mix(in srgb, var(--colors-negative) 12%, transparent)' }}>
                    <Warning size={20} weight="light" aria-hidden />
                  </styled.span>
                )}
                <Dialog.Title className={css({ fontSize: '17px', fontWeight: 600, lineHeight: '1.4', color: 'gray.default', pt: '2' })}>{ask?.message}</Dialog.Title>
              </styled.div>
              <styled.div mt="5" display="grid" gridTemplateColumns="1fr 1fr" gap="2">
                <Button variant="outline" onClick={() => close(false)}>{t('common.cancel')}</Button>
                <Button variant="solid" autoFocus onClick={() => close(true)} className={ask?.danger ? 'btn-danger' : undefined}>{ask?.confirmLabel ?? t('common.delete')}</Button>
              </styled.div>
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>
    </Ctx.Provider>
  )
}
