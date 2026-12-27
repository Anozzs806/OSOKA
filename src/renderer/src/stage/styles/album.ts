import type { State } from '@shared/state'
import { activeLineIndex, type LyricsModel } from '../model'
import type { StageStyle } from './types'
import { wordInLine, wordProgress } from './common'
import { sampleDuration } from '../collection'
import '../album.css'

const stamp = (ms: number) =>
  Math.floor(ms / 60000) + ':' + String(Math.floor((ms / 1000) % 60)).padStart(2, '0')
const svg = (path: string) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="' + path + '"/></svg>'
const pause = svg('M5 4H10V20H5ZM14 4H19V20H14Z')
const play = svg('M6 3L21 12L6 21Z')
const prev = svg('M4 5H7V19H4ZM20 4L8 12L20 20Z')
const next = svg('M17 5H20V19H17ZM4 4L16 12L4 20Z')
export function album(): StageStyle {
  const el = document.createElement('section')
  el.className = 'album-stage'
  el.innerHTML = `<div class="record-side"><div class="sleeve"><div class="sunset"><i></i></div><img alt="Album cover" hidden/></div>
 <strong></strong><small></small><div class="album-controls">
 <button aria-label="Previous track" title="Previous track">${prev}</button>
 <button aria-label="Play"></button>
 <button aria-label="Next track" title="Next track">${next}</button>
 </div>
 <div class="album-time"><time></time><input type="range" min="0" step="100" aria-label="Seek in track"><time></time></div></div>
 <div class="album-lines"></div>`
  const title = el.querySelector('strong')!,
    artist = el.querySelector('small')!,
    img = el.querySelector('img')!
  const lines = el.querySelector<HTMLElement>('.album-lines')!
  const [previous, toggle, forward] = Array.from(el.querySelectorAll('button')) as [
    HTMLButtonElement,
    HTMLButtonElement,
    HTMLButtonElement,
  ]
  const seek = el.querySelector('input')!
  const stamps = el.querySelectorAll('time')
  let model: LyricsModel | null = null,
    index = -2,
    active: HTMLElement[] = [],
    duration = 0,
    playing = false,
    source = '',
    last = -1,
    offset = 0,
    status = ''
  const fallback = el.querySelector<HTMLElement>('.sunset')!
  img.onload = () => {
    fallback.hidden = !!source
  }
  img.onerror = () => {
    fallback.hidden = false
    img.hidden = true
  }
  let sampleControls = false
  const send = (key: 'play' | 'pause' | 'toggle' | 'next' | 'previous' | 'seek', v?: number) =>
    sampleControls
      ? el.dispatchEvent(new CustomEvent('sample-control', { bubbles: true, detail: { key, value: v } }))
      : window.osoka.send(key, v)
  previous.onclick = () => send('previous')
  forward.onclick = () => send('next')
  seek.onchange = () => send('seek', seek.valueAsNumber)
  seek.oninput = () => (stamps[0]!.textContent = stamp(seek.valueAsNumber))
  el.querySelectorAll('.album-controls,.album-time').forEach((node) =>
    node.addEventListener('click', (e) => e.stopPropagation()),
  )
  function update(s?: State, demo = true) {
    const t = demo ? null : s?.track
    const art = demo ? '' : (s?.art ?? '')
    if (art !== source) {
      source = art
      fallback.hidden = !!art
      if (art) img.src = art
      else img.removeAttribute('src')
      img.hidden = !art
    }
    title.textContent = t?.title || (demo ? 'Light in motion' : 'Waiting for music')
    artist.textContent = t?.artist || (demo ? 'OSOKA Studio' : '')
    duration = demo ? sampleDuration : (t?.durationMs ?? 0)
    offset = demo ? 0 : (s?.prefs.offset ?? 0) * 100
    status = demo ? '' : (s?.status ?? '')
    sampleControls = demo && !!el.closest('#preview')
    playing = demo ? document.getElementById('demo')?.dataset.playing === 'true' : !!s?.anchor?.playing
    toggle.innerHTML = playing ? pause : play
    toggle.title = toggle.ariaLabel = playing ? 'Pause' : 'Play'
    const caps = sampleControls
      ? ['play', 'pause', 'next', 'previous', 'seek']
      : demo
        ? []
        : (s?.controls ?? [])
    const key = playing ? 'pause' : 'play'
    toggle.onclick = () => send(caps.includes(key) ? key : 'toggle')
    previous.ariaLabel = previous.title = sampleControls ? 'Previous sample line' : 'Previous track'
    forward.ariaLabel = forward.title = sampleControls ? 'Next sample line' : 'Next track'
    previous.disabled = !caps.includes('previous')
    forward.disabled = !caps.includes('next')
    toggle.disabled = !caps.includes(key) && !caps.includes('toggle')
    seek.disabled = !caps.includes('seek') || !duration
    seek.max = String(duration || 1)
    stamps[1]!.textContent = duration ? stamp(duration) : '–:––'
    last = -1
    if (!model) lines.textContent = status
  }
  function show(i: number) {
    const row = model!.lines[i]!
    active = []
    lines.replaceChildren()
    for (let j = Math.max(0, i - 1); j <= i + 2 && j < model!.lines.length; j++) {
      const line = model!.lines[j]!
      const p = document.createElement('p')
      p.dir = 'auto'
      p.className = j < i ? 'past' : j === i ? 'current' : 'future'
      if (j === i && row.words.length) {
        for (const w of row.words) {
          const word = document.createElement('span')
          word.textContent = w.text
          if (active.length) p.append(' ')
          p.append(word)
          active.push(word)
        }
      } else p.textContent = line.text
      lines.append(p)
    }
  }
  return {
    mount(root) {
      root.append(el)
      update()
    },
    setMedia: update,
    setMode() {},
    setPalette(p) {
      el.style.setProperty('--paper', p.lyric)
      el.style.setProperty('--beat', p.highlight)
    },
    setLyrics(m) {
      model = m
      index = -2
      if (!model) lines.textContent = status
    },
    frame({ songMs: t }) {
      const position = Math.max(0, t - offset)
      if (Math.floor(position / 100) !== last && !seek.matches(':active')) {
        last = Math.floor(position / 100)
        seek.value = String(position)
        seek.style.setProperty('--played', duration ? Math.min(100, (position / duration) * 100) + '%' : '0%')
        stamps[0]!.textContent = stamp(position)
      }
      if (!model?.lines.length) return false
      const i = Math.max(0, activeLineIndex(model, t))
      if (index !== i) {
        show(i)
        index = i
      }
      const row = model.lines[i]!
      const k = wordInLine(row, t)
      active.forEach((span, n) => {
        const pct = n < k ? 100 : n > k ? 0 : Math.round(wordProgress(row.words[n]!, t) * 100)
        const value = pct + '%'
        if (span.style.getPropertyValue('--fill') !== value) span.style.setProperty('--fill', value)
        span.classList.toggle('singing', n === k)
      })
      return true
    },
    destroy() {
      el.remove()
    },
  }
}
