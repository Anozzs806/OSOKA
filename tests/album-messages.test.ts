import { it, expect, describe } from 'vitest'
import { turns, placeIn } from '../src/shared/messages'
import { choose, info, playerLabel, supported } from '../src/main/media/sources'
import { defaults, sanitize } from '../src/shared/state'
const lines = Array.from({ length: 38 }, (_, i) => ({
  start: i * 2000,
  end: i * 2000 + 1700,
  words: [],
  text: 'Test ' + i,
}))
describe('Conversation', () => {
  it('varies the number of bubbles on each side without reshuffling on seek', () => {
    const sides = turns(lines)
    expect(sides).toEqual(turns(structuredClone(lines)))
    const lengths: number[] = []
    sides.forEach((s, i) => {
      if (s !== sides[i - 1]) lengths.push(1)
      else lengths[lengths.length - 1]!++
    })
    expect(Math.max(...lengths)).toBeLessThanOrEqual(4)
    expect(new Set(lengths).size).toBeGreaterThan(2)
  })
  it('switches after a pause', () => {
    expect(turns([lines[0]!, lines[3]!, lines[6]!])).toEqual(['in', 'out', 'in'])
  })
  it('matches the longest name, international text and map references', () => {
    expect(placeIn('SHIBUYA CROSSING, Tokyo')).toBe('Shibuya Crossing')
    expect(placeIn('New York City!')).toBe('New York City')
    expect(placeIn('Tujuan: Jogja')).toBe('Yogyakarta')
    expect(placeIn('東京へ')).toBe('Tokyo')
    expect(placeIn('my map')).toBe('Shared location')
  })
  it('avoids matching fragments and HTML', () => {
    expect(placeIn('Maple tree in a Parisian park')).toBeUndefined()
    expect(placeIn('maple locationless')).toBeUndefined()
  })
})
describe('Album Stage', () => {
  const session = {
    app: 'Other.exe',
    kind: 'Music',
    title: 'Test title',
    artist: 'Artist',
    album: 'Album',
    status: 'Playing',
    pos: 45,
    start: 0,
    end: 240,
    updated: 1,
    rate: 1,
  }
  it('includes Windows music players with metadata and excludes unknown videos', () => {
    expect(supported(session)).toBe(true)
    expect(supported({ ...session, kind: 'Video' })).toBe(false)
    expect(supported({ ...session, artist: '' })).toBe(false)
    expect(playerLabel(session.app)).toBe('Other')
    expect(info(session)).toMatchObject({ title: 'Test title', eligible: true, durationMs: 240000 })
  })
  it('follows playing music automatically and respects source pinning', () => {
    const spotify = { ...session, app: 'Spotify.exe', status: 'Paused' }
    const snapshot = { sessions: [spotify, session], current: null }
    expect(choose(snapshot, null, '')).toBe(session)
    expect(choose(snapshot, null, 'Spotify.exe#0')).toBe(spotify)
    expect(info({ ...session, app: 'msedge', title: 'Artist - Test title (Official Video)' })).toMatchObject({
      title: 'Test title',
      eligible: true,
    })
    expect(info({ ...session, app: 'msedge', title: 'News episode' }).eligible).toBe(false)
  })
  it('keeps album background and energy settings independent', () => {
    const p = sanitize({ style: 'Album Stage', lowPower: true, albumBackdrop: false })
    expect(p).toMatchObject({
      style: 'Album Stage',
      background: 'Transparent',
      lowPower: true,
      albumBackdrop: false,
    })
    expect(defaults.lowPower).toBe(false)
  })
})
