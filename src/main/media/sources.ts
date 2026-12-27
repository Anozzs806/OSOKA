import type { RawSession } from './protocol'

import { selectSession, toTrackInfo } from './select'
import { normalizeForMatch } from '../lyrics/normalize'
import type { LrclibRecord, TrackQuery } from '../lyrics/match'

export const browser = (app: string) =>
  /chrome|msedge|microsoftedge|firefox|brave|vivaldi|opera|youtube|chromium|zenbrowser/i.test(app)
const musicApp = /music\.youtube\.com|youtube[\s._-]*music/i
const serviceTag = /(?:^|\s+[-–—|•·]\s+)(?:youtube\s*music|music\.youtube\.com)\s*$/i
export const youtubeMusic = (s: RawSession) =>
  browser(s.app) &&
  (!!s.youtubeMusic || musicApp.test(s.app) || [s.title, s.artist, s.album].some((v) => serviceTag.test(v)))
export const sessionLabel = (s: RawSession) => (youtubeMusic(s) ? 'YouTube Music' : playerLabel(s.app))
export function sourceName(app: string) {
  if (musicApp.test(app)) return 'YouTube Music'
  if (/spotify/i.test(app)) return 'Spotify'
  if (/applemusic|itunes/i.test(app)) return 'Apple Music'
  if (browser(app))
    return (
      'Browser · ' +
      (app.match(/chrome|msedge|edge|firefox|brave|vivaldi|opera|youtube|chromium|zenbrowser/i)?.[0] ??
        'Media')
    )
  return ''
}
export const supported = (s: RawSession) =>
  !!sourceName(s.app) || (s.kind === 'Music' && !!s.title.trim() && !!s.artist.trim())
export const playerLabel = (app: string) =>
  sourceName(app) ||
  app
    .split(/[\\/!]/)
    .pop()
    ?.replace(/\.exe$/i, '')
    .slice(0, 48) ||
  'Windows Media'
export const sessionId = (s: RawSession) => s.app + '#' + (s.slot ?? 0)
export function video(s: RawSession) {
  const music = youtubeMusic(s)
  const raw = s.title.replace(serviceTag, '').trim()
  const credit = s.artist
    .replace(serviceTag, '')
    .split(/\s+[•·]\s+/)[0]!
    .trim()
  const topic = /\s[-–—]\sTopic$/i.test(credit)
  const evidence =
    music ||
    topic ||
    (s.kind === 'Music' && !!s.album.trim()) ||
    /official (?:music )?(?:video|audio)|\blyrics?\b|\blyric video\b|\bm\/v\b|music video|visuali[sz]er/i.test(
      raw,
    )
  const skip =
    /\b(?:podcast|tutorial|reaction|review|gameplay|guide|news|trailer|interview|explained|shorts|vlog|episode|unboxing|walkthrough|how to|concert|compilation|playlist|live stream)\b/i.test(
      raw,
    )
  // Strip labels one at a time. Bare "video" and "audio" may be part of a title.
  let cleaned = raw.replace(/\s*[(\[]official[\])]\s*$/i, '').trim()
  const suffix =
    /(?:\s*[-|–—]\s*|\s*[(\[]\s*)(?:(?:official\s+)?(?:music\s+)?(?:video|audio|lyrics?|lyric video|visuali[sz]er|m\/v|mv)|hd|4k|youtube music|youtube)(?:\s*(?:hd|4k))?\s*[\])]?$|\s+(?:official (?:music )?(?:audio|video)|lyric video|lyrics|visuali[sz]er)$/i
  for (let pass = 0; pass < 5; pass++) {
    const shorter = cleaned.replace(suffix, '').trim()
    if (!shorter || shorter === cleaned) break
    cleaned = shorter
  }
  const split = cleaned.match(/^(.+?)\s+[-–—|]\s+(.+)$/)
  const channel = credit
    .replace(/\s[-–—]\sTopic$/i, '')
    .replace(/VEVO$/i, '')
    .trim()
  // Some official channels post "Track - Artist" rather than "Artist - Track".
  const reversed = !!split && !!channel && normalizeForMatch(split[2]!) === normalizeForMatch(channel)
  // A structured song title can contain a dash (for example a version suffix).
  const structured =
    music ||
    (s.kind === 'Music' &&
      !!split &&
      /\b(?:version|mix|edit|remaster(?:ed)?|acoustic|live|demo)\b/i.test(split[2]!))
  const keep =
    structured &&
    !!channel &&
    !reversed &&
    split &&
    normalizeForMatch(split[1]!) !== normalizeForMatch(channel)
  const artist = keep ? channel : ((reversed ? split?.[2] : split?.[1]) ?? channel).trim()
  const title = keep ? cleaned : ((reversed ? split?.[1] : split?.[2]) ?? cleaned).trim()
  // Short official labels are not evidence on their own. Require an artist channel match.
  const compact = (v: string) => normalizeForMatch(v).replace(/\s+/g, '')
  const artistChannel = !!split && !!compact(channel) && compact(channel) === compact(artist)
  const shortOfficial = artistChannel && (/VEVO$/i.test(s.artist) || /[(\[]official[\])]/i.test(raw))
  // Edge can expose just title, artist and Music for a YouTube Music tab.
  // Only request a candidate for clean, separate fields. Confirmation still
  // requires both names and a duration within two seconds.
  const plainSong =
    s.kind === 'Music' && !split && !!channel && !/^(?:youtube|various artists)$/i.test(channel)
  const duration = s.end - s.start
  return {
    artist,
    title,
    eligible: !!(
      artist &&
      title &&
      (evidence || shortOfficial || plainSong) &&
      !skip &&
      duration >= 30 &&
      duration <= 1200
    ),
  }
}
export function info(s: RawSession) {
  const t = toTrackInfo(s)
  if (!browser(s.app)) return { ...t, eligible: !!t.title }
  const v = video(s)
  const album = s.album.replace(serviceTag, '').trim()
  return { ...t, ...v, album: youtubeMusic(s) || s.kind === 'Music' ? album : '' }
}
export function choose(
  snapshot: { sessions: RawSession[]; current: string | null },
  prev: string | null,
  pinned: string,
) {
  const sessions = snapshot.sessions.filter(supported)
  if (pinned) return sessions.find((s) => sessionId(s) === pinned) ?? null
  const music = sessions.filter((s) => !browser(s.app) || video(s).eligible)
  return selectSession({ ...snapshot, sessions: music.length ? music : sessions }, prev, true)
}
export function sameSong(q: TrackQuery, r: LrclibRecord) {
  const equal = (x: string, y: string) =>
    !!normalizeForMatch(x) && normalizeForMatch(x) === normalizeForMatch(y)
  const artist = (v: string) =>
    v.replace(/\s+(?:ft\.?|feat\.?|featuring)\s+/gi, ', ').replace(/\s*,\s*/g, ' and ')
  return (
    equal(q.title, r.trackName) &&
    (equal(q.artist, r.artistName) || equal(artist(q.artist), artist(r.artistName)))
  )
}
export function confirmed(q: TrackQuery, r: LrclibRecord) {
  return (
    q.durationMs > 0 && r.duration > 0 && Math.abs(r.duration * 1000 - q.durationMs) <= 2000 && sameSong(q, r)
  )
}
