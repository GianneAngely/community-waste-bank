// Draws the pictures that are shown until the 3D is ready: public/still-*.webp. Needs Chrome. Run it after
// changing the scale or its light: node tools/stills.mjs
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createServer } from 'vite'

const server = await (await createServer({ server: { port: 4499, hmr: false } })).listen()
const chrome = spawn(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', '--remote-debugging-port=9498', `--user-data-dir=${mkdtempSync(tmpdir() + '/stills-')}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' })
const wait = (ms) => new Promise((done) => setTimeout(done, ms))
let page
while (!page) { await wait(250); page = await fetch('http://127.0.0.1:9498/json').then(async (r) => (await r.json()).find((t) => t.type === 'page'), () => undefined) }
const socket = new WebSocket(page.webSocketDebuggerUrl), waiting = new Map()
await new Promise((done) => { socket.onopen = done })
socket.onmessage = ({ data }) => { const { id, result } = JSON.parse(data); waiting.get(id)?.(result) }
let calls = 0
const call = (method, params) => new Promise((done) => { waiting.set(++calls, done); socket.send(JSON.stringify({ id: calls, method, params })) })

await call('Page.navigate', { url: 'http://localhost:4499/' })
await wait(4000)
// The slot on the page is 1 high and the picture around it 2.8 by 2.6, so it covers every screen. See .slot img in studio.css.
const HIGH = 900
const stills = {
  overview: ['front', { sack: 'empty', black: [0, 0], red: [0, 0], max: 1_000_000 }],
  'weigh-in': ['front', { sack: 'empty', black: [0, 0], max: 10_000 }],
  welcome: ['opening', { sack: 'rest', black: [21_000, 21_000], max: 50_000 }],
}
for (const [name, [view, motion]] of Object.entries(stills)) {
  const { result, exceptionDetails } = await call('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async () => {
    const [{ openStage }, { buildScale, scaleLook }] = await Promise.all([import('/src/studio/stage.ts'), import('/src/studio/scale.ts')])
    await document.fonts.load('700 20px "Instrument Sans Variable"', '0')
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'position:fixed;left:0;top:0;width:${HIGH * 2.8}px;height:${HIGH * 2.6}px'
    document.body.append(canvas)
    const scale = buildScale()
    scale.show(${JSON.stringify(motion)})
    const stage = openStage(canvas, scaleLook('${view}'), scale, { x: ${HIGH * 1.4}, y: ${HIGH * 1.3}, height: ${HIGH} }, true, () => {})
    await new Promise((done) => setTimeout(done, 1500))
    const picture = stage.close(72).toDataURL('image/webp', 0.86)
    canvas.remove()
    return picture
  })()` })
  if (exceptionDetails) throw new Error(exceptionDetails.exception.description)
  writeFileSync(`public/still-${name}.webp`, Buffer.from(result.value.split(',')[1], 'base64'))
}
chrome.kill()
await server.close()
process.exit()
