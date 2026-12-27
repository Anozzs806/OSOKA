import type { State } from '@shared/state'
import './transition.css'

export class SongTransition {
  private banner = document.createElement('div')
  private cover = document.createElement('div')
  private previous?: HTMLElement
  private art = ''
  private palette: State['colors'] = null
  private since = 0
  private waiting = false
  private readonly reduced = matchMedia('(prefers-reduced-motion: reduce)')
  private fallback?: number
  constructor(
    root: HTMLElement,
    private refresh: () => void,
  ) {
    this.banner.className = 'song-intro'
    this.banner.hidden = true
    this.banner.innerHTML =
      '<div class="meter"><i></i><i></i><i></i><i></i><i></i></div><b></b><small></small>'
    this.cover.className = 'song-cover'
    root.prepend(this.cover)
    root.append(this.banner)
  }
  update(s: State) {
    const age = Date.now() - (s.changedAt ?? 0)
    const bridge = !!s.changedAt && age >= 0 && age < 1500 && s.anchor?.playing
    const hold = bridge && !s.art && !!this.art
    clearTimeout(this.fallback)
    if (hold) this.fallback = window.setTimeout(this.refresh, 1501 - age)
    else {
      this.palette = s.colors
      this.art = s.art
    }
    const url = s.prefs.background === 'Cover' ? this.art : ''
    if (this.cover.dataset.key !== (url ? s.track?.key : '') || (!hold && url !== this.shown)) {
      if (!hold || !url) {
        this.previous?.remove()
        this.previous = undefined
        const next = document.createElement('div')
        next.className = 'song-cover'
        next.dataset.key = url ? s.track?.key : ''
        if (url) next.style.backgroundImage = 'url("' + url + '")'
        next.style.opacity = String(1 - s.prefs.dim / 100)
        this.cover.after(next)
        const previous = this.cover
        if (bridge && url && this.shown && !this.reduced.matches) {
          const animation = next.animate([{ opacity: 0 }, { opacity: 1 - s.prefs.dim / 100 }], {
            duration: 740,
            easing: 'ease-out',
          })
          this.previous = previous
          animation.onfinish = animation.oncancel = () => {
            previous.remove()
            if (this.previous === previous) this.previous = undefined
          }
        } else previous.remove()
        this.cover = next
        this.shown = url
      }
    }
    this.cover.style.opacity = String(1 - s.prefs.dim / 100)
    const enabled = !!(
      s.prefs.titles &&
      s.prefs.lyrics &&
      s.track?.eligible &&
      s.track.title &&
      s.anchor?.playing &&
      s.changedAt &&
      age < 4200
    )
    if (!enabled) {
      this.banner.hidden = true
      this.since = 0
    } else if (this.since !== s.changedAt) {
      this.since = s.changedAt!
      this.banner.querySelector('b')!.textContent = s.track!.title
      this.banner.querySelector('small')!.textContent = s.track!.artist
      this.banner.classList.remove('compact', 'instant')
      this.banner.hidden = false
    }
    this.waiting = !s.lyrics
    this.banner.style.setProperty('--dock', s.prefs.position < 35 ? '86%' : '10%')
    return this.palette
  }
  get active() {
    return !this.banner.hidden
  }
  private shown = ''
  frame(t: number, first: number | undefined, now: number) {
    if (!this.since || this.banner.hidden) return
    const elapsed = now - this.since
    const compact = first !== undefined && t >= first - 640
    if (compact) {
      this.banner.classList.add('compact')
      this.banner.classList.toggle('instant', this.reduced.matches || t >= first! - 140)
    }
    const end = this.waiting ? 4200 : compact ? 2000 : 3200
    if (elapsed >= end) {
      this.banner.hidden = true
      return
    }
    this.banner.style.opacity = String(Math.max(0, Math.min(1, (elapsed + 24) / 240, (end - elapsed) / 460)))
  }
}
