import { Play } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { Button, ButtonRow, Chip, Muted } from '../../components/ui'
import { FEEDBACK_EVENTS, feedback, useFeedbackPrefs, type FeedbackPick, type FeedbackPrefs } from '../progression/feedback'

/** Sound and vibration for each pop-up, switched on and off one by one. */
export function FeedbackSection() {
  const { t } = useTranslation()
  const [prefs, setPrefs] = useFeedbackPrefs()
  const all = (on: boolean) => setPrefs(Object.fromEntries(FEEDBACK_EVENTS.map((e) => [e, { sound: on, vibration: on }])) as FeedbackPrefs)
  const flip = (e: typeof FEEDBACK_EVENTS[number], k: keyof FeedbackPick) => {
    const next = { ...prefs, [e]: { ...prefs[e], [k]: !prefs[e][k] } }
    setPrefs(next)
    // turning one on plays it once, so you hear or feel what you picked
    if (!prefs[e][k]) feedback(e, { sound: k === 'sound', vibration: k === 'vibration' })
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <ButtonRow>
        <Button size="sm" variant="outline" onClick={() => all(true)}>{t('feedback.allOn')}</Button>
        <Button size="sm" variant="ghost" onClick={() => all(false)}>{t('feedback.allOff')}</Button>
      </ButtonRow>
      <styled.div display="flex" flexDirection="column">
        {FEEDBACK_EVENTS.map((e, i) => (
          <styled.div key={e} display="grid" gridTemplateColumns={{ base: '1fr', sm: 'minmax(0, 1fr) auto' }} alignItems="center" gap="2" py="3"
            style={i ? { borderTop: '1px solid var(--colors-hairline)' } : undefined}>
            <div>
              <styled.p fontSize="14px" fontWeight="500">{t(`feedback.events.${e}`)}</styled.p>
              <Muted fontSize="12px">{t(`feedback.help.${e}`)}</Muted>
            </div>
            <styled.div display="flex" alignItems="center" gap="2" flexWrap="wrap">
              <Chip mark="check" active={prefs[e].sound} onClick={() => flip(e, 'sound')} aria-label={`${t('feedback.sound')}: ${t(`feedback.events.${e}`)}`}>{t('feedback.sound')}</Chip>
              <Chip mark="check" active={prefs[e].vibration} onClick={() => flip(e, 'vibration')} aria-label={`${t('feedback.vibration')}: ${t(`feedback.events.${e}`)}`}>{t('feedback.vibration')}</Chip>
              <styled.button type="button" onClick={() => feedback(e, { sound: true, vibration: true })} aria-label={`${t('feedback.try')}: ${t(`feedback.events.${e}`)}`}
                w="44px" h="44px" display="grid" placeItems="center" bg="transparent" borderWidth="0" borderRadius="full" color="muted" cursor="pointer" _hover={{ color: 'gray.12' }}>
                <Play size={16} weight="fill" aria-hidden />
              </styled.button>
            </styled.div>
          </styled.div>
        ))}
      </styled.div>
      <Muted fontSize="12px">{t('feedback.note')}</Muted>
    </styled.div>
  )
}
