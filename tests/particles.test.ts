import { describe, it, expect } from 'vitest'
import { intensityMap, gridWidth, gridHeight, maskSize } from '../src/shared/particles'
import { loadPreferences, sanitize, defaults } from '../src/shared/state'
import { isMagnetic } from '../src/shared/types'

describe('Independent motion', () => {
  it('leaves the screen still on a fresh profile', () => {
    expect(defaults.pointer).toBe(false)
    expect(defaults.particlePointer).toBe(true)
  })
  it('respects the previous opt-out on upgrade', () => {
    const saved = loadPreferences({ pointer: false })
    expect(saved.particlePointer).toBe(false)
    expect(sanitize({ pointer: true }, saved).particlePointer).toBe(false)
  })
  it('round trips both settings independently', () => {
    for (const pointer of [false, true])
      for (const particlePointer of [false, true]) {
        const p = loadPreferences({ pointer, particlePointer })
        expect(sanitize({ pointer: !pointer }, p)).toMatchObject({ pointer: !pointer, particlePointer })
        expect(sanitize({ particlePointer: !particlePointer }, p)).toMatchObject({
          pointer,
          particlePointer: !particlePointer,
        })
      }
  })
  it('recognizes particle styles only', () => {
    expect(['Record', 'Magnetic Rose', 'Particle Image', 'Wave'].map(isMagnetic)).toEqual([
      true,
      true,
      true,
      false,
    ])
  })
})
describe('Local particle masks', () => {
  const at = (gridHeight / 2 - 1) * gridWidth + gridWidth / 2 - 1
  it('centers a transparent silhouette even if the subject is black', () => {
    const mask = intensityMap(
      Uint8Array.from([0, 0, 0, 0, 0, 0, 0, 255, 125, 125, 125, 125, 0, 0, 0, 0]),
      2,
      2,
    )
    expect(mask.length).toBe(maskSize)
    expect(mask[at]).toBe(0)
    expect(mask[at + 1]).toBeGreaterThan(100)
    expect(mask[at + gridWidth]).toBeGreaterThan(0)
    expect(mask[at + gridWidth + 1]).toBe(0)
  })
  it('finds a symbol on both light and dark paper', () => {
    const symbol = (bg: number) =>
      intensityMap(
        Uint8Array.from(
          Array.from({ length: 9 }, (_, i) => {
            const v = i === 4 ? 255 - bg : bg
            return [v, v, v, 255]
          }).flat(),
        ),
        3,
        3,
      )
    expect(symbol(0)).toEqual(symbol(255))
    expect(symbol(255)[at]).toBeGreaterThan(180)
  })
  it('rejects invisible, oversized and truncated bitmaps', () => {
    expect(() => intensityMap(new Uint8Array(4), 1, 1)).toThrow()
    expect(() => intensityMap(new Uint8Array(3), 1, 1)).toThrow()
    expect(() => intensityMap(new Uint8Array(1024), 256, 1)).toThrow()
  })
})
