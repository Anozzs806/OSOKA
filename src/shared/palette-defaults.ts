import type { ColorRole, Palette } from './types'

export const DEFAULT_COLORS: Readonly<Record<ColorRole, string>> = Object.freeze({
  lyric: '#8ef2d0',
  highlight: '#da643a',
  secondary: '#acd6d4'
})

export const DEFAULT_HIGHLIGHT_TEXT = '#fff7eb'

export const DEFAULT_PALETTE: Readonly<Palette> = Object.freeze({
  ...DEFAULT_COLORS,
  highlightText: DEFAULT_HIGHLIGHT_TEXT
})

export const HEX_COLOR = /^#[0-9a-f]{6}$/i
