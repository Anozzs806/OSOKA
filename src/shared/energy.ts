export function level(last: number, rms: number) {
  const target = Math.min(1, Math.sqrt(Math.max(0, rms) * 3.8))
  return last + (target - last) * (target > last ? 0.61 : 0.13)
}

// Frequency ranges match the boundaries in Loopback.cs (165 Hz and 1.94 kHz).
export const silence = () => ({
  bass: 0,
  mid: 0,
  treble: 0,
  beat: 0,
  bounce: 0,
  power: 0,
  bands: Array<number>(16).fill(0),
})
export type Energy = ReturnType<typeof silence>
export class Dynamics {
  private last = -Infinity
  private beatAt = -Infinity
  private previous = 0
  private floor = 0.004
  private velocity = 0
  private e = silence()
  sample(rms: number, raw: number[], now: number): Energy {
    if (now - this.last > 500) {
      this.e = silence()
      this.velocity = this.previous = 0
      this.floor = 0.004
    }
    const dt = Math.min(0.065, Math.max(0.001, (now - this.last) / 1000))
    this.last = now
    const e = this.e
    const band = (lo: number, hi: number) => Math.hypot(...raw.slice(lo, hi))
    const bass = band(0, 4),
      mid = band(4, 11),
      treble = band(11, 16)
    const envelope = (v: number, x: number, gain: number) => {
      const y = 1 - Math.exp(-x * gain)
      return v + (y - v) * (1 - Math.exp(-dt / (y > v ? 0.018 : 0.16)))
    }
    const rise = bass - this.previous
    this.previous = bass
    e.beat *= Math.exp(-dt / 0.13)
    if (
      rms > 0.003 &&
      bass > Math.max(0.002, this.floor * 1.24) &&
      rise > Math.max(0.001, this.floor * 0.12) &&
      now - this.beatAt > 180
    ) {
      this.beatAt = now
      e.beat = Math.min(1, rise / Math.max(0.003, this.floor) + bass * 5)
      this.velocity += e.beat * 9
    }
    this.floor += (bass - this.floor) * (1 - Math.exp(-dt / 0.68))
    e.power = level(e.power, rms)
    e.bass = envelope(e.bass, bass, 19)
    e.mid = envelope(e.mid, mid, 14)
    e.treble = envelope(e.treble, treble, 28)
    e.bands = e.bands.map((v, i) => envelope(v, raw[i] ?? 0, 26 + i * 2))
    for (let left = dt; left > 0; left -= 0.01) {
      const step = Math.min(left, 0.01)
      this.velocity += (92 * (e.bass * 0.4 - e.bounce) - 10 * this.velocity) * step
      e.bounce = Math.max(-0.22, Math.min(1.5, e.bounce + this.velocity * step))
    }
    return e
  }
}
