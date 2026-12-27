import type { StyleId, TimedLyrics } from '@shared/types'
import { activeLineIndex, buildModel, type LyricsModel } from './model'

export class Scene {
  private last: TimedLyrics | null = null
  private model: LyricsModel = { lines: [], words: [] }
  private row = -2
  private index = -2
  private line = document.createElement('div')
  private after = document.createElement('div')
  constructor(readonly el: HTMLElement) {
    el.classList.add('scene')
    this.line.className = 'phrase'
    this.after.className = 'after'
    el.replaceChildren(this.line, this.after)
  }
  show(style: StyleId, lyrics: TimedLyrics | null, time: number, preview: boolean) {
    if (this.el.dataset.look !== style) this.el.dataset.look = style
    if (this.last !== lyrics) {
      this.model = lyrics ? buildModel(lyrics) : { lines: [], words: [] }
      this.row = -2
      this.last = lyrics
    }
    const i = activeLineIndex(this.model, time)
    const line = this.model.lines[i]
    const sample = !lyrics && preview
    const words = sample
      ? ['Your', 'words', 'in', 'motion'].map((text, j) => ({ text, start: j * 600 }))
      : (line?.words ?? [])
    if (this.row !== i || this.el.dataset.demo !== String(sample)) {
      this.row = i
      this.index = -2
      this.el.dataset.demo = String(sample)
      this.line.replaceChildren()
      let raw = line?.text ?? 'Your words in motion'
      for (const w of words) {
        const at = raw.indexOf(w.text)
        if (at > 0) this.line.append(raw.slice(0, at))
        if (at < 0 && this.line.childNodes.length) this.line.append(' ')
        if (at >= 0) raw = raw.slice(at + w.text.length)
        const span = document.createElement('span')
        span.textContent = w.text
        this.line.append(span)
      }
      if (raw && words.length && !raw.trim().match(/[\p{L}\p{N}]/u)) this.line.append(raw)
      this.after.textContent = line ? (this.model.lines[i + 1]?.text ?? '') : ''
    }
    const index = words.findLastIndex((w) => w.start <= (sample ? time % 2600 : time))
    if (index !== this.index) {
      this.index = index
      Array.from(this.line.children).forEach(
        (node, j) => (node.className = j === index ? 'now' : j < index ? 'past' : ''),
      )
    }
  }
}
