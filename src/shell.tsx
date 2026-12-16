// What makes this an app and not a page: one place for the screen you are on, the bar on top, the tabs,
// and the sheets that slide over it. The back button closes a sheet first and then steps back a screen.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon'
import { emptyBook } from './core/sample'
import { useApp } from './ui'

/* Screens */

const PAGES = ['overview', 'weigh-in', 'passbooks', 'pickups', 'reports', 'settings', 'more']
const readRoute = () => {
  const [page, id] = location.hash.slice(2).split('/')
  return { page: PAGES.includes(page) ? page : 'overview', id }
}

// Every screen knows how deep it is in the history, so going back never leaves the app by surprise.
let depth: number = history.state?.depth ?? 0
history.scrollRestoration = 'manual'
history.replaceState({ depth }, '')
const scrolled = new Map<number, number>()

export function useRoute() {
  const [route, setRoute] = useState(() => ({ ...readRoute(), top: 0 }))
  useEffect(() => {
    const follow = () => {
      scrolled.set(depth, scrollY)
      const known = history.state?.depth as number | undefined
      depth = known ?? depth + 1
      if (known === undefined) history.replaceState({ depth }, '')
      setRoute({ ...readRoute(), top: known === undefined ? 0 : scrolled.get(depth) ?? 0 })
    }
    addEventListener('hashchange', follow)
    return () => removeEventListener('hashchange', follow)
  }, [])
  useLayoutEffect(() => { scrollTo(0, route.top) }, [route])
  return route
}

/** One step back, or to the parent screen when this one was opened directly. */
export const goBack = (parent: string) => (depth > 0 ? history.back() : location.replace(parent))

/* Sheets: they rise from the bottom on a phone and are dialogs on a larger screen. */

const sheets: (() => void)[] = []
let opener: HTMLElement | null = null, stepping = false

addEventListener('popstate', () => {
  if (stepping) {
    stepping = false
    if (sheets.length) history.pushState({ depth, sheet: true }, '') // opened while the last one was still closing
  } else sheets.at(-1)?.()
})

function useSheet(close: () => void) {
  const latest = useRef(close)
  latest.current = close
  useEffect(() => {
    const mine = () => latest.current()
    opener ??= document.activeElement as HTMLElement
    sheets.push(mine)
    if (!history.state?.sheet) history.pushState({ depth, sheet: true }, '')
    return () => {
      sheets.splice(sheets.indexOf(mine), 1)
      setTimeout(() => {
        if (sheets.length) return // one sheet led to another
        if (history.state?.sheet) { stepping = true; history.back() }
        if (opener?.isConnected) opener.focus({ preventScroll: true })
        opener = null
      })
    }
  }, [])
}

