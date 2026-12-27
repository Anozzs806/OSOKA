import { album } from './styles/album'
import { isMagnetic } from '@shared/types'
import { magnetic } from './styles/magnetic'
import { createMessages } from './styles/messages'
import { createSlot } from './styles/slot'
import { createLines } from './styles/lines'
import { kinetic, kineticNames } from './styles/kinetic'
import { sample, sampleDuration } from './collection'
import './lines.css'
import './kinetic.css'
import { network } from './styles/network'
import { setTypeface } from './util'
import { createFisheye } from './styles/fisheye'
import { createShip } from './styles/ship'
import { createVisual } from './styles/visual'
import type { StageStyle } from './styles/types'
import { buildModel } from './model'
import type { TimedLyrics } from '@shared/types'
import type { Prefs, State } from '@shared/state'
import './original.css'

export class Classics {
  readonly el = document.createElement('div')
  private engine?: StageStyle
  private name = ''
  private lyrics?: TimedLyrics | null
  private zoom = 1
  constructor(host: HTMLElement) {
    this.el.className = 'original'
    host.append(this.el)
  }
  private mask?: string
  configure(
    p: Prefs,
    lyrics: TimedLyrics | null,
    preview: boolean,
    mask = '',
    state?: State,
    testing = false,
  ) {
    const custom = p.style === 'Particle Image' ? mask : undefined
    if (!this.el.closest('.mini')) setTypeface(p.font)
    if (this.name !== p.style || this.mask !== custom) {
      this.mask = custom
      this.engine?.destroy()
      this.el.replaceChildren()
      this.name = p.style
      this.el.dataset.style = p.style
      this.engine =
        p.style === 'Album Stage'
          ? album()
          : isMagnetic(p.style)
            ? magnetic(p.style === 'Record', custom)
            : p.style === 'Messages' || p.style === 'Messages Visual'
              ? createMessages(p.style === 'Messages Visual')
              : p.style === 'Slot Machine'
                ? createSlot()
                : p.style === 'Lines'
                  ? createLines()
                  : kineticNames.includes(p.style)
                    ? kinetic(p.style)
                    : p.style === 'Ship'
                      ? createShip()
                      : p.style === 'Visual'
                        ? createVisual()
                        : p.style === 'Fisheye' || p.style === 'Fisheye Visual'
                          ? createFisheye(p.style === 'Fisheye Visual')
                          : ['Codestyle', 'Codestyle Visual', 'Web', 'Branches', 'Constellation'].includes(
                                p.style,
                              )
                            ? network(p.style)
                            : undefined
      this.engine?.mount(this.el)
      this.engine?.setMode('always')
      this.lyrics = undefined
    }
    const sleeve = p.style === 'Album Stage'
    const liveSleeve = sleeve && !!state?.track && !testing
    const data = lyrics ?? (preview && !liveSleeve ? sample : null)
    this.engine?.setMedia?.(state, !liveSleeve && (!lyrics || lyrics === sample))
    if (this.engine) {
      const hex = parseInt(p.accent.slice(1), 16)
      const bright = (hex >> 16) * 0.299 + ((hex >> 8) & 255) * 0.587 + (hex & 255) * 0.114
      const highlightText = bright > 146 ? '#091c1a' : '#ffffff'
      this.engine.setPalette({ lyric: p.ink, highlight: p.accent, secondary: p.second, highlightText })
      if (this.lyrics !== data) {
        this.lyrics = data
        this.engine.setLyrics(data ? buildModel(data) : null)
      }
      this.el.style.setProperty('--secondary', p.second)
      this.zoom = p.size / 58
      this.el.style.setProperty('--type-scale', String(this.zoom))
      if (sleeve) {
        for (const key of ['coverX', 'coverY', 'lyricX', 'lyricY'] as const)
          this.el.style.setProperty('--' + key, String(p[key]))
        this.el.style.setProperty('--coverScale', String((p.coverSize ?? 100) / 100))
        const stage = this.el.querySelector('.album-stage')!
        stage.toggleAttribute('data-default-cover', p.coverX === 20 && p.coverY === 50)
        stage.toggleAttribute('data-default-lyrics', p.lyricX === 72 && p.lyricY === 50)
      }
      this.el.style.transform =
        'translateY(' + (sleeve ? 0 : p.position - 60) + '%) scale(' + (sleeve ? 1 : this.zoom) + ')'
      this.el.style.fontFamily = p.font === 'Inter' ? '"Inter Variable",sans-serif' : p.font
    }
    this.el.hidden = !this.engine || (!data && !liveSleeve) || !p.lyrics
    return !!this.engine
  }
  pointer(x: number | null, y: number, leave = false) {
    this.engine?.pointer?.(x, y, performance.now(), leave)
  }
  frame(t: number, now: number) {
    if (!this.engine || this.el.hidden) return
    this.engine.frame({
      width: this.el.clientWidth,
      height: this.el.clientHeight,
      wallMs: now,
      songMs: this.lyrics === sample ? t % sampleDuration : t,
      displays: null,
    })
  }
}
