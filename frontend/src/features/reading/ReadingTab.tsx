import { ArrowLeft, BookOpen, Books, CaretRight, Check, PencilSimpleLine, Plus } from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { GridSkeleton, ListSkeleton } from '../../components/skeletons'
import { Badge, Button, ButtonRow, Card, CheckBall, ChoiceGroup, Eyebrow, Field, Input, Muted, ProgressBar, Sheet } from '../../components/ui'
import { useConfirm } from '../../components/ui/Confirm'
import { api, ApiError } from '../../lib/api'
import { optimistic } from '../../lib/optimistic'
import type { Book, BookChange, BookUnit, FinReward, Shelf } from '../../lib/types'
import type { LibraryBook, LibraryTheme } from './libraryTypes'
import { BOOKS_KEY, useBooks, useLibrary } from './useBooks'

const THEMES: LibraryTheme[] = ['SPIRIT', 'STOIC', 'BR', 'GROWTH']

/** Rotina > Leitura: the person's books and the ready library of classics, with progress by chapter or page. */
export function ReadingTab({ onReward }: { onReward: (r: FinReward) => void }) {
  const { t } = useTranslation()
  const { data, isLoading } = useBooks()
  const { data: library } = useLibrary()
  const [open, setOpen] = useState<string | null>(null)
  const [editing, setEditing] = useState<Book | 'new' | null>(null)
  const [shelf, setShelf] = useState(false)
  if (isLoading || !data) return <GridSkeleton cards={4} />
  const books = data.books
  const reading = books.filter((b) => !b.finishedOn)
  const finished = books.filter((b) => b.finishedOn)
  const current = books.find((b) => b.id === open) ?? null
  const libOf = (b: Book | null) => (b?.libraryKey && library?.find((l) => l.key === b.libraryKey)) || undefined

  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      {books.length === 0 ? (
        <Card display="flex" flexDirection="column" gap="5">
          <styled.div display="flex" alignItems="center" gap="3">
            <BookOpen size={28} weight="light" aria-hidden style={{ color: 'var(--accent)' }} />
            <styled.h2 fontSize="18px" fontWeight="600">{t('reading.empty.title')}</styled.h2>
          </styled.div>
          <Muted maxW="62ch" lineHeight="1.6">{t('reading.empty.body')}</Muted>
          <ButtonRow gap="3" gridTemplateColumns={{ base: '1fr', sm: 'repeat(2, max-content)' }}>
            <Button variant="solid" onClick={() => setShelf(true)}><Books size={18} weight="light" aria-hidden />{t('reading.library.open')}</Button>
            <Button variant="outline" onClick={() => setEditing('new')}><Plus size={18} weight="light" aria-hidden />{t('reading.new')}</Button>
          </ButtonRow>
        </Card>
      ) : (
        <>
          <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="3" flexWrap="wrap">
            <Muted fontSize="13px">{t('reading.count', { count: reading.length })}</Muted>
            <styled.div display="flex" gap="2">
              <Button variant="ghost" onClick={() => setShelf(true)}><Books size={18} weight="light" aria-hidden />{t('reading.library.short')}</Button>
              <Button variant="outline" onClick={() => setEditing('new')}><Plus size={18} weight="light" aria-hidden />{t('reading.new')}</Button>
            </styled.div>
          </styled.div>
          {reading.length > 0 && (
            <styled.ul className="rd-grid" listStyle="none" p="0" m="0">
              {reading.map((b) => <li key={b.id}><BookCard b={b} onOpen={() => setOpen(b.id)} /></li>)}
            </styled.ul>
          )}
          {finished.length > 0 && (
            <styled.section display="flex" flexDirection="column" gap="3">
              <Eyebrow>{t('reading.finished', { count: finished.length })}</Eyebrow>
              <styled.ul className="rd-grid" listStyle="none" p="0" m="0">
                {finished.map((b) => <li key={b.id}><BookCard b={b} onOpen={() => setOpen(b.id)} /></li>)}
              </styled.ul>
            </styled.section>
          )}
        </>
      )}
      <Sheet open={!!current} onClose={() => setOpen(null)} title={current?.title ?? ''}>
        {current && <BookSheet key={current.id} b={current} lib={libOf(current)} onReward={onReward} onEdit={() => { setEditing(current); setOpen(null) }} />}
      </Sheet>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t('reading.new') : t('reading.edit')}>
        {editing !== null && <BookForm book={editing === 'new' ? null : editing} onDone={() => setEditing(null)} onReward={onReward} />}
      </Sheet>
      <Sheet open={shelf} onClose={() => setShelf(false)} title={t('reading.library.title')}>
        {shelf && <LibraryPicker library={library} started={books} onOpen={(id) => { setShelf(false); setOpen(id) }} />}
      </Sheet>
    </styled.div>
  )
}

