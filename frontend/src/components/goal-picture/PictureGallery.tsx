import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MagnifyingGlass } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { Button, Input, Muted } from '../ui'
import { ScrollRow } from '../layout/ScrollRow'
import { GOAL_PICTURES, GOAL_THEMES, readyPictureUrl, type GoalTheme, type ReadyPicture } from './pictures'
import { PICTURE_TAGS, searchPictures } from './pictureTags'

type Tab = 'all' | GoalTheme

/** The ready-made pictures: a search by what they show, theme chips (with arrows on a computer), then a grid of 16:9 thumbnails. "All" groups every theme. */
export function PictureGallery({ selected, onPick, initial }: { selected: string | null; onPick: (key: string) => void; initial?: GoalTheme }) {
  const { t, i18n } = useTranslation()
  const [tab, setTab] = useState<Tab>(initial ?? 'all')
  const [q, setQ] = useState('')
  const en = i18n.language.startsWith('en')
  const thumb = (p: ReadyPicture, n: number) => (
    <button key={p.key} type="button" className="goal-thumb" aria-pressed={selected === p.key}
      aria-label={PICTURE_TAGS[p.key]?.[en ? 1 : 0] ?? `${t(`picture.themes.${p.theme}`)} ${n}`} title={PICTURE_TAGS[p.key]?.[en ? 1 : 0]} onClick={() => onPick(p.key)}>
      <img src={readyPictureUrl(p.key)} alt="" loading="lazy" decoding="async" />
    </button>
  )
  const of = (th: GoalTheme) => GOAL_PICTURES.filter((p) => p.theme === th)
  const found = q.trim() ? searchPictures(GOAL_PICTURES, q, i18n.language, (th) => t(`picture.themes.${th}`)) : null
  return (
    <styled.div display="flex" flexDirection="column" gap="3">
      <styled.div position="relative">
        <styled.span position="absolute" left="3" top="50%" zIndex="1" color="muted" pointerEvents="none" style={{ transform: 'translateY(-50%)' }}><MagnifyingGlass size={18} weight="light" aria-hidden /></styled.span>
        <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('picture.searchPlaceholder')} aria-label={t('picture.search')} pl="10"
          onKeyDown={(e) => { if (e.key === 'Escape' && q) { e.stopPropagation(); setQ('') } }} />
      </styled.div>
      {found ? (
        <div role="region" aria-label={t('picture.search')} aria-live="polite">
          {found.length ? (
            <>
              <Muted fontSize="12px" mb="2">{t('picture.found', { count: found.length })}</Muted>
              <div className="goal-gallery">{found.map((p, i) => thumb(p, i + 1))}</div>
            </>
          ) : (
            <styled.div display="flex" flexDirection="column" alignItems="flex-start" gap="2" py="2">
              <Muted fontSize="13px">{t('picture.noMatch', { q: q.trim() })}</Muted>
              <Button size="sm" variant="outline" onClick={() => setQ('')}>{t('picture.clearSearch')}</Button>
            </styled.div>
          )}
        </div>
      ) : <>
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
      </>}
    </styled.div>
  )
}
