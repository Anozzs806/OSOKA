import { activeWordIndex, type LyricsModel } from '../model'
import { inlineIconHtml } from '../icons/resolve'
import type { StageStyle } from './types'
import type { Palette } from '@shared/types'

type Point = [number, number]
const tree: Point[] = [
  [11, 23],
  [24, 76],
  [37, 16],
  [50, 82],
  [63, 24],
  [76, 75],
  [89, 17],
]
const stars: Point[] = [
  [18, 54],
  [28, 27],
  [46, 42],
  [57, 66],
  [71, 37],
  [84, 59],
  [69, 76],
  [41, 74],
  [22, 78],
]
// Layout is deterministic in song time. Rebuild the seven nodes only at word boundaries.
export function network(style: string): StageStyle {
  const root = document.createElement('div')
  root.className = 'network'
  const lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  lines.setAttribute('viewBox', '0 0 100 100')
  lines.setAttribute('preserveAspectRatio', 'none')
  let model: LyricsModel | null = null,
    palette: Palette,
    prev = -2,
    lastWidth = 0
  const code = style === 'Codestyle',
    split = style === 'Codestyle Visual'
  const branches = style === 'Branches',
    web = style === 'Web'
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function typeLine(active: number, t: number, w: number, h: number) {
    const word = model!.words[active]!
    if (prev !== active || lastWidth !== w) {
      root.replaceChildren()
      prev = active
      lastWidth = w
      root.dataset.current = word.text
      for (let i = Math.max(0, word.line - 2); i <= word.line; i++) {
        const row = model!.lines[i]!
        const depth = word.line - i
        const label = document.createElement('div')
        label.className = 'token terminal' + (!depth ? ' current' : '')
        label.style.top = 60 - depth * 19 + '%'
        label.style.color = depth ? palette.lyric : palette.highlight
        label.style.opacity = String(1 - depth * 0.34)
        if (depth) label.style.filter = 'blur(' + depth * 0.055 + 'em)'
        const icon = document.createElement('span')
        if (split) icon.innerHTML = inlineIconHtml(depth ? (row.words[0]?.text ?? '') : word.text) || '//'
        if (split) label.append(icon)
        const prefix = row.words
          .slice(0, depth ? row.words.length : word.indexInLine)
          .map((item) => item.text)
          .join('·')
        label.append(prefix + (!depth && prefix ? '·' : ''))
        if (!depth) {
          const typing = document.createElement('span')
          typing.className = 'typing'
          typing.style.color = palette.lyric
          label.append(typing)
        }
        const maxLetters = Array.from(row.text).length + 4
        label.style.fontSize =
          Math.min(h * 0.128, (w * 1.28) / Math.max(6, maxLetters)) * (1 - depth * 0.14) + 'px'
        root.append(label)
      }
    }
    const text = Array.from(word.text)
    const progress = reduced.matches
      ? 1
      : Math.min(1, (t - word.start) / Math.max(70, (word.end - word.start) * 0.72))
    const span = root.querySelector('.typing')!
    const typed = text.slice(0, Math.max(1, Math.ceil(text.length * progress))).join('')
    if (span.textContent !== typed) span.textContent = typed
    return true
  }
  const pos = (n: number, active: number): Point => {
    const k = n - active

    if (branches) return tree[n % 7]!
    if (web) {
      const angle = (n * Math.PI) / 4
      return k === 0 ? [50, 50] : [50 + 31 * Math.cos(angle), 50 + 29 * Math.sin(angle)]
    }
    return stars[n % stars.length]!
  }
  function join(a: Point, b: Point, lit: boolean) {
    const path = document.createElementNS(lines.namespaceURI!, 'path')
    path.setAttribute(
      'd',
      'M' +
        a.join(' ') +
        (branches
          ? ' Q' + b[0] + ' ' + a[1] + ' ' + b.join(' ')
          : web
            ? ' Q' +
              (a[0] * 0.42 + b[0] * 0.42 + 8) +
              ' ' +
              (a[1] * 0.42 + b[1] * 0.42 + 8) +
              ' ' +
              b.join(' ')
            : ' L' + b.join(' ')),
    )
    path.setAttribute('stroke', lit ? palette.highlight : palette.lyric)
    path.setAttribute('opacity', lit ? '.85' : '.3')
    path.setAttribute('fill', 'none')
    path.setAttribute('pathLength', '1')
    path.setAttribute('stroke-width', lit ? '0.17' : '0.09')
    if (lit) path.classList.add('trace')
    lines.append(path)
  }
  return {
    mount(host) {
      host.append(root)
    },
    setMode() {},
    setPalette(p) {
      if (palette?.highlight !== p.highlight || palette?.lyric !== p.lyric) prev = -2
      palette = p
    },
    setLyrics(m) {
      model = m
      prev = -2
    },
    destroy() {
      root.remove()
    },
    frame({ width, height, songMs }) {
      const active = model ? activeWordIndex(model, songMs) : -1
      const current = model?.words[active]
      if (!current || !model) {
        root.replaceChildren()
        prev = -2
        return false
      }
      if (code || split) return typeLine(active, songMs, width, height)
      const enter = reduced.matches
        ? 1
        : Math.min(
            1,
            Math.max(0, (songMs - current.start) / Math.max(90, Math.min(350, current.end - current.start))),
          )
      if (prev !== active || width !== lastWidth) {
        prev = active
        lastWidth = width
        root.dataset.current = current.text
        root.replaceChildren(lines)
        lines.replaceChildren()
        if (branches) {
          const stem = document.createElementNS('http://www.w3.org/2000/svg', 'path')
          stem.setAttribute('d', 'M5 50 C21 44 26 59 37 50 S54 44 64 50 S79 55 95 50')
          stem.setAttribute('stroke', palette.highlight)
          stem.setAttribute('stroke-width', '.28')
          stem.setAttribute('fill', 'none')
          lines.append(stem)
        }
        if (web) {
          const corner = (k: number, r: number): Point => [
            50 + r * Math.cos((k * Math.PI) / 4),
            50 + r * Math.sin((k * Math.PI) / 4),
          ]
          for (let k = 0; k < 8; k++) {
            join([50, 50], corner(k, 35), false)
            for (let r = 9; r <= 33; r += 8) join(corner(k, r), corner(k + 1, r), false)
          }
        }
        const start = branches ? active - (active % 7) : Math.max(0, active - 3)
        const end = Math.min(model.words.length, branches ? start + 7 : active + 4)
        for (let n = start; n < end; n++) {
          const point = pos(n, active),
            delta = n - active,
            now = delta === 0
          const text = model.words[n]!.text
          if (branches)
            join(
              [point[0] + (n % 2 === 0 ? 5 : -5), 50],
              [point[0], point[1] + (point[1] > 50 ? -7 : 7)],
              now,
            )
          if (web && !now) join(pos(active, active), point, Math.abs(delta) === 1)
          if (!branches && !web && n > start) join(pos(n - 1, active), point, now)
          const label = document.createElement('div')
          label.className = 'token' + (now ? ' current' : '')
          const size = Math.min(width / 26, height / 13) * (now ? 1 : 0.65)
          const maxWidth = branches ? 0.17 : web ? 0.22 : 0.17
          Object.assign(label.style, {
            left: point[0] + '%',
            top: point[1] + '%',
            fontSize: size + 'px',
            color: now ? palette.highlight : palette.lyric,
            opacity: now ? '1' : delta < 0 ? '.7' : '.82',
          })
          if (branches || (web && now)) {
            const icon = inlineIconHtml(text)
            if (icon) {
              const badge = document.createElement('b')
              badge.innerHTML = icon
              label.append(badge)
            }
          }
          label.append(document.createTextNode(text))
          root.append(label)
          if (label.offsetWidth > width * maxWidth)
            label.style.fontSize = (size * width * maxWidth) / label.offsetWidth + 'px'
        }
      }
      const selected = root.querySelector<HTMLElement>('.current')!
      selected.style.transform = 'scale(' + (1 + 0.12 * Math.sin(enter * Math.PI)) + ')'
      for (const path of lines.querySelectorAll<SVGPathElement>('.trace')) {
        path.style.strokeDasharray = '1'
        path.style.strokeDashoffset = String((1 - enter) ** 3)
      }
      return enter < 1
    },
  }
}