function progressLine(b: Book, t: TFunction) {
  return b.unit === 'PAGE' ? t('reading.pageOf', { page: b.page, total: b.total }) : t('reading.chaptersOf', { done: b.done, total: b.total })
}

function BookCard({ b, onOpen }: { b: Book; onOpen: () => void }) {
  const { t } = useTranslation()
  return (
    <styled.button type="button" onClick={onOpen} className="rd-card" data-done={b.finishedOn ? true : undefined} w="full" textAlign="left" color="inherit" cursor="pointer">
      <styled.span display="flex" alignItems="flex-start" gap="3">
        <span className="rd-spine" aria-hidden>{b.finishedOn ? <Check size={16} weight="bold" /> : <BookOpen size={18} weight="light" />}</span>
        <styled.span flex="1" minW="0" display="flex" flexDirection="column" gap="1">
          <styled.span fontSize="16px" fontWeight="600" lineClamp="2" overflowWrap="anywhere">{b.title}</styled.span>
          {b.author && <styled.span fontSize="13px" color="muted" lineClamp="1">{b.author}</styled.span>}
        </styled.span>
        <styled.span fontSize="13px" fontWeight="600" style={{ fontVariantNumeric: 'tabular-nums' }}>{b.pct}%</styled.span>
      </styled.span>
      <styled.span display="block" mt="3"><ProgressBar value={b.pct} label={b.title} /></styled.span>
      <styled.span display="flex" flexWrap="wrap" alignItems="center" gap="2" mt="2" fontSize="12px" color="muted">
        <span>{progressLine(b, t)}</span>
        {b.readToday > 0 && <Badge tone="positive">{b.unit === 'PAGE' ? t('reading.todayPages', { count: b.readToday }) : t('reading.todayChapters', { count: b.readToday })}</Badge>}
        {b.libraryKey && <Badge>{t('reading.library.badge')}</Badge>}
      </styled.span>
    </styled.button>
  )
}

/** Hands a change back to the shelf cache and the reward line; returns the book. */
/** The shelf with one book changed as the server will count it (done and % rounded down), for instant ticks. */
const shelfWith = (id: string, f: (b: Book) => Partial<Book>) => (old: unknown) => {
  const sh = old as Shelf
  return { ...sh, books: sh.books.map((x) => {
    if (x.id !== id) return x
    const n = { ...x, ...f(x) }
    const done = n.unit === 'CHAPTER' ? n.read.length : Math.min(n.page, n.total)
    return { ...n, done, pct: Math.floor(done * 100 / n.total) }
  }) }
}

function useApply(onReward: (r: FinReward) => void) {
  const qc = useQueryClient()
  return (c: BookChange) => {
    qc.setQueryData<Shelf>(BOOKS_KEY, (s) => s && { ...s, books: s.books.map((x) => x.id === c.book.id ? c.book : x) })
    if (c.reward.tokens !== 0 || c.reward.xp !== 0) {
      onReward(c.reward)
      void Promise.all([qc.invalidateQueries({ queryKey: ['gamification'] }), qc.invalidateQueries({ queryKey: ['achievements'] })])
    }
    return c.book
  }
}

