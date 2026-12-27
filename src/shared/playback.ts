import type { State } from './state'
import type { PlaybackAnchor, TrackInfo } from './types'

// The display lifetime follows the media timeline, never the lyrics offset.
export function remainingMs(
  track: Pick<TrackInfo, 'key' | 'durationMs'> | null,
  a: PlaybackAnchor | null,
  now = Date.now(),
) {
  if (!track || !a?.playing || a.trackKey !== track.key || !(a.rate > 0)) return 0
  if (!track.durationMs) return Infinity
  return Math.max(0, (track.durationMs - a.positionMs) / a.rate - Math.max(0, now - a.atEpochMs))
}

// Allow one short interval for a still-playing source to report its next song.
// Album Stage can retain a paused player independently of the animation clock.
export function displayMs(
  track: Pick<TrackInfo, 'key' | 'durationMs'> | null,
  a: PlaybackAnchor | null,
  now = Date.now(),
) {
  if (!track || !a?.playing || a.trackKey !== track.key || !(a.rate > 0)) return 0
  if (!track.durationMs) return Infinity
  const end = a.atEpochMs + (track.durationMs - a.positionMs) / a.rate
  return Math.max(0, end + 420 - now)
}

export function albumWallpaper(p: Pick<State['prefs'], 'style' | 'mode' | 'lyrics'>) {
  return p.style === 'Album Stage' && p.mode === 'Wallpaper' && p.lyrics
}

export function pausedAlbum({ prefs, track, anchor }: Pick<State, 'prefs' | 'track' | 'anchor'>) {
  return !!(
    albumWallpaper(prefs) &&
    track?.title &&
    anchor &&
    !anchor.playing &&
    anchor.trackKey === track.key &&
    (!track.durationMs || anchor.positionMs < track.durationMs)
  )
}

export function albumAction(playing: boolean, controls: string[], zone: number) {
  const center = playing ? 'pause' : 'play'
  const action = ['previous', controls.includes(center) ? center : 'toggle', 'next', 'seek'][zone]
  return action && controls.includes(action) ? action : undefined
}

export class TrackSequence {
  private key = ''
  private stoppedAt: number | null = null
  private changedAt = 0
  update(key: string, active: boolean, now = Date.now()) {
    if (!active) {
      this.stoppedAt ??= now
      this.changedAt = 0
    } else {
      if (this.key !== key) {
        this.changedAt = this.key && (this.stoppedAt === null || now - this.stoppedAt < 1800) ? now : 0
        this.key = key
      }
      this.stoppedAt = null
    }
    return this.changedAt
  }
}
