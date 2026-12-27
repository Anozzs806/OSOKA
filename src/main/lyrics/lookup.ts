import { join } from 'node:path'
import { LocalLyrics } from './local'
import { LyricsCache } from './cache'
import { LrclibClient } from './lrclib'
import { NeteaseClient } from './netease'
import { LyricsService, recordToTimedLyrics, type LyricsResult } from './service'
import type { TrackInfo } from '@shared/types'
import { browser, confirmed, sameSong } from '../media/sources'
import { hasTiming } from './match'

export class Lookup {
  private client = new LrclibClient({ userAgent: 'OSOKA Desktop/0.1.8', retries: 1 })
  private service: LyricsService
  readonly local: LocalLyrics
  constructor(root: string, enabled: () => boolean) {
    this.local = new LocalLyrics(join(root, 'Lyrics'))
    this.service = new LyricsService({
      client: this.client,
      local: this.local,
      cache: new LyricsCache(join(root, 'Cache')),
      log: (msg) => console.log(msg),
      wordLevel: { client: new NeteaseClient(), enabled },
    })
  }
  async find(
    t: TrackInfo & { eligible: boolean },
    manual?: { artist: string; title: string },
  ): Promise<LyricsResult> {
    const missing: LyricsResult = { status: 'not-found', lyrics: null }
    if (!manual && !t.eligible) return missing
    const q = manual ? { ...t, ...manual, album: '' } : t
    if (!manual && !browser(t.app)) return this.service.get(q)
    let mismatch = false
    let result = await this.client.find(
      q,
      manual
        ? undefined
        : (record) => {
            if (confirmed(q, record)) return true
            if (record.duration > 0 && hasTiming(record) && sameSong(q, record)) mismatch = true
            return false
          },
    )
    // A user may explicitly choose the studio lyrics for a longer video edit.
    if (manual && browser(t.app) && result.status === 'not-found' && q.durationMs > 0)
      result = await this.client.find(
        { ...q, durationMs: 0 },
        (record) => sameSong(q, record) && hasTiming(record),
      )
    if (result.status === 'not-found' && mismatch) return { status: 'duration-mismatch', lyrics: null }
    if (result.status === 'error') return { status: 'error', lyrics: null }
    if (result.status !== 'found' || (!manual && !confirmed(q, result.record))) return missing
    if (result.record.instrumental) return { status: 'instrumental', lyrics: null }
    const lyrics = recordToTimedLyrics(result.record, t.durationMs)
    return lyrics ? { status: 'found', lyrics, source: 'lrclib' } : missing
  }
}