function BookSheet({ b, lib, onReward, onEdit }: { b: Book; lib?: LibraryBook; onReward: (r: FinReward) => void; onEdit: () => void }) {
  const { t } = useTranslation()
  const apply = useApply(onReward)
  const [part, setPart] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [justFinished, setJustFinished] = useState(false)
  const read = new Set(b.read)

  const qc = useQueryClient()
  const tick = async (n: number, on: boolean) => {
    setError(null)
    const patch = shelfWith(b.id, (x) => ({
      read: on ? [...new Set([...x.read, n])].sort((p, q) => p - q) : x.read.filter((y) => y !== n),
      readToday: Math.max(0, x.readToday + (on ? 1 : -1)),
    }))
    const c = await optimistic(qc, [{ key: BOOKS_KEY, apply: patch }], () => api<BookChange>(`/api/books/${b.id}/chapters/${n}`, { method: 'POST', json: { read: on } }))
    if (c) { apply(c); setJustFinished(c.finished) }
  }

  if (lib && part !== null) {
    const p = lib.parts[part - 1]
    const isRead = read.has(part)
    return (
      <styled.div display="flex" flexDirection="column" gap="4">
        <styled.div><Button variant="ghost" size="sm" onClick={() => setPart(null)}><ArrowLeft size={18} weight="light" aria-hidden />{t('reading.parts')}</Button></styled.div>
        <div>
          <Muted fontSize="12px">{t('reading.partOf', { n: part, total: lib.parts.length })}</Muted>
          <styled.h3 fontSize="19px" fontWeight="600" mt="1" lineHeight="1.3">{p.t}</styled.h3>
        </div>
        <p className="rd-text">{p.s}</p>
        <section className="rd-ideas" aria-label={t('reading.ideas')}>
          <styled.h4 fontSize="14px" fontWeight="600" mb="2">{t('reading.ideas')}</styled.h4>
          <ul>{p.i.map((x, k) => <li key={k}>{x}</li>)}</ul>
        </section>
        <section className="rd-question">
          <styled.h4 fontSize="14px" fontWeight="600" mb="1">{t('reading.question')}</styled.h4>
          <p>{p.q}</p>
        </section>
        {justFinished && <Badge tone="positive">{t('reading.bookDone')}</Badge>}
        {error && <Muted role="alert" color="negative">{error}</Muted>}
        <ButtonRow>
          {isRead
            ? <Button variant="outline" onClick={() => tick(part, false)}>{t('reading.unmark')}</Button>
            : <Button variant="solid" onClick={() => tick(part, true)}><Check size={18} weight="bold" aria-hidden />{t('reading.markRead')}</Button>}
          {part < lib.parts.length && <Button variant="ghost" onClick={() => { setPart(part + 1); setJustFinished(false) }}>{t('reading.next')}<CaretRight size={18} weight="light" aria-hidden /></Button>}
        </ButtonRow>
      </styled.div>
    )
  }

  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      {b.author && <Muted fontSize="13px" mt="-2">{b.author}{lib ? `, ${lib.era}` : ''}</Muted>}
      {lib && <Muted lineHeight="1.6">{lib.about}</Muted>}
      <div>
        <ProgressBar value={b.pct} label={b.title} />
        <Muted fontSize="12px" mt="2">{progressLine(b, t)}{b.finishedOn ? `. ${t('reading.finishedOn')}` : ''}</Muted>
      </div>
      {justFinished && <Badge tone="positive">{t('reading.bookDone')}</Badge>}
      {b.unit === 'PAGE' ? <PageStepper b={b} onReward={onReward} onFinished={setJustFinished} />
        : lib ? (
          <styled.ol listStyle="none" p="0" m="0" display="flex" flexDirection="column">
            {lib.parts.map((p, k) => {
              const n = k + 1
              return (
                <li key={n} className="rd-part">
                  <button type="button" className="rd-part-check" onClick={() => tick(n, !read.has(n))}
                    aria-label={read.has(n) ? t('reading.unmarkPart', { name: p.t }) : t('reading.markPart', { name: p.t })}>
                    <CheckBall checked={read.has(n)} size={24} />
                  </button>
                  <button type="button" className="rd-part-open edge-row" onClick={() => setPart(n)}>
                    <span>{p.t}</span>
                    <CaretRight size={16} weight="light" aria-hidden />
                  </button>
                </li>
              )
            })}
          </styled.ol>
        ) : (
          <Field group label={t('reading.chaptersLabel')} hint={t('reading.chaptersHint')}>
            <div className="rd-chapters">
              {Array.from({ length: b.total }, (_, k) => k + 1).map((n) => (
                <button key={n} type="button" aria-pressed={read.has(n)} onClick={() => tick(n, !read.has(n))}
                  aria-label={t('reading.chapterN', { n })}>{n}</button>
              ))}
            </div>
          </Field>
        )}
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <styled.div><Button variant="ghost" onClick={onEdit}><PencilSimpleLine size={18} weight="light" aria-hidden />{t('reading.edit')}</Button></styled.div>
    </styled.div>
  )
}

