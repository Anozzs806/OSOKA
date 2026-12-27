import { Dynamics, silence, type Energy } from '@shared/energy'
import { spawn, type ChildProcess } from 'node:child_process'
import { createInterface } from 'node:readline'
export class Audio {
  private child: ChildProcess | null = null
  private dynamics = new Dynamics()
  private enabled = false
  constructor(
    private readonly path: string,
    private readonly sample: (volume: number, energy: Energy) => void,
  ) {}
  start() {
    const c = spawn(this.path, [], { windowsHide: true })
    this.child = c
    c.on('error', () => this.sample(-1, silence()))
    c.stdin.on('error', () => this.sample(-1, silence()))
    c.stderr.on('data', () => console.warn('Audio endpoint unavailable. Retrying.'))
    c.on('exit', () => {
      if (this.child === c) {
        this.child = null
        this.sample(-1, silence())
      }
    })
    createInterface({ input: c.stdout }).on('line', (line) => {
      const [v, r, ...bins] = line.split(' ').map(Number)
      if (
        v !== undefined &&
        r !== undefined &&
        Number.isFinite(v) &&
        Number.isFinite(r) &&
        bins.every(Number.isFinite)
      )
        this.sample(v, this.dynamics.sample(r, bins, performance.now()))
    })
  }
  listen(on: boolean) {
    if (this.enabled === on) return
    this.enabled = on
    this.child?.stdin?.write(on ? 'on\n' : 'off\n')
  }
  setVolume(v: number) {
    if (Number.isFinite(v) && v >= 0 && v <= 100) this.child?.stdin?.write(Math.round(v) + '\n')
  }
  stop() {
    this.child?.kill()
    this.child = null
  }
}
