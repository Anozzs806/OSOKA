import { STYLE_IDS, type StyleId } from '@shared/types'
import { defaults, type Prefs } from '@shared/state'
import { collection, sample, sampleTime, sampleDuration } from './collection'
import { Classics } from './classics'
import { Scene } from './scene'
import { play, pause } from './panel'

const get = (id: string) => document.getElementById(id)!
const btn = (id: string) => get(id) as HTMLButtonElement
const pick = (style: string) => STYLE_IDS.find((x) => x === style) ?? 'Wave'

// A low-resolution color field with fine grain. Redraw only on a style change.
function poster(canvas: HTMLCanvasElement, style: StyleId, wide = false) {
  const [, , c1, c2, c3] = collection[style]
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const a = rgb(c1),
    b = rgb(c2),
    c = rgb(c3)
  const ctx = canvas.getContext('2d')!
  const saving = document.body.classList.contains('low-power')
  const w = (canvas.width = wide ? (saving ? 760 : 1160) : saving ? 200 : 320),
    h = (canvas.height = wide ? (saving ? 284 : 420) : saving ? 116 : 186)
  const pixels = ctx.createImageData(w, h)
  const index = STYLE_IDS.indexOf(style)
  let seed = index + 7129
  for (let i = 0; i < w; i++) {
    const x = i / w
    const bend = 0.28 * Math.sin((x + 0.15) * 5 + index * 0.91) + 0.18 * Math.cos(x * 8 + index)
    const ridge = wide ? 0.39 + bend * 0.2 : 0.41 + bend * 0.65 - 0.09 * x
    const field = wide ? 0.46 + x * 0.54 : 1
    for (let j = 0; j < h; j++) {
      const y = j / h
      const d = y - ridge
      const glow = Math.exp(-((x - 0.84) ** 2 * 4 + d * d * 2.4))
      const light = Math.exp(-((x - 0.88) ** 2 * 7 + d * d * 8))
      const hair = wide ? 0 : Math.exp(-Math.abs(d) * 14) * 0.25 + Math.exp(-Math.abs(d - 0.09) * 16) * 0.09
      const blend = field * (0.18 + 0.7 * glow + 0.14 * Math.sin(x * 6 + y * 5 + index))
      const accent = field * ((wide ? 0.64 : 0.5) * light + hair)
      const shading = 1 - 0.5 * y * y - (wide ? 0.38 * (1 - field) : 0.06)
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const noise = (seed / 4294967296 - 0.5) * (wide ? 38 : 28)
      const offset = (i + j * w) * 4
      for (let k = 0; k < 3; k++) {
        const base = a[k]! + (b[k]! - a[k]!) * blend
        pixels.data[offset + k] = shading * (base + (c[k]! - base) * accent) + noise
      }
      pixels.data[offset + 3] = 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
}

export class Gallery {
  private current: StyleId = 'Wave'
  private applied: StyleId = 'Wave'
  private pending = false
  private onlyFavorites = false
  private favorites = new Set<string>()
  private tiles = new Map<StyleId, HTMLButtonElement>()
  private shown = ''
  private hero = get('hero')
  private workspace = get('workspace')
  private list = document.querySelector<HTMLElement>('.styles')!
  private filter = get('categoryFilter') as HTMLSelectElement
  private settings = false
  private demo = false
  private autoSample = true
  private forced = false
  private hasTrack = false
  private base = sampleTime
  private start = 0
  private hasLyrics = false
  private enabled = true
  private mask = ''
  private redrawImage?: () => void
  private ro: ResizeObserver
  constructor(
    private set: (v: Partial<Prefs>) => void,
    private refresh: () => void,
  ) {
    try {
      const ids: unknown = JSON.parse(localStorage.getItem('osoka.favorites') || '[]')
      if (Array.isArray(ids)) this.favorites = new Set(ids.filter((id) => STYLE_IDS.includes(id)))
    } catch {}
    const categories = new Set<string>()
    const previews = new Map<HTMLElement, () => void>()
    // Avoid mounting all shader contexts when only the first row is visible.
    const near = new Set<HTMLElement>()
    const visible = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const box = entry.target as HTMLElement
          if (entry.isIntersecting) {
            near.add(box)
            previews.get(box)?.()
          } else near.delete(box)
        }
      },
      { root: get('browse'), rootMargin: '180px' },
    )
    this.ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const box = entry.target as HTMLElement
        if (entry.contentRect.width > 0 && near.has(box)) previews.get(box)?.()
      }
    })
    for (const id of STYLE_IDS) {
      const [category] = collection[id]
      categories.add(category)
      const tile = document.createElement('button')
      tile.dataset.choice = id
      tile.title = 'Preview ' + id
      tile.innerHTML =
        '<div class="thumb"><canvas class="artwork"></canvas><div class="mini"></div><span class="tick">✓ Selected</span></div><b></b><small></small>'
      tile.querySelector('b')!.textContent = id
      tile.querySelector('small')!.textContent = category
      const dot = document.createElement('button')
      dot.title = dot.ariaLabel = id
      dot.dataset.dot = id
      dot.onclick = () => this.choose(id)
      get('dots').append(dot)
      this.tiles.set(id, tile)
      this.list.append(tile)
      const box = tile.querySelector<HTMLElement>('.mini')!
      let render: ((ms?: number) => void) | undefined
      previews.set(box, () => {
        if (!box.clientWidth || tile.hidden) return
        if (!render) {
          poster(tile.querySelector('canvas')!, id)
          const [, , , , hue] = collection[id]
          const p = { ...defaults, style: id, accent: hue, second: id === 'Record' ? '#defcee' : hue }
          const original = new Classics(box)
          const special = original.configure(p, sample, false, this.mask)
          if (id === 'Particle Image')
            this.redrawImage = () => {
              original.configure(p, sample, false, this.mask)
              render?.()
            }
          const scene = special ? null : new Scene(box.appendChild(document.createElement('div')))
          if (scene) {
            scene.el.classList.add('frozen')
            scene.el.style.setProperty('--accent', hue)
            scene.el.style.setProperty('--face', '"Inter Variable"')
          }
          const at =
            id === 'Record'
              ? 5800
              : id === 'Magnetic Rose'
                ? 15600
                : id === 'Prism'
                  ? 8600
                  : id === 'Slot Machine'
                    ? 15850
                    : sampleTime
          render = (ms = at) => {
            if (scene) {
              scene.el.style.setProperty('--size', box.clientWidth * 0.064 + 'px')
              scene.show(id, sample, ms, false)
            } else original.frame(ms, ms)
          }
        }
        render()
      })
      let start = 0,
        raf = 0
      const animate = () => {
        if (tile.hidden || document.hidden || !near.has(box) || document.body.classList.contains('low-power'))
          return
        render?.((sampleTime + performance.now() - start) % sampleDuration)
        raf = requestAnimationFrame(animate)
      }
      tile.onpointerenter = () => {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
        start = performance.now()
        cancelAnimationFrame(raf)
        animate()
      }
      tile.onpointerleave = () => {
        cancelAnimationFrame(raf)
        render?.()
      }
      this.ro.observe(box)
      visible.observe(box)
      tile.onclick = () => this.choose(id)
    }
    for (const name of categories) this.filter.add(new Option(name, name))
    this.filter.onchange = () => this.filterTiles()
    get('favorites').onclick = () => {
      this.onlyFavorites = true
      this.filterTiles()
    }
    get('all').onclick = () => {
      this.onlyFavorites = false
      this.filter.value = ''
      this.filterTiles()
    }
    get('favorite').onclick = () => {
      if (this.favorites.has(this.current)) this.favorites.delete(this.current)
      else this.favorites.add(this.current)
      try {
        localStorage.setItem('osoka.favorites', JSON.stringify([...this.favorites]))
      } catch {}
      this.filterTiles()
      this.labels()
    }
    get('apply').onclick = () => this.set({ style: this.current })
    get('backStyle').onclick = () => this.step(-1)
    get('nextStyle').onclick = () => this.step(1)
    get('expand').onclick = () => this.enlarge()
    document.querySelector<HTMLElement>('.note')!.onclick = () => {
      if (this.enabled) btn('demo').click()
    }
    get('demo').onclick = () => {
      this.autoSample = false
      if (this.demo) this.base = this.time(0)
      else this.start = performance.now()
      this.forced = this.hasLyrics && !this.demo
      this.demo = !this.demo
      this.labels()
      this.refresh()
    }
    this.hero.addEventListener('sample-control', (e) => {
      if (this.current !== 'Album Stage' || !this.testing) return
      const { key, value } = (e as CustomEvent).detail
      if (key === 'pause' || key === 'play') {
        btn('demo').click()
        return
      }
      const current = this.time(0)
      const lines = sample.lines
      const index = Math.max(
        0,
        lines.findLastIndex((line) => line.start <= current),
      )
      this.base =
        key === 'seek'
          ? Math.max(0, Math.min(value, sampleDuration - 1))
          : lines[(index + (key === 'next' ? 1 : -1) + lines.length) % lines.length]!.start
      this.start = performance.now()
      this.refresh()
    })
    document.addEventListener('keydown', (e) => {
      if (document.querySelector('dialog[open]')) return
      if (e.key === 'Escape' && this.settings) {
        show('styles')
        return
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
      if (e.key === 'Escape') {
        if (this.hero.classList.contains('large')) this.enlarge()
        else if (this.pending) this.choose(this.applied)
      }
      if (!this.settings && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault()
        this.step(e.key === 'ArrowLeft' ? -1 : 1)
      }
    })
    const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('header [data-page]'))
    const show = (id: string) => {
      const page = id === this.workspace.dataset.page ? 'styles' : id
      this.settings = page !== 'styles'
      this.workspace.dataset.page = page
      tabs.forEach((b) => {
        b.classList.toggle('chosen', this.settings && b.dataset.page === page)
        b.setAttribute('aria-expanded', String(this.settings && b.dataset.page === page))
      })
      document.querySelector('aside')!.hidden = !this.settings
      document
        .querySelectorAll<HTMLElement>('.page')
        .forEach((section) => (section.hidden = section.dataset.section !== page))
      if (this.settings) get('browse').scrollTop = 0
      this.refresh()
    }
    for (const tab of tabs)
      tab.onclick = () => {
        if (tab.dataset.page === 'styles') get('browse').scrollTop = 0
        show(tab.dataset.page!)
      }
    document.addEventListener('pointerdown', (e) => {
      if (this.settings && e.target instanceof Element && !e.target.closest('header,aside,dialog'))
        show('styles')
    })
    get('browse').onscroll = () => {
      const top = get('browse').scrollTop
      document.querySelector('header')!.classList.toggle('scrolled', top > 60)
      if (top > 20 && this.settings) show('styles')
    }
    const resize = new ResizeObserver(() => this.refresh())
    resize.observe(this.hero)
    resize.observe(get('preview'))
  }
  private filterTiles() {
    get('all').classList.toggle('chosen', !this.onlyFavorites)
    get('favorites').classList.toggle('chosen', this.onlyFavorites)
    let count = 0
    for (const [id, tile] of this.tiles) {
      tile.hidden =
        (this.onlyFavorites && !this.favorites.has(id)) ||
        !!(this.filter.value && this.filter.value !== collection[id][0])
      if (!tile.hidden) count++
    }
    get('empty').hidden = count > 0
  }
  private enlarge() {
    const on = this.hero.classList.toggle('large')
    btn('expand').title = on ? 'Close preview' : 'Expand preview'
    btn('expand').ariaLabel = btn('expand').title
    get('browse').scrollTop = 0
    get('expand').focus()
    this.refresh()
  }
  private step(delta: number) {
    const visible = STYLE_IDS.filter((id) => !this.tiles.get(id)!.hidden)
    const list = visible.length ? visible : STYLE_IDS
    const i = list.indexOf(this.current)
    this.choose(list[i < 0 ? (delta < 0 ? list.length - 1 : 0) : (i + delta + list.length) % list.length]!)
  }
  choose(id: StyleId) {
    this.pending = id !== this.applied
    this.current = id
    this.labels()
    this.refresh()
    if (!this.hero.classList.contains('large')) get('browse').scrollTop = 0
  }
  private labels() {
    const [category, detail] = collection[this.current]
    if (this.shown !== this.current) {
      this.shown = this.current
      poster(this.hero.querySelector('canvas.artwork')!, this.current, true)
      get('category').textContent = category
      get('name').textContent = this.current
      get('description').textContent = detail
      for (const dot of get('dots').children)
        dot.setAttribute('aria-current', String((dot as HTMLElement).dataset.dot === this.current))
    }
    get('pickImage').hidden = this.current !== 'Particle Image'
    get('pickImage').textContent = get('importImage').textContent = this.mask
      ? 'Replace image'
      : 'Choose image'
    get('clearImage').hidden = !this.mask
    const loved = this.favorites.has(this.current)
    const fav = btn('favorite')
    fav.classList.toggle('liked', loved)
    fav.ariaPressed = String(loved)
    fav.title = fav.ariaLabel = loved ? 'Remove from favorites' : 'Add to favorites'
    const apply = btn('apply')
    apply.disabled = !this.pending
    apply.textContent = this.pending ? 'Use style' : '✓  Selected'
    for (const [id, tile] of this.tiles) {
      tile.classList.toggle('chosen', id === this.applied)
      tile.classList.toggle('inspected', id === this.current)
      tile.ariaPressed = String(id === this.applied)
    }
    const demo = btn('demo')
    demo.hidden = !this.enabled
    if (demo.dataset.playing !== String(this.demo)) {
      demo.innerHTML = this.demo ? pause : play
      demo.dataset.playing = String(this.demo)
    }
    const label = this.demo ? (this.hasLyrics ? 'Back to song' : 'Pause test') : 'Test lyrics'
    demo.title = demo.ariaLabel = label
    document.querySelector('.note')!.textContent = this.enabled ? label : 'Lyrics off'
  }
  sync(p: Prefs, lyrics: boolean, track: boolean, mask = '') {
    if (this.mask !== mask) {
      this.mask = mask
      this.redrawImage?.()
    }
    this.applied = pick(p.style)
    if (!this.pending || this.applied === this.current) {
      this.current = this.applied
      this.pending = false
    }
    if (lyrics !== this.hasLyrics || track !== this.hasTrack || !p.lyrics) {
      this.forced = false
      this.demo = false
    }
    this.hasTrack = track
    this.hasLyrics = lyrics
    this.enabled = p.lyrics
    if (
      this.autoSample &&
      !track &&
      !lyrics &&
      this.enabled &&
      !this.demo &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      this.start = performance.now()
      this.demo = true
    }
    this.labels()
  }
  get testing() {
    return this.forced || (!this.hasLyrics && (!this.hasTrack || this.demo))
  }
  get playing() {
    return this.demo && this.testing && this.enabled
  }
  time(t: number) {
    return !this.testing
      ? t
      : (this.base + (this.playing ? performance.now() - this.start : 0)) % sampleDuration
  }
  get style() {
    return this.current
  }
}
