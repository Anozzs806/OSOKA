import { describe, it, expect } from 'vitest'
import { Dynamics } from '../src/shared/energy'
import { defaults, sanitize, effects } from '../src/shared/state'
import { STYLE_IDS } from '../src/shared/types'
import { parseLocal } from '../src/main/lyrics/lyricsfile'
import { buildTimedLyrics } from '../src/main/lyrics/word-timing'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { LocalLyrics } from '../src/main/lyrics/local'

describe('Transparent wallpaper', () => {
  it('migrates a color without opting the user into an opaque surface', () => {
    expect(sanitize({ backdrop: '#000000' })).toMatchObject({ background: 'Transparent', dim: 0 })
    expect(sanitize({ dim: 130, background: 'url(file)', effect: 'invalid' })).toMatchObject({
      dim: 100,
      background: defaults.background,
      effect: 'Liquid',
    })
  })
  it('offers distinct style and edge IDs', () => {
    expect(new Set(STYLE_IDS).size).toBe(26)
    expect(new Set(effects).size).toBe(7)
    for (const effect of effects) expect(sanitize({ effect }).effect).toBe(effect)
  })
})
describe('Live audio features', () => {
  const frame = (bin: number) => Array.from({ length: 16 }, (_, i) => (i === bin ? 0.075 : 0))
  it.each([
    [1, 'bass'],
    [7, 'mid'],
    [14, 'treble'],
  ] as const)('isolates frequency bin %i', (bin, key) => {
    const e = new Dynamics().sample(0.08, frame(bin), 0)
    expect(e[key]).toBeGreaterThan(0.4)
    for (const x of ['bass', 'mid', 'treble'] as const) if (x !== key) expect(e[x]).toBe(0)
    expect(e.bands.filter((v) => v > 0)).toHaveLength(1)
  })
  it('rejects immediate retriggers and allows the spring to settle', () => {
    const d = new Dynamics()
    const hit = d.sample(0.12, frame(1), 0)
    const b = hit.bounce,
      beat = hit.beat
    expect(beat).toBeGreaterThan(0)
    expect(d.sample(0, [], 32).bounce).toBeGreaterThan(b)
    expect(d.sample(0.12, frame(1), 64).beat).toBeLessThan(beat)
    for (let i = 3; i < 100; i++) d.sample(0, [], i * 32)
    expect(Math.abs(hit.bounce)).toBeLessThan(0.001)
    expect(d.sample(0.12, frame(1), 3200).beat).toBeGreaterThan(0.2)
  })
})
describe('Timed file input', () => {
  const text =
    'lines:\n  - start_ms: 120\n    end_ms: 890\n    text: परीक्षण\n    words: [{text: परीक्षण, start_ms: 125, end_ms: 850}]'
  it('preserves native timing and original script', () => {
    const result = buildTimedLyrics(parseLocal(text), 1000)
    expect(result?.wordTiming).toBe('native')
    expect(result?.lines[0]?.words[0]).toEqual({ text: 'परीक्षण', start: 125, end: 850 })
  })
  it('rejects malformed input and aliases', () => {
    expect(parseLocal('lines: [')).toEqual([])
    expect(parseLocal('x: &a {text: sample, start_ms: 0}\nlines: [*a]')).toEqual([])
  })
  it('keeps ordinary LRC support', () => expect(parseLocal('[00:01.00]Test')[0]?.start).toBe(1000))
  it('finds Lyricsfile files by name', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'osoka-yaml-'))
    writeFileSync(join(dir, 'Test - Sample.lyricsfile.yaml'), text)
    expect(
      await new LocalLyrics(dir).find({ artist: 'Test', title: 'Sample', album: '', durationMs: 2000 }),
    ).toBe(text)
  })
})

// Some Lyricsfile exports carry timing only on the individual words.
it('starts an untimed line at its earliest timed word', () => {
  const input =
    'lines: [{text: Sample Test, words: [{text: Test, start_ms: 600}, {text: Sample, start_ms: 120}]}]'
  const first = parseLocal(input)[0]
  expect(first?.start).toBe(120)
  expect(first?.words?.map((w) => w.text)).toEqual(['Sample', 'Test'])
})

it('defaults to complete square edges and clamps the corner controls', () => {
  expect(sanitize({})).toMatchObject({ cornerRadius: 0, fillCorners: true })
  expect(sanitize({ cornerRadius: 200, fillCorners: false })).toMatchObject({
    cornerRadius: 160,
    fillCorners: false,
  })
  expect(sanitize({ cornerRadius: -10, fillCorners: 0 })).toMatchObject({
    cornerRadius: 0,
    fillCorners: true,
  })
})
