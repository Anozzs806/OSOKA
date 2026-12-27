import { it, expect, vi, afterEach } from 'vitest'
import { Lookup } from '../src/main/lyrics/lookup'
import { info, sessionLabel, choose } from '../src/main/media/sources'
import { parseBridgeLine, rawKey } from '../src/main/media/protocol'
import { MediaWatcher } from '../src/main/media/watcher'

const song = {
  app: 'MSEdge',
  kind: 'Music',
  status: 'Playing',
  title: 'Test Signal',
  artist: 'Studio A',
  album: '',
  pos: 0,
  start: 0,
  end: 180,
  updated: 10000,
  rate: 1,
}
const timed = {
  id: 1,
  trackName: song.title,
  artistName: song.artist,
  duration: 180,
  albumName: 'Fixture',
  instrumental: false,
  syncedLyrics: '[00:01.00]Test marker 01\n[00:05.00]Test marker 02',
}
function provider(record: typeof timed) {
  const request = vi.fn(async (url: string) => ({
    ok: true,
    status: 200,
    json: async () => (url.includes('/search?') ? [record] : record),
  }))
  vi.stubGlobal('fetch', request)
  return { request, lookup: new Lookup('unused', () => false) }
}
afterEach(() => vi.unstubAllGlobals())
it('handles a site marker, a separate artist field, and a browser without an album', () => {
  const pwa = {
    ...song,
    app: 'YouTubeMusic.exe',
    title: 'Signal - Version 2',
    album: 'Fixture',
    kind: 'Video',
  }
  expect(info(pwa)).toMatchObject({ title: pwa.title, artist: song.artist, album: pwa.album, eligible: true })
  for (const s of [
    pwa,
    { ...song, title: 'Test Signal • YouTube Music' },
    { ...song, artist: 'Studio A - YouTube Music' },
    { ...song, album: 'YouTube Music' },
  ]) {
    expect(sessionLabel(s)).toBe('YouTube Music')
    expect(info(s).eligible).toBe(true)
  }
  const parsed = parseBridgeLine(
    JSON.stringify({ type: 'sessions', sessions: [{ ...song, youtubeMusic: true }] }),
  )
  if (parsed?.type !== 'sessions') throw Error('Expected sessions')
  expect(sessionLabel(parsed.sessions[0]!)).toBe('YouTube Music')
  expect(info({ ...song, title: 'Studio A - Test Signal | Official Music Video' })).toMatchObject({
    artist: song.artist,
    title: song.title,
    eligible: true,
  })
  expect(
    choose({ sessions: [{ ...song, app: 'Spotify.exe', status: 'Paused' }, song], current: null }, null, ''),
  ).toBe(song)
})
it('searches automatically, keeping the album and verifying timing', async () => {
  const { lookup, request } = provider(timed)
  const s = { ...song, title: 'Test Signal - YouTube Music', artist: 'Studio A • Fixture', album: 'Fixture' }
  const result = await lookup.find(info(s))
  expect(result.status).toBe('found')
  expect(result.lyrics?.lines.length).toBe(2)
  const params = new URL(request.mock.calls[0]![0]).searchParams
  expect(params.get('artist_name')).toBe(song.artist)
  expect(params.get('album_name')).toBe(s.album)
  expect(params.get('track_name')).toBe(song.title)
})
it('blocks nonmusic, incomplete media and wrong recordings before display', async () => {
  const { lookup, request } = provider({ ...timed, artistName: 'Someone Else' })
  for (const change of [
    { title: 'Software tutorial' },
    { title: 'Podcast episode' },
    { end: 0 },
    { artist: '' },
    { kind: 'Video' },
  ]) {
    expect((await lookup.find(info({ ...song, ...change }))).lyrics).toBeNull()
  }
  expect(request).not.toHaveBeenCalled()
  expect((await lookup.find(info(song))).lyrics).toBeNull()
  expect(request).toHaveBeenCalled()
})
it('reports mismatched video length and allows an explicit manual studio lookup', async () => {
  const { lookup } = provider(timed)
  const t = info({ ...song, end: 197 })
  expect(await lookup.find(t)).toEqual({ status: 'duration-mismatch', lyrics: null })
  expect((await lookup.find(t, { title: t.title, artist: t.artist })).status).toBe('found')
})
it('handles delayed clocks and ignores late covers belonging to the previous song', () => {
  const w = new MediaWatcher({ scriptPath: '', log: () => {}, pinned: () => '' })
  const tracks: boolean[] = [],
    images: string[] = []
  w.on('track', (t) => tracks.push(!!t?.eligible))
  w.on('artwork', (a) => images.push(a.data.toString()))
  const apply = (s: typeof song) => w['apply']({ type: 'sessions', sessions: [s], current: s.app, t: 10000 })
  const art = (s: typeof song, data: string) =>
    w['handleLine'](
      JSON.stringify({
        type: 'art',
        key: rawKey(s),
        mime: 'image/png',
        data: Buffer.from(data).toString('base64'),
      }),
    )
  const next = { ...song, title: 'Second signal' }
  apply({ ...song, end: 0 })
  apply(song)
  art(song, 'initial')
  apply(next)
  art(song, 'late')
  art(next, 'new')
  art(next, 'updated')
  expect(tracks).toEqual([false, true, true])
  expect(images).toEqual(['initial', 'new', 'updated'])
})
