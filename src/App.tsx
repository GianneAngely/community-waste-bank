import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { formatMoney } from './core/money'
import { emptyBook, sampleBook } from './core/sample'
import { useBook } from './store'
import { Scene } from './studio/Scene'
import { AppContext, today } from './ui'
import { Overview } from './views/Overview'
import { Passbooks } from './views/Passbooks'
import { Pickup } from './views/Pickup'
import { Reports } from './views/Reports'
import { Settings } from './views/Settings'
import { WeighIn } from './views/WeighIn'

const PAGES = [
  ['overview', 'Overview'],
  ['weigh-in', 'Weigh in'],
  ['passbooks', 'Passbooks'],
  ['pickups', 'Pickups'],
  ['reports', 'Reports'],
  ['settings', 'Settings'],
] as const

const readRoute = () => {
  const [page, id] = location.hash.slice(2).split('/')
  return { page: page || 'overview', id }
}

export function App() {
  const { book, status, save, erase } = useBook()
  const [route, setRoute] = useState(readRoute)
  const [message, setMessage] = useState('')
  const [online, setOnline] = useState(navigator.onLine)
  const timer = useRef(0)

  useEffect(() => {
    const follow = () => { setRoute(readRoute()); scrollTo(0, 0) }
    const network = () => setOnline(navigator.onLine)
    addEventListener('hashchange', follow)
    addEventListener('online', network)
    addEventListener('offline', network)
    return () => {
      removeEventListener('hashchange', follow)
      removeEventListener('online', network)
      removeEventListener('offline', network)
    }
  }, [])

  const say = useCallback((text: string) => {
    clearTimeout(timer.current)
    setMessage(text)
    timer.current = window.setTimeout(() => setMessage(''), 6000)
  }, [])

  const app = useMemo(
    () => book && { book, save, erase, say, money: (minor: number) => formatMoney(minor, book.settings.currency) },
    [book, save, erase, say],
  )

  if (status === 'loading') return null
  if (status === 'failed')
    return (
      <main className="notice">
        <h1>This browser is not letting the app save</h1>
        <p>The book is stored on this device, and private windows often block that. Open the app in a normal window.</p>
      </main>
    )
  if (!app) return <Welcome onSample={() => save(sampleBook(today()))} onEmpty={() => save(emptyBook()).then(() => { location.hash = '#/settings' })} />

  const { settings } = app.book, links = PAGES.map(([id, label]) => <a key={id} href={`#/${id}`} aria-current={route.page === id ? 'page' : undefined}>{label}</a>)
  // On the two pages with the scale, the frame floats over the picture.
  const over = !['passbooks', 'pickups', 'reports', 'settings'].includes(route.page)
  return (
    <AppContext.Provider value={app}>
      <header className={over ? 'bar over' : 'bar'}>
        <a className="name" href="#/overview">{settings.community || 'Community Waste Bank'}</a>
        {settings.isSample && <span className="sample">Sample data<span>, invented</span>. <a href="#/settings">Start your own</a></span>}
        {!online && <span className="state">Offline, still saving</span>}
        <nav aria-label="Main">{links}</nav>
        <details key={location.hash}><summary>Menu</summary><div>{links}</div></details>
      </header>
      <main>
        {route.page === 'weigh-in' ? <WeighIn householdId={route.id} />
          : route.page === 'passbooks' ? <Passbooks householdId={route.id} />
          : route.page === 'pickups' ? <Pickup />
          : route.page === 'reports' ? <Reports />
          : route.page === 'settings' ? <Settings />
          : <Overview />}
      </main>
      <div className="toast" role="status">{message && <p>{message}</p>}</div>
    </AppContext.Provider>
  )
}

function Welcome({ onSample, onEmpty }: { onSample: () => void; onEmpty: () => void }) {
  return (
    <main className="studio welcome">
      <Scene still="welcome" view="opening" motion={{ sack: 'rest', black: [21_000, 21_000], max: 50_000 }} />
      <div className="words">
        <h1 className="big">A savings account for recyclables</h1>
        <p>
          At a community waste bank, households bring sorted recyclables to be weighed. The value goes into their savings,
          and the material goes to a recycler. This app replaces the paper ledger behind it.
        </p>
        <p>It works without internet, and the book stays on this device.</p>
        <button className="go" onClick={onSample}>Try it with sample data</button>
        <p className="aside"><button onClick={onEmpty}>Start an empty book</button></p>
      </div>
    </main>
  )
}
