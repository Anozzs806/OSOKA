import { expect, it } from 'vitest'
import { defaults, sanitize } from '../src/shared/state'
it('rejects invalid appearance and clamps timings in tenths', () => {
  expect(sanitize({ style: 'bad', ink: 'url(x)', size: 999, offset: -1.85, source: 5 })).toMatchObject({
    style: 'Wave',
    ink: defaults.ink,
    size: 112,
    offset: -2,
    source: '',
  })
  expect(defaults.netease).toBe(false)
})
it('keeps unrelated preferences and uses English style names', () => {
  expect(sanitize({ position: 0 }, sanitize({ style: 'Orbit', font: 'Georgia' }))).toMatchObject({
    position: 10,
    style: 'Orbit',
    font: 'Georgia',
  })
})
it('migrates old overlay settings and validates the new wallpaper controls', () => {
  expect(sanitize({ mode: 'Overlay', colorCount: 17, motion: 'Bad', balance: 400 })).toMatchObject({
    mode: 'Wallpaper',
    colorCount: 4,
    motion: 'Music',
    balance: 95,
  })
  expect(sanitize({ display: 'all', motion: 'Still', style: 'Fisheye Visual' })).toMatchObject({
    display: 'all',
    motion: 'Still',
    style: 'Fisheye Visual',
  })
})