function PageStepper({ b, onReward, onFinished }: { b: Book; onReward: (r: FinReward) => void; onFinished: (v: boolean) => void }) {
  const { t } = useTranslation()
  const apply = useApply(onReward)
  const qc = useQueryClient()
  const [page, setPage] = useState(String(b.page))
  const [error, setError] = useState<string | null>(null)
  const save = async (value: number) => {
    if (!Number.isInteger(value) || value < 0 || value > b.total) return setError(t('reading.pageRange', { total: b.total }))
    setError(null); setPage(String(value))
    const c = await optimistic(qc, [{ key: BOOKS_KEY, apply: shelfWith(b.id, () => ({ page: value })) }],
      () => api<BookChange>(`/api/books/${b.id}/page`, { method: 'PUT', json: { page: value } }))
    if (!c) { setPage(String(b.page)); return }
    const next = apply(c); setPage(String(next.page)); onFinished(c.finished)
  }
  const bump = (n: number) => save(Math.min(b.total, Number(page || 0) + n))
  return (
    <styled.div display="flex" flexDirection="column" gap="3">
      <Field label={t('reading.pageNow')} hint={t('reading.pageHint')}>
        <styled.div display="flex" gap="2">
          <Input type="number" inputMode="numeric" min={0} max={b.total} value={page} onChange={(e) => setPage(e.target.value)} flex="1" />
          <Button variant="solid" onClick={() => save(Number(page))}>{t('finance.save')}</Button>
        </styled.div>
      </Field>
      <styled.div display="flex" gap="2" flexWrap="wrap">
        {[5, 10, 20].map((n) => <Button key={n} variant="outline" size="sm" onClick={() => bump(n)}>+{n}</Button>)}
      </styled.div>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
    </styled.div>
  )
}

