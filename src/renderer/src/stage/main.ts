import { forStyle } from '@shared/profiles'
import { isMagnetic } from '@shared/types'
import { SongTransition } from './transition'
import { displayMs, pausedAlbum } from '@shared/playback'
import { Gallery } from './gallery'
import { sample } from './collection'
import './panel.css'
import { Classics } from './classics'
import { wheel } from './wheel'
import './scene.css'
import './glow.css'
import './launcher.css'
import { Scene } from './scene'
import { Glow } from './glow'
import { SongClock } from './clock'
import { panel, play, pause } from './panel'
import type { Prefs, State } from '@shared/state'
import type { StyleId } from '@shared/types'

const api = window.osoka
const main = document.querySelector('main')!
const wallpaper = location.hash === '#wallpaper'
const layer = wallpaper || location.hash === '#layer'
const el = (id: string) => document.getElementById(id)!
const input = (id: string) => el(id) as HTMLInputElement
const button = (id: string) => el(id) as HTMLButtonElement
document.body.className = wallpaper ? 'wallpaper' : layer ? 'layer' : 'panel'
if (!layer) main.innerHTML = panel
const host = layer ? main : el('preview')
const scene = new Scene(layer ? main.appendChild(document.createElement('div')) : el('scene'))
const originals = new Classics(host)
let classic = false
const glow = new Glow(layer ? host : el('hero'))
const transition = layer
  ? new SongTransition(host, () => {
      if (state && !state.suspended && !main.hidden) {
        layout()
        schedule()
      }
    })
  : null
let state: State
let clock = new SongClock()
let frame = 0
let lastFrame = -Infinity
let offscreen = false
let oldArt = ''
let lastBackground: string | undefined
const placeholder = layer ? '' : el('cover').innerHTML
const time = (ms: number) =>
  Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0')
let visual: Prefs
function set(v: Partial<Prefs> & { resetStyle?: boolean }) {
  api.send('settings', { ...v, profile: gallery?.style })
}
function appearance() {
  return gallery ? forStyle(state.prefs, state.profiles, gallery.style) : state.prefs
}
const gallery = layer
  ? null
  : new Gallery(set, () => {
      if (state && !state.suspended) {
        layout()
        schedule()
      }
    })
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
let pointerUntil = 0
function tilt(x = 0, y = 0, clientX?: number, clientY?: number) {
  const enabled =
    !!state?.prefs.lyrics && !reduced.matches && !state.suspended && (!wallpaper || !main.hidden)
  const moving =
    enabled &&
    visual?.pointer &&
    !(visual.style === 'Album Stage' && document.querySelector('.album-time input:active'))
  const interactive = enabled && visual?.particlePointer && isMagnetic(gallery?.style ?? state.prefs.style)
  originals.pointer(
    interactive && clientX !== undefined ? clientX : null,
    clientY ?? 0,
    interactive && clientX === undefined,
  )
  if (gallery && interactive && clientX !== undefined) {
    pointerUntil = performance.now() + 800
    if (!frame) frame = requestAnimationFrame(loop)
  }
  drift(moving ? x : 0, moving ? y : 0)
}
function drift(x = 0, y = 0) {
  host.style.setProperty('--drift-x', x + 'px')
  host.style.setProperty('--drift-y', y + 'px')
  host.style.setProperty('--lean', (isMagnetic(gallery?.style ?? state.prefs.style) ? 0 : x / 36) + 'deg')
}
if (wallpaper)
  api.tilt((x, y) => {
    if (Math.abs(x) > 1 || Math.abs(y) > 1) tilt()
    else tilt(x * 22, y * 14, ((x + 1) * innerWidth) / 2, ((y + 1) * innerHeight) / 2)
  })
