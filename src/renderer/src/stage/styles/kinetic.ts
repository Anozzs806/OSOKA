import type { Palette } from '@shared/types'
import { inlineIconHtml } from '../icons/resolve'
import { activeLineIndex, activeWordIndex, type LyricsModel } from '../model'
import { clamp } from '../util'
import type { StageStyle } from './types'

export const kineticNames = ['Wall', 'Butter', 'Silk', 'Prism']

// The ornaments use only geometry. All text comes from the current timed model.
function ornament(style: string) {
  const part = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  part.setAttribute('viewBox', '-160 -160 320 320')
  part.setAttribute('aria-hidden', 'true')
  if (style === 'Prism') {
    part.innerHTML = Array.from(
      { length: 12 },
      (_, i) =>
        '<path d="M0 -145 L132 84 L-132 84Z" transform="rotate(' +
        i * 5 +
        ') scale(' +
        (1 - i * 0.043) +
        ')" opacity=".5"/>',
    ).join('')
  }
  return part
}

export function kinetic(style: string): StageStyle {
  const root = document.createElement('div'),
    line = document.createElement('div'),
    shape = ornament(style)
  const wall = style === 'Wall',
    butter = style === 'Butter',
    silk = style === 'Silk',
    prism = style === 'Prism'
  root.className = 'kinetic'
  line.className = 'kinetic-line'
  if (shape.childElementCount) root.append(shape)
  root.append(line)
  let model: LyricsModel | null = null,
    palette: Palette,
    prev = '',
    labels: HTMLSpanElement[] = []
  return {
    mount(host) {
      host.append(root)
    },
    setMode() {},
    setPalette(p) {
      palette = p
      root.style.color = p.lyric
      root.style.setProperty('--lit', p.highlight)
      root.style.setProperty('--other', p.secondary)
    },
    setLyrics(data) {
      model = data
      prev = ''
    },
    destroy() {
      root.remove()
    },
    frame({ songMs: t, width, height }) {
      const current = model ? activeWordIndex(model, t) : -1
      const row = model ? activeLineIndex(model, t) : -1
      const active = model?.words[current],
        lyrics = model?.lines[row]
      root.hidden = !active || !lyrics?.words.length
      if (!model || !active || !lyrics || root.hidden) return false
      const focus = !wall && !butter && !silk
      const start = wall ? Math.floor(current / 12) * 12 : focus ? current : current - active.indexInLine
      const words = wall ? model.words.slice(start, start + 12) : focus ? [active] : lyrics.words
      const key = [start, width, height].join('/')
      if (key !== prev) {
        prev = key
        line.replaceChildren()
        const size = Math.min(
          width * (wall ? 0.041 : focus ? 0.125 : 0.078),
          height * (wall ? 0.094 : focus ? 0.186 : 0.144),
        )
        line.style.fontSize = size + 'px'
        let raw = lyrics.text
        labels = words.map((word, i) => {
          const label = document.createElement('span')
          label.className = 'kinetic-word'
          if (!wall && !focus) {
            const at = raw.indexOf(word.text)
            if (at > 0) line.append(raw.slice(0, at))
            if (at < 0 && i > 0) line.append(' ')
            if (at >= 0) raw = raw.slice(at + word.text.length)
          }
          label.textContent = word.text
          if (butter) label.insertAdjacentHTML('beforeend', inlineIconHtml(word.text))
          line.append(label)
          return label
        })
        if (!wall && !focus && raw && !/[\p{L}\p{N}]/u.test(raw)) line.append(raw)
        for (let k = 0; k < 4; k++) {
          const ratio = Math.min(
            1,
            (width * 0.87) / Math.max(1, line.scrollWidth),
            (height * 0.65) / Math.max(1, line.scrollHeight),
          )
          if (ratio >= 0.995) break
          line.style.fontSize = Math.max(1, parseFloat(line.style.fontSize) * ratio * 0.97) + 'px'
        }
      }
      const phase = clamp((t - active.start) / Math.max(110, active.end - active.start))
      const pop = Math.sin(phase * Math.PI)
      if (root.dataset.current !== active.text) root.dataset.current = active.text
      if (shape.childElementCount) {
        const angle = t * -0.008
        shape.style.transform = 'rotate(' + angle + 'deg) scale(' + (1 + pop * 0.075) + ')'
      }
      labels.forEach((label, i) => {
        const n = start + i - current
        const ready = n === 0
        label.style.opacity = String(ready ? 1 : n < 0 ? 0.85 : wall ? 0.32 : 0)
        label.style.color = ready ? palette.highlight : palette.lyric
        if (wall) label.style.transform = 'scale(' + (ready ? 1.05 + 0.13 * pop : 1) + ')'
        else if (silk) {
          const u = t / 640 + i * 0.86
          label.style.transform =
            'translateY(' + 0.24 * Math.sin(u) + 'em) rotate(' + 5 * Math.cos(u) + 'deg)'
        } else if (butter) {
          label.style.transform =
            'translateY(' + -0.16 * (ready ? pop : 0) + 'em) scale(' + (ready ? 1 + 0.09 * pop : 1) + ')'
        } else {
          label.style.transform = 'scale(' + (0.93 + 0.11 * pop) + ')'
          if (prism)
            label.style.textShadow =
              0.035 +
              pop * 0.06 +
              'em .035em ' +
              palette.secondary +
              ', -.05em -.04em ' +
              palette.lyric +
              ', 0 .04em .13em #060919'
        }
      })
      return true
    },
  }
}
