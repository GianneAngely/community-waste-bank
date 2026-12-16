import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Motion, Scale, View } from './scale'
import type { Stage } from './stage'

// The last picture of each page, shown while its 3D starts again.
const kept = new Map<string, HTMLCanvasElement>()

// All pictures are fetched and unpacked at the start, and the same elements are used on the pages,
// so no page opens without its own.
const pictures = new Map(['overview', 'weigh-in', 'welcome'].map((name) => {
  const picture = new Image()
  picture.alt = ''
  picture.decoding = 'sync'
  picture.src = `./still-${name}.webp`
  picture.decode().catch(() => undefined)
  return [name, picture]
}))

interface Props {
  /** Names the picture in public/ that is shown until the 3D is ready. */
  still: 'overview' | 'weigh-in' | 'welcome'
  view?: View
  motion: Motion
  /** The movement plays again each time this changes. */
  turn?: number
}

/** The scale in its studio. A finished picture is there from the start and the live one fades in over it. */
export function Scene({ still, view = 'front', motion, turn = 0 }: Props) {
  const holder = useRef<HTMLDivElement>(null)
  const latest = useRef(motion)
  latest.current = motion
  const open = useRef<{ stage: Stage; scale: Scale } | undefined>(undefined)
  const played = useRef(-1)
  const [state, setState] = useState<'waiting' | 'ready' | 'flat'>('waiting')
  const { width, height } = useScreen()

  useLayoutEffect(() => {
    const box = holder.current!, canvas = document.createElement('canvas')
    const cover = kept.get(still)
    let left = false
    if (cover) box.append(cover)
    box.append(canvas)
    setState('waiting')
    Promise.all([import('./stage'), import('./scale'), document.fonts.load('700 20px "Instrument Sans Variable"', '0')])
      .then(([{ openStage }, { buildScale, scaleLook }]) => {
        if (left) return
        const slot = box.querySelector('.slot')!.getBoundingClientRect(), area = canvas.getBoundingClientRect()
        const frame = { x: slot.left + slot.width / 2 - area.left, y: slot.top + slot.height / 2 - area.top, height: slot.height }
        const scale = buildScale(), now = latest.current
        // A new window size needs a new picture, but not the same movement again.
        scale.show(played.current === turn ? { ...now, sack: now.sack === 'leave' || now.sack === 'empty' ? 'empty' : 'rest' } : now)
        played.current = turn
        const stage = openStage(canvas, scaleLook(view), scale, frame, calm(), () => setState('ready'))
        open.current = { stage, scale }
      })
      .catch((problem) => { // no 3D on this device: the text stands on its own
        console.warn(problem)
        if (left) return
        setState('flat')
        latest.current.onCount?.(latest.current.black[1])
        latest.current.onLand?.()
      })
    return () => {
      left = true
      const last = open.current?.stage.close(still === 'overview' ? 16 : 0)
      open.current = undefined
      cover?.remove()
      canvas.remove()
      if (last) kept.set(still, last)
    }
  }, [width, height, still, view])

  useEffect(() => {
    if (state === 'flat') { latest.current.onCount?.(latest.current.black[1]); latest.current.onLand?.() }
    if (!open.current || played.current === turn) return
    played.current = turn
    open.current.scale.show(latest.current)
    open.current.stage.play()
  }, [turn])

  return (
    <div className={`scene ${state}`} ref={holder} aria-hidden="true">
      <div className="slot" ref={(slot) => { const picture = pictures.get(still)!; if (slot && picture.parentNode !== slot) slot.append(picture) }} />
    </div>
  )
}

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function useScreen() {
  const read = () => ({ width: document.documentElement.clientWidth, height: innerHeight })
  const [size, setSize] = useState(read)
  useLayoutEffect(() => {
    // A phone changes its height while scrolling. Only a new width is worth a new picture there.
    const follow = () => setSize((old) => { const now = read(); return !now.width || now.width === old.width && (now.width < 900 || now.height === old.height) ? old : now })
    follow()
    addEventListener('resize', follow)
    return () => removeEventListener('resize', follow)
  }, [])
  return size
}