/** From inside a sheet, to another screen. The sheet does not stay behind in the history. */
export const leaveTo = (hash: string) => location.replace(hash)

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), pulled = useRef<number | undefined>(undefined)
  const dismiss = () => {
    const sheet = ref.current
    if (!sheet || sheet.classList.contains('leaving')) return
    sheet.classList.add('leaving')
    setTimeout(onClose, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 150)
  }
  useSheet(dismiss)
  useEffect(() => {
    const sheet = ref.current!
    sheet.showModal()
    ;(sheet.querySelector<HTMLElement>('[data-first]') ?? sheet.querySelector('h2')!).focus()
    // Phones that draw their keyboard over the page: lift the sheet above it.
    const view = window.visualViewport
    const lift = () => sheet.style.setProperty('--keyboard', `${Math.max(0, innerHeight - view!.height - view!.offsetTop)}px`)
    view?.addEventListener('resize', lift)
    return () => view?.removeEventListener('resize', lift)
  }, [])
  const drag = {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse' || (e.target as Element).closest('button')) return
      pulled.current = e.clientY
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove: (e: React.PointerEvent) => { if (pulled.current !== undefined) ref.current!.style.translate = `0 ${Math.max(0, e.clientY - pulled.current)}px` },
    onPointerUp: (e: React.PointerEvent) => {
      if (pulled.current === undefined) return
      const far = e.clientY - pulled.current > 80
      pulled.current = undefined
      if (far) dismiss(); else ref.current!.style.translate = ''
    },
    onPointerCancel: () => { pulled.current = undefined; ref.current!.style.translate = '' },
  }
  return (
    <dialog ref={ref} className="over-all" aria-label={title} onCancel={(e) => { e.preventDefault(); dismiss() }} onClose={onClose}
      onClick={(e) => e.target === ref.current && dismiss()}>
      <div className="sheet-body">
        <header {...drag}>
          <h2 tabIndex={-1}>{title}</h2>
          <button type="button" className="icon-button" aria-label="Close" onClick={dismiss}><Icon name="close" /></button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

/* Bars */

export function Bar({ title, back, close, children }: {
  title: ReactNode
  /** The parent screen, on screens that have one. */
  back?: string
  close?: boolean
  children?: ReactNode
}) {
  const { book } = useApp()
  const online = useSyncExternalStore(watchNetwork, () => navigator.onLine)
  const [asking, setAsking] = useState(false)
  return (
    <header className="bar">
      {back && <button className="icon-button back" aria-label={close ? 'Close' : 'Back'} onClick={() => goBack(back)}><Icon name={close ? 'close' : 'back'} /></button>}
      <h1>{title}</h1>
      {!online && <span className="chip offline"><Icon name="offline" /><span>Offline<span className="long">, still saving</span></span></span>}
      {book.settings.isSample && <button className="chip sample" onClick={() => setAsking(true)}>Sample data</button>}
      {children}
      {asking && <StartOver onClose={() => setAsking(false)} />}
    </header>
  )
}

const watchNetwork = (tell: () => void) => {
  addEventListener('online', tell)
  addEventListener('offline', tell)
  return () => { removeEventListener('online', tell); removeEventListener('offline', tell) }
}

/** Leaves the sample data, or erases a real book. */
export function StartOver({ onClose }: { onClose: () => void }) {
  const { book, save, erase } = useApp(), { isSample } = book.settings
  const [error, setError] = useState('')
  const failed = () => setError('This device could not change the book. Try again.')
  return (
    <Sheet title={isSample ? 'This is sample data' : 'Erase this book?'} onClose={onClose}>
      <p>{isSample
        ? 'The households, weights and money in this book are invented, so you can try everything. Starting your own book removes them.'
        : 'Every household and entry on this device will be erased. This cannot be undone. Save a backup first if you may need these records.'}</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button className="primary" onClick={() => isSample
          ? save(emptyBook()).then(() => location.reload(), failed)
          : erase().then(() => leaveTo('#/'), failed)}>{isSample ? 'Start your own book' : 'Erase this book'}</button>
        <button onClick={onClose}>{isSample ? 'Keep the sample' : 'Cancel'}</button>
      </div>
    </Sheet>
  )
}

const TABS: [string, string, IconName][] = [
  ['overview', 'Overview', 'overview'], ['passbooks', 'Passbooks', 'passbooks'], ['weigh-in', 'Weigh in', 'weigh'],
  ['pickups', 'Pickups', 'pickups'], ['reports', 'Reports', 'reports'], ['settings', 'Settings', 'settings'], ['more', 'More', 'more'],
]

/** Tabs at the bottom of a phone, where Reports and Settings are under More. A sidebar on anything larger. */
export function Navigation({ page }: { page: string }) {
  const { book } = useApp()
  const here = (id: string) => id === page || (id === 'more' && (page === 'reports' || page === 'settings'))
  return (
    <nav className="tabs" aria-label="Main">
      <p>{book.settings.community || 'Community Waste Bank'}</p>
      {TABS.map(([id, label, icon]) => (
        <a key={id} className={id} href={`#/${id}`} aria-current={here(id) ? 'page' : undefined} onClick={() => id === page && scrollTo({ top: 0 })}>
          <span><Icon name={icon} /></span>{label}
        </a>
      ))}
    </nav>
  )
}

/* Installing. Browsers that can do it announce it once, early. */

interface InstallEvent extends Event { prompt: () => Promise<unknown> }
let offer: InstallEvent | undefined
const waiting = new Set<() => void>()
const setOffer = (next?: InstallEvent) => { offer = next; waiting.forEach((tell) => tell()) }
addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); setOffer(event as InstallEvent) })
addEventListener('appinstalled', () => setOffer())

export function InstallRow() {
  const ready = useSyncExternalStore((tell) => { waiting.add(tell); return () => waiting.delete(tell) }, () => offer)
  if (!ready) return null
  return (
    <section className="group">
      <ul className="rows">
        <li><button className="row" onClick={() => ready.prompt().finally(() => setOffer())}>
          <Icon name="install" /><span><strong>Install this app</strong><small>Opens from your home screen, without the browser around it</small></span>
        </button></li>
      </ul>
    </section>
  )
}
