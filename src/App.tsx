import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { formatMoney } from './core/money'
import { emptyBook, sampleBook, STARTER_MATERIALS } from './core/sample'
import { useBook } from './store'
import { AppContext, Emblem, today } from './ui'
import { Block } from './views/Material'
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
      <main className="welcome">
        <h1>This browser is not letting the app save</h1>
        <p>The book is stored on this device, and private windows often block that. Open the app in a normal window.</p>
      </main>
    )
  if (!app) return <Welcome onSample={() => save(sampleBook(today()))} onEmpty={() => save(emptyBook()).then(() => { location.hash = '#/settings' })} />

  const studio = !PAGES.some(([id]) => id === route.page && id !== 'overview') && app.book.entries.some((entry) => !entry.voided)
  return (
    <AppContext.Provider value={app}>
      {studio ? <StudioBar name={app.book.settings.community} sample={app.book.settings.isSample} online={online} /> : <>
      <header className="tarp">
        <a className="brand" href="#/overview">{app.book.settings.community || 'Community Waste Bank'}</a>
        <nav aria-label="Main">
          {PAGES.map(([id, label]) => (
            <a key={id} href={`#/${id}`} aria-current={route.page === id ? 'page' : undefined}>{label}</a>
          ))}
        </nav>
        {!online && <span className="offline">Offline, still saving</span>}
      </header>
      {app.book.settings.isSample && (
        <p className="sample-note">
          <strong>Sample data.</strong> These households, prices and weights are invented so you can try the app.{' '}
          <a href="#/settings">Start your own book</a>
        </p>
      )}
      </>}
      <main className={studio ? 'whole' : undefined}>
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
    <main className="welcome front">
      <div>
        <h1>A savings account for recyclables</h1>
        <p>
          At a community waste bank, households bring sorted recyclables to be weighed. The value goes into their savings,
          and the material goes to a recycler. This app replaces the paper ledger behind it.
        </p>
        <p>It works without internet, and the book stays on this device.</p>
        <div className="actions">
          <button className="primary" onClick={onSample}>Try it with sample data</button>
          <button onClick={onEmpty}>Start an empty book</button>
        </div>
      </div>
      <div className="display" aria-hidden="true">
        <div className="cover">
          <p className="plate">No. 0000</p>
          <Emblem />
          <p className="title">Passbook</p>
          <p className="bank">Community Waste Bank</p>
        </div>
        <div className="heap">
          {[0, 1].flatMap((row) => STARTER_MATERIALS.map(({ id, color }) => <Block key={id + row} id={id} color={color} />))}
        </div>
      </div>
    </main>
  )
}

/** The quiet frame around the Overview picture. */
function StudioBar({ name, sample, online }: { name: string; sample: boolean; online: boolean }) {
  const links = PAGES.map(([id, label]) => <a key={id} href={`#/${id}`} aria-current={id === 'overview' ? 'page' : undefined}>{label}</a>)
  return (
    <header className={`bar look-${new URLSearchParams(location.search).get('look') ?? 'scale'}`}>
      <a className="name" href="#/overview">{name || 'Community Waste Bank'}</a>
      {sample && <span className="sample">Sample data<span>, invented</span>. <a href="#/settings">Start your own</a></span>}
      {!online && <span className="state">Offline, still saving</span>}
      <nav aria-label="Main">{links}</nav>
      <details><summary>Menu</summary><div>{links}</div></details>
    </header>
  )
}
