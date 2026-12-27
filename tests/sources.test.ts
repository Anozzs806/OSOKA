import { describe, it, expect } from 'vitest'
import { choose, confirmed, video, info } from '../src/main/media/sources'
import type { RawSession } from '../src/main/media/protocol'
const yt: RawSession = {
  app: 'chrome.exe',
  title: 'Studio A — Sample B (Official Music Video)',
  artist: 'Channel',
  album: '',
  pos: 0,
  start: 0,
  end: 181,
  status: 'Playing',
  updated: 0,
  rate: 1,
}
const spotify = { ...yt, app: 'Spotify.exe', status: 'Paused' }
const apple = { ...yt, app: 'AppleInc.AppleMusicWin!App', artist: 'Test — Record' }
describe('OSOKA media routing', () => {
  it('prefers playing sessions, with a manual override', () => {
    const snapshot = { sessions: [spotify, apple], current: spotify.app }
    expect(choose(snapshot, null, '')).toBe(apple)
    expect(choose(snapshot, null, 'Spotify.exe#0')).toBe(spotify)
    expect(info(apple).album).toBe('Record')
    expect(choose({ sessions: [spotify, yt], current: null }, null, '')).toBe(yt)
  })
  it('reads YouTube metadata', () => {
    expect(video(yt)).toEqual({ artist: 'Studio A', title: 'Sample B', eligible: true })
    expect(video({ ...yt, title: 'Sample B (Lyrics)', artist: 'Studio A - Topic' })).toEqual({
      artist: 'Studio A',
      title: 'Sample B',
      eligible: true,
    })
    expect(video({ ...yt, kind: 'Music', album: 'Album', title: 'Sample B' }).eligible).toBe(true)
  })
  it('rejects unclear metadata and non-music', () => {
    for (const title of [
      'Example - Tutorial (Official Video)',
      'Daily news',
      'Preview',
      'How to write lyrics',
    ])
      expect(video({ ...yt, title }).eligible).toBe(false)
    expect(video({ ...yt, end: 0 }).eligible).toBe(false)
  })
  it('requires title, artist and close duration', () => {
    const r = {
      id: 1,
      trackName: 'Sample B',
      artistName: 'Studio A',
      albumName: null,
      duration: 180,
      instrumental: false,
      plainLyrics: null,
      syncedLyrics: null,
    }
    expect(confirmed(info(yt), r)).toBe(true)
    expect(confirmed(info(yt), { ...r, duration: 184 })).toBe(false)
    expect(confirmed(info(yt), { ...r, artistName: 'Studio B' })).toBe(false)
  })
})
it('cleans stacked labels and keeps real title words', () => {
  expect(video({ ...yt, title: 'Studio A - Sample B (Official Video) [4K]' }).title).toBe('Sample B')
  expect(video({ ...yt, title: 'Studio A - Radio Video', album: 'Record', kind: 'Music' }).title).toBe(
    'Radio Video',
  )
})
it('identifies a reversed title when the channel confirms the artist', () => {
  expect(video({ ...yt, title: 'Sample B - Studio A (Official Lyric Video)', artist: 'Studio A' })).toEqual({
    title: 'Sample B',
    artist: 'Studio A',
    eligible: true,
  })
})
it('handles compact artist channels and the short official suffix without trusting unrelated videos', () => {
  const track = {...yt,title:'Studio A - Sample B (Official)',artist:'StudioAVEVO',kind:'Music'}
  expect(video(track)).toEqual({artist:'Studio A',title:'Sample B',eligible:true})
  expect(video({...track,artist:'Another Channel'}).eligible).toBe(false)
})
