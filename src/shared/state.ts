import type { Palette, PlaybackAnchor, TimedLyrics, TrackInfo } from './types'
import { STYLE_IDS } from './types'
export const fonts = [
  'Inter',
  'Segoe UI',
  'Georgia',
  'Consolas',
  'Trebuchet MS',
  'Arial',
  'Cambria',
  'Verdana',
]
export const defaults = {
  style: 'Wave',
  font: 'Inter',
  size: 58,
  offset: 0,
  ink: '#fff7eb',
  accent: '#8ef2d0',
  second: '#ff895e',
  art: true,
  glow: 90,
  cornerRadius: 0,
  fillCorners: true,
  thickness: 7,
  lyrics: true,
  light: true,
  mode: 'Wallpaper',
  motion: 'Music',
  colorCount: 2,
  balance: 60,
  third: '#999aff',
  fourth: '#ff78ad',
  background: 'Transparent',
  dim: 0,
  effect: 'Liquid',
  backdrop: '#10202a',
  display: '',
  coverX: 20,
  coverY: 50,
  lyricX: 72,
  lyricY: 50,
  coverSize: 100,
  albumBackdrop: true,
  lowPower: false,
  pointer: false,
  particlePointer: true,
  titles: true,
  awake: false,
  login: false,
  netease: false,
  position: 60,
  source: '',
}
export type Prefs = typeof defaults
export type Action =
  | 'play'
  | 'pause'
  | 'toggle'
  | 'next'
  | 'previous'
  | 'seek'
  | 'settings'
  | 'volume'
  | 'importImage'
  | 'clearImage'
  | 'file'
  | 'search'
  | 'folder'
  | 'dismiss'
  | 'ready'
export interface State {
  player?: string
  particleMask?: string
  imageRevision?: number
  changedAt?: number
  suspended?: boolean
  desktopError?: boolean
  profiles?: import('./profiles').Profiles
  prefs: Prefs
  monitors: { id: string; label: string }[]
  sources: { id: string; label: string }[]
  controls: string[]
  track: (TrackInfo & { eligible: boolean }) | null
  anchor: PlaybackAnchor | null
  art: string
  colors: Palette | null
  lyrics: TimedLyrics | null
  status: string
  volume: number
}
const ranges: Record<string, [number, number]> = {
  coverX: [0, 100],
  coverY: [0, 100],
  lyricX: [0, 100],
  lyricY: [0, 100],
  coverSize: [55, 125],
  cornerRadius: [0, 160],
  dim: [0, 100],
  colorCount: [1, 4],
  balance: [5, 95],
  size: [22, 112],
  offset: [-100, 100],
  thickness: [1, 40],
  glow: [0, 240],
  position: [10, 90],
}
export const effects = ['Liquid', 'Aurora', 'Comet', 'Waves', 'Spectrum', 'Ribbons', 'Minimal']
export const backgrounds = ['Transparent', 'Solid', 'Cover']
const choices: Record<string, readonly string[]> = {
  style: STYLE_IDS,
  effect: effects,
  background: backgrounds,
  font: fonts,
  mode: ['Wallpaper', 'Fullscreen'],
  motion: ['Music', 'Drift', 'Still'],
}
export function sanitize(input: unknown, base = defaults): Prefs {
  const p = { ...base }
  if (!input || typeof input !== 'object') return p
  for (const k of Object.keys(defaults) as (keyof Prefs)[]) {
    const value = (input as Record<string, unknown>)[k]
    if (typeof value !== typeof defaults[k]) continue
    const bounds = ranges[k]
    if (bounds && typeof value === 'number' && Number.isFinite(value)) {
      Object.assign(p, { [k]: Math.min(bounds[1], Math.max(bounds[0], Math.round(value))) })
    } else if (typeof value === 'boolean') Object.assign(p, { [k]: value })
    else if (typeof value === 'string' && value.length < 256) {
      if (choices[k] && !choices[k].includes(value)) continue
      if (
        ['ink', 'accent', 'second', 'third', 'fourth', 'backdrop'].includes(k) &&
        !/^#[0-9a-f]{6}$/i.test(value)
      )
        continue
      Object.assign(p, { [k]: value })
    }
  }
  return p
}
// Only migrate saved settings. Subsequent changes must never couple these switches.
export function loadPreferences(input: unknown): Prefs {
  const p = sanitize(input)
  if (input && typeof input === 'object' && 'pointer' in input && !('particlePointer' in input))
    p.particlePointer = p.pointer
  return p
}
export interface Bridge {
  albumZones(values: number[]): void
  send(action: Action, value?: unknown): void
  tilt(fn: (dx: number, dy: number) => void): void
  subscribe(
    fn: (state: State) => void,
    level: (volume: number, energy: import('./energy').Energy) => void,
  ): void
}
