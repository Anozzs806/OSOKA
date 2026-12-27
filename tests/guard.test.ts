import { expect, it, vi } from 'vitest'
import { Lookup } from '../src/main/lyrics/lookup'
import { LrclibClient } from '../src/main/lyrics/lrclib'
it('does not query the web for unclassified videos and rejects mismatched durations', async () => {
  const query = vi.spyOn(LrclibClient.prototype, 'find').mockResolvedValue({
    status: 'found',
    record: {
      id: 1,
      artistName: 'Studio A',
      trackName: 'Sample B',
      albumName: null,
      duration: 210,
      plainLyrics: null,
      syncedLyrics: '[00:01]Test',
      instrumental: false,
    },
  })
  try {
    const lookup = new Lookup('.', () => false)
    const t = {
      key: 'X',
      app: 'msedge.exe',
      artist: 'Studio A',
      title: 'Sample B',
      album: '',
      durationMs: 205000,
      eligible: false,
    }
    expect((await lookup.find(t)).lyrics).toBeNull()
    expect(query).not.toHaveBeenCalled()
    expect((await lookup.find({ ...t, eligible: true })).lyrics).toBeNull()
    expect((await lookup.find({ ...t, eligible: true, durationMs: 210000 })).lyrics).toBeTruthy()
  } finally {
    query.mockRestore()
  }
})