else {
  const area = layer ? main : el('hero')
  area.onpointermove = (e) => {
    const rect = host.getBoundingClientRect()
    const axis = (at: number, start: number, length: number) =>
      Math.max(-1, Math.min(1, ((at - start) / Math.max(1, length)) * 2 - 1))
    tilt(
      axis(e.clientX, rect.left, rect.width) * 23,
      axis(e.clientY, rect.top, rect.height) * 13,
      e.clientX,
      e.clientY,
    )
  }
  area.onpointerleave = () => tilt()
}
reduced.onchange = () => tilt()
const updateWheel = layer ? null : wheel(set)
const prefs = Array.from(document.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-pref]'))
function options(k: string, choices: State['sources'], selected: string) {
  const node = document.querySelector<HTMLSelectElement>('[data-pref="' + k + '"]')!
  const key = JSON.stringify(choices)
  if (node.dataset.key !== key) {
    node.dataset.key = key
    node.replaceChildren(...choices.map((c) => new Option(c.label, c.id)))
  }
  node.value = selected
}
function volume(v: number) {
  if (layer) return
  const slider = input('volume')
  slider.disabled = v < 0
  if (!slider.matches(':active')) slider.value = String(Math.max(0, v))
  el('volumeOut').textContent = v < 0 ? '—' : slider.value + '%'
}
function controls() {
  const { prefs: p } = state
  const auto = [{ id: '', label: 'Automatic' }, ...state.sources]
  if (p.source && !auto.some((s) => s.id === p.source))
    auto.push({ id: p.source, label: 'Selected source offline' })
  options('source', auto, p.source)
  options('display', state.monitors, p.display)
  gallery?.sync(p, !!state.lyrics, !!state.track, state.particleMask)
  updateStyleInputs(appearance())
  playerControls()
}
function updateStyleInputs(p: Prefs) {
  el('profileName').textContent = p.style
  el('albumLayout').hidden = p.style !== 'Album Stage'
  el('vertical').hidden = p.style === 'Album Stage'
  updateWheel?.(p)
  for (const node of prefs) {
    const k = node.dataset.pref as keyof Prefs
    if (node instanceof HTMLInputElement && node.type === 'checkbox') node.checked = !!p[k]
    else if (!node.matches(':active')) node.value = String(p[k])
    if (node.type === 'range')
      el(k + 'Out').textContent =
        k === 'offset'
          ? (p.offset / 10).toFixed(1) + ' s'
          : String(p[k]) +
            (k === 'colorCount'
              ? ''
              : k === 'dim' ||
                  k === 'position' ||
                  ['balance', 'coverX', 'coverY', 'coverSize', 'lyricX', 'lyricY'].includes(k)
                ? '%'
                : ' px')
  }
}
function playerControls() {
  const { track: t, prefs: p, anchor, controls: c } = state
  el('playerName').textContent = state.player || (t ? 'Windows Media' : 'No active player')
  const linked = !!(t && anchor && anchor.trackKey === t.key)
  const ready = linked && p.lyrics && !!state.lyrics
  el('syncState').textContent = ready
    ? anchor?.playing
      ? 'Synced'
      : 'Synced · paused'
    : linked
      ? 'Connected'
      : 'Waiting'
  el('syncState').dataset.ok = String(ready)
  const check = (id: string, ok: boolean, label: string) => {
    el(id).dataset.ok = String(ok)
    el(id).textContent = label
  }
  check('sessionInfo', linked, linked ? 'Track and position connected' : 'Waiting for playback data')
  check('artInfo', !!state.art, state.art ? 'Album cover available' : 'No cover from player')
  check(
    'lyricInfo',
    ready,
    !p.lyrics
      ? 'Lyrics off'
      : ready
        ? state.lyrics?.wordTiming === 'native'
          ? 'Word timing available'
          : 'Line timing · estimated words'
        : 'Waiting for timed lyrics',
  )
  el('sourceState').dataset.state = anchor?.playing ? 'playing' : t ? 'paused' : 'offline'
  el('sourceState').title =
    (anchor?.playing ? 'Playing' : t ? 'Paused' : 'No player') + ' · Player and lyric timing'
  el('timing').textContent = (p.offset / 10).toFixed(1) + ' s'
  button('earlier').disabled = p.offset <= -100
  button('later').disabled = p.offset >= 100
  el('playback').textContent = anchor?.playing ? 'Playing' : t ? 'Paused' : 'Offline'
  el('hostError').hidden = !state.desktopError
  el('wallpaper').classList.toggle('chosen', p.mode === 'Wallpaper')
  el('full').classList.toggle('chosen', p.mode === 'Fullscreen')
  el('title').textContent = t?.title || 'Waiting for music'
  el('artist').textContent = t?.artist || 'Start playback'
  el('status').textContent = !p.lyrics
    ? 'Lyrics off'
    : state.lyrics && state.status === 'Lyrics off'
      ? 'Timed lyrics ready'
      : state.status
  if (ready && state.status.includes(' · '))
    el('status').textContent = 'Lyrics from ' + state.status.split(' · ')[0]
  document.querySelector('.track')!.classList.toggle('playing', !!t)
  if (oldArt !== state.art) {
    oldArt = state.art
    const img = new Image()
    img.alt = 'Album cover'
    if (oldArt) {
      img.src = oldArt
      el('cover').replaceChildren(img)
    } else el('cover').innerHTML = placeholder
  }
  const action = anchor?.playing ? 'pause' : 'play'
  button('play').innerHTML = anchor?.playing ? pause : play
  button('play').title = anchor?.playing ? 'Pause' : 'Play'
  button('play').ariaLabel = button('play').title
  button('play').disabled = !c.includes(action) && !c.includes('toggle')
  button('previous').disabled = !c.includes('previous')
  button('next').disabled = !c.includes('next')
  input('seek').disabled = !c.includes('seek') || !t?.durationMs
  input('seek').max = String(t?.durationMs || 1)
  el('duration').textContent = time(t?.durationMs ?? 0)
  button('search').disabled = button('open').disabled = !t || !p.lyrics
  button('full').disabled = !p.light && !p.lyrics
  volume(state.volume)
}
function layout() {
  if (!state) return
  const p = appearance()
  if (gallery && p.style !== visual?.style) updateStyleInputs(p)
  visual = p
  const scale = layer ? 1 : Math.min(host.clientWidth / 920, host.clientHeight / 470)
  const root = scene.el.style
  root.setProperty('--size', Math.max(12, p.size * scale) + 'px')
  root.setProperty('--face', p.font === 'Inter' ? '"Inter Variable"' : p.font)
  root.setProperty('--ink', p.ink)
  root.setProperty('--accent', p.accent)
  root.transform = 'translateY(' + (p.position - 50) + '%)'
  if (!p.pointer || !p.lyrics || reduced.matches) drift()
  if (!p.particlePointer || !p.lyrics || reduced.matches) {
    originals.pointer(null, 0)
    pointerUntil = 0
  }
  classic = originals.configure(
    p,
    gallery?.testing ? null : state.lyrics,
    !!gallery?.testing,
    state.particleMask,
    state,
    !!gallery?.playing,
  )
  root.display = p.lyrics && !classic ? '' : 'none'
  const album = p.lyrics && p.style === 'Album Stage' && !!state.track
  const cover =
    album && p.albumBackdrop && !!(state.art || (state.changedAt && Date.now() - state.changedAt < 1500))
  const background = layer ? host : el('hero')
  background.classList.toggle('album-cover-active', cover)
  const surface = album
    ? { ...state, prefs: { ...p, background: cover ? 'Cover' : p.background, titles: false } }
    : state
  const palette = transition ? transition.update(surface) : state.colors
  const colors = p.art ? palette : null
  glow.el.hidden = !p.light
  glow.paint(p, colors, layer ? 1 : Math.min(1, el('hero').clientWidth / 1300))
  host.style.setProperty('--backdrop', p.backdrop)
  host.style.setProperty('--wash', colors?.lyric ?? p.accent)
  host.style.setProperty('--sunset', colors?.highlight ?? p.second)
  const dim = 'rgba(0,0,0,' + p.dim / 100 + ')'
  const image =
    !layer && (cover || p.background === 'Cover') && state.art
      ? 'url("' + state.art + '") center / cover '
      : ''
  const base =
    !cover && p.background === 'Transparent' ? (wallpaper ? 'transparent' : '') : image + p.backdrop
  const bg = base ? 'linear-gradient(' + dim + ',' + dim + '),' + base : ''
  if (lastBackground !== bg) {
    background.style.background = bg
    lastBackground = bg
  }
  if (!layer) {
    const poster = background.querySelector<HTMLElement>('.artwork')!
    poster.hidden = !!base
    poster.style.filter = 'brightness(' + (1 - p.dim / 100) + ')'
  }
  if (layer && !wallpaper) {
    main.classList.toggle('full', p.mode === 'Fullscreen')
    main.title = p.mode === 'Fullscreen' ? 'Click to return to OSOKA' : ''
  }
}
let lastZones = ''
function sendZones(enabled: boolean) {
  if (!wallpaper) return
  const boxes: number[] = []
  if (enabled)
    for (const node of main.querySelectorAll<HTMLButtonElement | HTMLInputElement>(
      '.album-controls button,.album-time input',
    )) {
      if (node.disabled) {
        boxes.push(0, 0, 0, 0)
        continue
      }
      const r = node.getBoundingClientRect()
      boxes.push(r.left / innerWidth, r.top / innerHeight, r.right / innerWidth, r.bottom / innerHeight)
    }
  const values = boxes.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 10000))
  const signature = values.join(',')
  if (signature !== lastZones) {
    lastZones = signature
    api.albumZones(values)
  }
}
function draw() {
  const t = clock.now(performance.now(), Date.now())
  const ms = state.anchor ? Math.max(0, t + state.prefs.offset * 100) : 0
  const now = performance.now()
  const at = gallery?.time(t) ?? t
  transition?.frame(t, state.lyrics?.lines[0]?.start, Date.now())
  if (layer && !wallpaper) {
    const fallback =
      state.prefs.lyrics && state.prefs.style !== 'Album Stage' && !state.lyrics && !transition?.active
        ? (state.track?.title ?? '')
        : ''
    if (main.dataset.fallback !== fallback) main.dataset.fallback = fallback
  }
  if (layer || el('workspace').dataset.page === 'light' || el('hero').classList.contains('large'))
    glow.draw(now, !!state.anchor?.playing || !!gallery?.playing)
  if (classic) originals.frame(at, now)
  else if (state.prefs.lyrics)
    scene.show(
      gallery?.style ?? (state.prefs.style as StyleId),
      gallery?.testing ? sample : state.lyrics,
      at,
      false,
    )
  if (wallpaper)
    sendZones(
      state.prefs.style === 'Album Stage' &&
        state.prefs.mode === 'Wallpaper' &&
        state.prefs.lyrics &&
        !main.hidden &&
        !state.suspended,
    )
  if (!layer && !input('seek').matches(':active')) {
    if (Math.abs(input('seek').valueAsNumber - ms) >= 100) input('seek').value = String(ms)
    if (el('elapsed').textContent !== time(ms)) el('elapsed').textContent = time(ms)
  }
}
function clearInactiveWallpaper() {
  if (!wallpaper) return false
  const hide =
    !!state.suspended ||
    !(state.prefs.lyrics || state.prefs.light) ||
    (displayMs(state.track, state.anchor) <= 0 && !pausedAlbum(state))
  if (main.hidden !== hide) main.hidden = hide
  if (hide) {
    sendZones(false)
    cancelAnimationFrame(frame)
    frame = 0
  }
  return hide
}
function loop(now: number) {
  frame = 0
  if (clearInactiveWallpaper()) return
  if (state.suspended || offscreen) return
  if ((!state.anchor?.playing && !gallery?.playing) || (!wallpaper && document.hidden)) {
    if (!pointerUntil) return
    if (performance.now() >= pointerUntil) {
      pointerUntil = 0
      draw()
      return
    }
  }
  const interval = 1000 / 30
  if (!state.prefs.lowPower || now - lastFrame >= interval - 0.5) {
    lastFrame = now
    draw()
  }
  frame = requestAnimationFrame(loop)
}
function schedule() {
  if (clearInactiveWallpaper()) return
  cancelAnimationFrame(frame)
  frame = 0
  if (offscreen) return
  scene.el.classList.toggle('frozen', !state.anchor?.playing && !gallery?.playing)
  draw()
  if (
    (state.anchor?.playing || gallery?.playing || pointerUntil > performance.now()) &&
    !state.suspended &&
    (wallpaper || !document.hidden)
  )
    frame = requestAnimationFrame(loop)
}
if (layer && !wallpaper) {
  main.onclick = () => {
    if (state.prefs.mode === 'Fullscreen') api.send('dismiss')
  }
  window.onkeydown = (e) => {
    if (e.key === 'Escape') api.send('dismiss')
  }
} else if (!layer) {
  new IntersectionObserver(
    ([entry]) => {
      if (!entry || offscreen === !entry.isIntersecting) return
      offscreen = !entry.isIntersecting
      if (state && !state.suspended) schedule()
    },
    { root: el('browse') },
  ).observe(el('hero'))
  el('resetStyle').onclick = () => set({ resetStyle: true })
  el('resetAlbum').onclick = () => set({ coverX: 20, coverY: 50, lyricX: 72, lyricY: 50, coverSize: 100 })
  el('pickImage').onclick = el('importImage').onclick = () => api.send('importImage')
  el('clearImage').onclick = () => api.send('clearImage')
  for (const node of prefs)
    node.oninput = () => {
      const val =
        node instanceof HTMLInputElement && node.type === 'checkbox'
          ? node.checked
          : node.type === 'range'
            ? Number(node.value)
            : node.value
      set({ [node.dataset.pref!]: val })
    }
  el('earlier').onclick = () => set({ offset: state.prefs.offset - 1 })
  el('later').onclick = () => set({ offset: state.prefs.offset + 1 })
  el('resetTiming').onclick = () => set({ offset: 0 })
  el('previous').onclick = () => api.send('previous')
  el('next').onclick = () => api.send('next')
  el('play').onclick = () => {
    const act = state.anchor?.playing ? 'pause' : 'play'
    api.send(state.controls.includes(act) ? act : 'toggle')
  }
  input('seek').oninput = () => (el('elapsed').textContent = time(input('seek').valueAsNumber))
  input('seek').onchange = () => api.send('seek', input('seek').valueAsNumber)
  input('volume').oninput = () => {
    el('volumeOut').textContent = input('volume').value + '%'
    api.send('volume', input('volume').valueAsNumber)
  }
  el('full').onclick = () => set({ mode: 'Fullscreen' })
  el('wallpaper').onclick = () => set({ mode: 'Wallpaper' })
  el('open').onclick = () => api.send('file')
  el('folder').onclick = () => api.send('folder')
  const dialog = document.querySelector('dialog')!
  el('search').onclick = () => {
    input('artistQuery').value = state.track?.artist ?? ''
    input('titleQuery').value = state.track?.title ?? ''
    dialog.showModal()
  }
  el('cancel').onclick = () => dialog.close()
  document.querySelector('form')!.onsubmit = (e) => {
    e.preventDefault()
    api.send('search', { artist: input('artistQuery').value, title: input('titleQuery').value })
    dialog.close()
  }
}
api.subscribe(
  (s) => {
    if (!layer && state?.track?.key !== s.track?.key) document.querySelector('dialog')?.close()
    if (!s.anchor) clock = new SongClock()
    else if (
      state?.anchor?.atEpochMs !== s.anchor.atEpochMs ||
      state?.anchor?.playing !== s.anchor.playing ||
      state.anchor.trackKey !== s.anchor.trackKey ||
      state.anchor.rate !== s.anchor.rate ||
      state.anchor.positionMs !== s.anchor.positionMs
    )
      clock.setAnchor(s.anchor, performance.now(), Date.now())
    const imported = state && s.imageRevision !== state.imageRevision && s.particleMask
    state = s
    document.body.classList.toggle('low-power', s.prefs.lowPower)
    clock.setOffset(s.prefs.offset * 100)
    if (!layer) controls()
    if (gallery && imported) {
      if (el('workspace').dataset.page !== 'styles')
        document.querySelector<HTMLButtonElement>('header .brand')?.click()
      gallery.choose('Particle Image')
    }
    scene.el.classList.toggle('frozen', !s.anchor?.playing)
    if (clearInactiveWallpaper()) {
      tilt()
      return
    }
    if (s.suspended) {
      cancelAnimationFrame(frame)
      frame = 0
      scene.el.classList.add('frozen')
      return
    }
    layout()
    schedule()
  },
  (v, r) => {
    if (!state || state.suspended) return
    if (v !== state.volume) {
      state.volume = v
      volume(v)
    }
    if (state.anchor?.playing && state.prefs.light) glow.pulse(r)
  },
)
document.onvisibilitychange = () => {
  if (state && !state.suspended) schedule()
}
window.onresize = () => {
  if (state && !state.suspended) {
    layout()
    schedule()
  }
}
api.send('ready')
