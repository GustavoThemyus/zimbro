import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { ScrollRow } from '../layout/ScrollRow'
import { GOAL_PICTURES, GOAL_THEMES, readyPictureUrl, type GoalTheme, type ReadyPicture } from './pictures'

type Tab = 'all' | GoalTheme

/** The ready-made pictures: theme chips (with arrows on a computer), then a grid of 16:9 thumbnails. "All" groups every theme. */
export function PictureGallery({ selected, onPick, initial }: { selected: string | null; onPick: (key: string) => void; initial?: GoalTheme }) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<Tab>(initial ?? 'all')
  const thumb = (p: ReadyPicture, n: number) => (
    <button key={p.key} type="button" className="goal-thumb" aria-pressed={selected === p.key}
      aria-label={`${t(`picture.themes.${p.theme}`)} ${n}`} onClick={() => onPick(p.key)}>
      <img src={readyPictureUrl(p.key)} alt="" loading="lazy" decoding="async" />
    </button>
  )
  const of = (th: GoalTheme) => GOAL_PICTURES.filter((p) => p.theme === th)
  return (
    <styled.div display="flex" flexDirection="column" gap="3">
      <ScrollRow className="goal-themes" role="tablist" aria-label={t('picture.ready')} prevLabel={t('picture.prevThemes')} nextLabel={t('picture.nextThemes')}>
        {(['all', ...GOAL_THEMES] as Tab[]).map((th) => (
          <button key={th} type="button" role="tab" aria-selected={tab === th} className="goal-theme edge-chip" onClick={() => setTab(th)}>{t(`picture.themes.${th}`)}</button>
        ))}
      </ScrollRow>
      <div role="tabpanel" aria-label={t(`picture.themes.${tab}`)}>
        {tab === 'all' ? (
          <div className="goal-gallery-all">
            {GOAL_THEMES.map((th) => (
              <Fragment key={th}>
                <h4 className="goal-gallery-head">{t(`picture.themes.${th}`)}</h4>
                <div className="goal-gallery">{of(th).map((p, i) => thumb(p, i + 1))}</div>
              </Fragment>
            ))}
          </div>
        ) : <div className="goal-gallery">{of(tab).map((p, i) => thumb(p, i + 1))}</div>}
      </div>
    </styled.div>
  )
}
