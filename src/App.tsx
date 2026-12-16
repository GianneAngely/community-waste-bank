import { useCallback, useMemo, useRef, useState } from 'react'
import { formatMoney } from './core/money'
import { emptyBook, sampleBook } from './core/sample'
import { useBook } from './store'
import { Scene } from './studio/Scene'
import { Navigation, useRoute } from './shell'
import { AppContext, today } from './ui'
import { More } from './views/More'
import { Overview } from './views/Overview'
import { Passbooks } from './views/Passbooks'
import { Pickup } from './views/Pickup'
import { Reports } from './views/Reports'
import { Settings } from './views/Settings'
import { WeighIn } from './views/WeighIn'

export function App() {
  const { book, status, save, erase } = useBook()
  const route = useRoute()
  const [message, setMessage] = useState('')
  const timer = useRef(0)

  const say = useCallback((text: string) => {
    clearTimeout(timer.current)
    setMessage(text)
    timer.current = window.setTimeout(() => setMessage(''), 5000)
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

  const { page, id } = route
  return (
    <AppContext.Provider value={app}>
      <div className={`app on-${page}`}>
        <Navigation page={page} />
        <main key={page}>
          {page === 'weigh-in' ? <WeighIn householdId={id} />
            : page === 'passbooks' ? <Passbooks householdId={id} />
            : page === 'pickups' ? <Pickup />
            : page === 'reports' ? <Reports />
            : page === 'settings' ? <Settings />
            : page === 'more' ? <More />
            : <Overview />}
        </main>
        <div className="toast" role="status">{message && <p>{message}</p>}</div>
      </div>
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
        <button className="primary go" onClick={onSample}>Try it with sample data</button>
        <button className="plain" onClick={onEmpty}>Start an empty book</button>
      </div>
    </main>
  )
}
