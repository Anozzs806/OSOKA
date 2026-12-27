import { it, expect } from 'vitest'
import { level } from '../src/shared/energy'
it('uses quick attack, soft decay and a bounded light level', () => {
  const peak = level(0, 0.8)
  expect(peak).toBeGreaterThan(0.5)
  expect(level(peak, 0)).toBeGreaterThan(peak * 0.8)
  expect(level(0, 0)).toBe(0)
  expect(level(1, 12)).toBe(1)
})
