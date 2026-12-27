import { MediaWatcher } from '../src/main/media/watcher'
import { expect, it } from 'vitest'
import { remainingMs, displayMs, TrackSequence, pausedAlbum, albumAction } from '../src/shared/playback'
import { defaults } from '../src/shared/state'
const t = { key: 'a', durationMs: 5000 }
const a = { trackKey: 'a', positionMs: 2000, atEpochMs: 1000, rate: 1.5, playing: true }
it('clears the desktop on pause, source loss and a mismatched clock', () => {
  expect(remainingMs(t, { ...a, playing: false }, 1000)).toBe(0)
  expect(remainingMs(null, a, 1000)).toBe(0)
  expect(remainingMs(t, null, 1000)).toBe(0)
  expect(remainingMs(t, { ...a, trackKey: 'b' }, 1000)).toBe(0)
  expect(remainingMs(t, { ...a, rate: 0 }, 1000)).toBe(0)
})
it('expires the final frame even when the source still reports playing', () => {
  expect(remainingMs(t, a, 2999)).toBe(1)
  expect(remainingMs(t, a, 3000)).toBe(0)
  expect(remainingMs(t, a, 3100)).toBe(0)
  expect(remainingMs(t, { ...a, positionMs: 5000 }, 1000)).toBe(0)
  expect(remainingMs(t, { ...a, atEpochMs: 3100 }, 3100)).toBe(2000)
})
it('allows live playback with an unknown duration until paused', () => {
  expect(remainingMs({ ...t, durationMs: 0 }, a, 98000)).toBe(Infinity)
  expect(remainingMs({ ...t, durationMs: 0 }, { ...a, playing: false }, 98000)).toBe(0)
})

it('allows only a still-playing clock a brief handoff at the end', () => {
  expect(displayMs(t, a, 3000)).toBe(420)
  expect(displayMs(t, a, 3420)).toBe(0)
  expect(displayMs(t, { ...a, playing: false }, 3001)).toBe(0)
  expect(displayMs(null, a, 3001)).toBe(0)
})
it('announces the new title once and never on seek or resume', () => {
  const seq = new TrackSequence()
  expect(seq.update('a', true, 100)).toBe(0)
  expect(seq.update('b', true, 200)).toBe(200)
  expect(seq.update('b', true, 400)).toBe(200)
  expect(seq.update('b', false, 500)).toBe(0)
  expect(seq.update('b', true, 800)).toBe(0)
  seq.update('', false, 990)
  expect(seq.update('c', true, 1110)).toBe(1110)
  seq.update('', false, 1200)
  expect(seq.update('d', true, 6000)).toBe(0)
})

it('delivers new track metadata and its playing clock in the same callback', () => {
  const watcher = new MediaWatcher({ scriptPath: '', log: () => {}, pinned: () => '' })
  const received: string[] = []
  watcher.on('track', (track, anchor) => {
    expect(track?.key).toBe(anchor?.trackKey)
    expect(anchor?.playing).toBe(true)
    received.push(track!.title)
  })
  for (const title of ['First test', 'Second test']) {
    watcher['apply']({
      type: 'sessions',
      t: 10000,
      current: 'Spotify.exe',
      sessions: [
        {
          app: 'Spotify.exe',
          artist: 'Fixture',
          album: 'Test',
          title,
          pos: 0,
          start: 0,
          end: 120,
          rate: 1,
          updated: 10000,
          status: 'Playing',
        },
      ],
    })
  }
  expect(received).toEqual(['First test', 'Second test'])
})

it('keeps only a matching, unfinished Album Stage player on pause', () => {
  const s = {
    prefs: { ...defaults, style: 'Album Stage', mode: 'Wallpaper', lyrics: true },
    track: { ...t, title: 'Demo', artist: 'Studio', album: 'Test', eligible: true, app: 'Spotify.exe' },
    anchor: { ...a, playing: false },
  }
  expect(pausedAlbum(s)).toBe(true)
  expect(pausedAlbum({ ...s, anchor: null })).toBe(false)
  expect(pausedAlbum({ ...s, track: null })).toBe(false)
  expect(pausedAlbum({ ...s, anchor: a })).toBe(false)
  expect(pausedAlbum({ ...s, anchor: { ...s.anchor, positionMs: 5000 } })).toBe(false)
  expect(pausedAlbum({ ...s, anchor: { ...s.anchor, trackKey: 'gone' } })).toBe(false)
  for (const change of [{ style: 'Wave' }, { lyrics: false }, { mode: 'Fullscreen' }])
    expect(pausedAlbum({ ...s, prefs: { ...s.prefs, ...change } })).toBe(false)
  expect(albumAction(false, ['play', 'pause'], 1)).toBe('play')
  expect(albumAction(true, ['play', 'pause'], 1)).toBe('pause')
  expect(albumAction(false, ['toggle'], 1)).toBe('toggle')
  expect(albumAction(false, ['pause'], 1)).toBeUndefined()
  expect(albumAction(false, ['seek'], 3)).toBe('seek')
})