function BookForm({ book, onDone, onReward }: { book: Book | null; onDone: () => void; onReward: (r: FinReward) => void }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const confirm = useConfirm()
  const lib = !!book?.libraryKey
  const [title, setTitle] = useState(book?.title ?? '')
  const [author, setAuthor] = useState(book?.author ?? '')
  const [unit, setUnit] = useState<BookUnit>(book?.unit ?? 'CHAPTER')
  const [total, setTotal] = useState(String(book?.total ?? ''))
  const [error, setError] = useState<string | null>(null)
  const save = async () => {
    if (!title.trim()) return setError(t('reading.form.titleRequired'))
    const n = Number(total)
    if (!lib && (!Number.isInteger(n) || n < 1 || n > (unit === 'CHAPTER' ? 2000 : 20000))) return setError(t('reading.form.totalRange'))
    if (book && !lib && unit !== book.unit && book.done > 0 && !(await confirm(t('reading.form.unitConfirm')))) return
    try {
      const json = { title: title.trim(), author, unit, total: lib ? book!.total : n, libraryKey: book?.libraryKey ?? null }
      if (book) {
        const c = await api<BookChange>(`/api/books/${book.id}`, { method: 'PUT', json })
        if (c.reward.tokens !== 0 || c.reward.xp !== 0) onReward(c.reward)
      } else await api('/api/books', { method: 'POST', json })
      await Promise.all([qc.invalidateQueries({ queryKey: BOOKS_KEY }), qc.invalidateQueries({ queryKey: ['gamification'] })]); onDone()
    } catch (e) { setError(e instanceof ApiError ? e.message : t('auth.errors.network')) }
  }
  const remove = async () => {
    if (!book || !(await confirm(t('reading.form.deleteConfirm')))) return
    onDone()
    const id = book.id
    await optimistic(qc, [{ key: BOOKS_KEY, apply: (o) => { const sh = o as Shelf; return { ...sh, books: sh.books.filter((x) => x.id !== id) } } }],
      () => api(`/api/books/${id}`, { method: 'DELETE' }))
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Field label={t('reading.form.title')}><Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} /></Field>
      <Field label={t('reading.form.author')}><Input value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={120} /></Field>
      {!lib && (
        <>
          <Field group label={t('reading.form.unit')}>
            <ChoiceGroup<BookUnit> label={t('reading.form.unit')} value={unit} onChange={setUnit}
              options={[{ value: 'CHAPTER', label: t('reading.form.chapters') }, { value: 'PAGE', label: t('reading.form.pages') }]} />
          </Field>
          <Field label={unit === 'CHAPTER' ? t('reading.form.totalChapters') : t('reading.form.totalPages')}>
            <Input type="number" inputMode="numeric" min={1} value={total} onChange={(e) => setTotal(e.target.value)} />
          </Field>
        </>
      )}
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={save}>{t('finance.save')}</Button>
        {book && <Button variant="outline" onClick={remove}>{t('finance.delete')}</Button>}
      </ButtonRow>
    </styled.div>
  )
}

function LibraryPicker({ library, started, onOpen }: { library?: LibraryBook[]; started: Book[]; onOpen: (id: string) => void }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [theme, setTheme] = useState<'ALL' | LibraryTheme>('ALL')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (!library) return <ListSkeleton />
  const shown = theme === 'ALL' ? library : library.filter((l) => l.theme === theme)
  const begin = async (l: LibraryBook) => {
    const had = started.find((b) => b.libraryKey === l.key)
    if (had) return onOpen(had.id)
    setBusy(l.key); setError(null)
    try {
      const b = await api<Book>('/api/books', { method: 'POST', json: { title: l.title, author: l.author, unit: 'CHAPTER', total: l.parts.length, libraryKey: l.key } })
      qc.setQueryData<Shelf>(BOOKS_KEY, (s) => s && { ...s, books: [...s.books.filter((x) => x.id !== b.id), b] })
      onOpen(b.id)
    } catch { setError(t('auth.errors.network')) } finally { setBusy(null) }
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Muted fontSize="13px" lineHeight="1.5">{t('reading.library.body')}</Muted>
      <ChoiceGroup<'ALL' | LibraryTheme> label={t('reading.library.filter')} value={theme} onChange={setTheme}
        options={(['ALL', ...THEMES] as const).map((k) => ({ value: k, label: t(`reading.themes.${k}`) }))} />
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <styled.ul listStyle="none" p="0" m="0" display="flex" flexDirection="column" gap="3">
        {shown.map((l) => {
          const had = started.find((b) => b.libraryKey === l.key)
          return (
            <li key={l.key} className="rd-lib">
              <styled.div display="flex" flexDirection="column" gap="1" flex="1" minW="0">
                <styled.span fontWeight="600">{l.title}</styled.span>
                <styled.span fontSize="12px" color="muted">{l.author}, {l.era}. {t('reading.partsCount', { count: l.parts.length })}</styled.span>
                <styled.span fontSize="13px" color="muted" lineHeight="1.5" mt="1">{l.about}</styled.span>
              </styled.div>
              <Button variant={had ? 'ghost' : 'outline'} size="sm" disabled={busy === l.key} onClick={() => begin(l)}>
                {had ? t('reading.library.continue', { pct: had.pct }) : t('reading.library.start')}
              </Button>
            </li>
          )
        })}
      </styled.ul>
    </styled.div>
  )
}
