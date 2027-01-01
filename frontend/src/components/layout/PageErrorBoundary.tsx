import { WarningCircle } from '@phosphor-icons/react'
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { Button } from '../ui'

/** What shows in place of a page that failed to draw: a short line and a way to try again. The menu stays usable. */
function PageError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation()
  return (
    <styled.div role="alert" className="edge-dashed" borderRadius="control" p="5" display="flex" alignItems="center" gap="3" flexWrap="wrap">
      <WarningCircle size={22} weight="light" aria-hidden style={{ color: 'var(--colors-muted)', flexShrink: 0 }} />
      <styled.div flex="1" minW="200px">
        <styled.p fontSize="15px" fontWeight="600">{t('pageError.title')}</styled.p>
        <styled.p fontSize="13px" color="muted" mt="1">{t('pageError.body')}</styled.p>
      </styled.div>
      <Button variant="outline" size="sm" onClick={onRetry}>{t('pageError.retry')}</Button>
    </styled.div>
  )
}

/**
 * Catches a render error in one page so it doesn't blank the whole app. After a failure, a new address (resetKey)
 * draws the page again, so the menu still gets you out; "Try again" draws it once more in place.
 */
export class PageErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, { failed: boolean; at: string }> {
  state = { failed: false, at: this.props.resetKey }
  static getDerivedStateFromError() { return { failed: true } }
  static getDerivedStateFromProps(p: { resetKey: string }, s: { failed: boolean; at: string }) {
    return p.resetKey === s.at ? null : { failed: false, at: p.resetKey }
  }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('Page failed to render', error, info.componentStack) }
  render() {
    return this.state.failed ? <PageError onRetry={() => this.setState({ failed: false })} /> : this.props.children
  }
}
