import { openDB } from 'idb'
import { useCallback, useEffect, useState } from 'react'
import type { Book } from './core/types'

const database = openDB('community-waste-bank', 1, {
  upgrade: (db) => void db.createObjectStore('book'),
})
const tabs = new BroadcastChannel('community-waste-bank')

const load = async (): Promise<Book | undefined> => (await database).get('book', 'current')

export type Status = 'loading' | 'ready' | 'failed'

/** Keeps the book in memory and on this device. State changes only after the write succeeds. */
export function useBook() {
  const [book, setBook] = useState<Book>()
  const [status, setStatus] = useState<Status>('loading')

  useEffect(() => {
    const read = () => load().then((saved) => { setBook(saved); setStatus('ready') }, () => setStatus('failed'))
    read()
    tabs.addEventListener('message', read) // another tab saved: follow it
    return () => tabs.removeEventListener('message', read)
  }, [])

  const save = useCallback(async (next: Book) => {
    await (await database).put('book', next, 'current')
    setBook(next)
    tabs.postMessage('saved')
  }, [])

  const erase = useCallback(async () => {
    await (await database).delete('book', 'current')
    setBook(undefined)
    tabs.postMessage('saved')
  }, [])

  return { book, status, save, erase }
}
