import { albumAction, pausedAlbum } from '@shared/playback'
import { isMagnetic } from '@shared/types'
import { app, BrowserWindow, ipcMain, screen, type Display } from 'electron'
import { spawn, type ChildProcess } from 'node:child_process'
import { createInterface } from 'node:readline'
import { join } from 'node:path'
import { mkdirSync } from 'node:fs'
import type { State } from '@shared/state'

import { createConnection, createServer, type Server, type Socket } from 'node:net'
import { randomUUID } from 'node:crypto'
const address = (token: string) => '\\\\.\\pipe\\osoka-' + token
interface Surface {
  server: Server
  socket?: Socket
  child: ChildProcess
  art?: string
  mask?: string
  paused: boolean
  error: boolean
  timer?: NodeJS.Timeout
  retries: number
}

// Explorer owns the lifetime of its child windows. Isolate the Chromium HWND
// so a shell restart cannot take down the tray, playback clock or audio bridge.
export class Desktop {
  private surfaces = new Map<number, Surface>()
  private idleTimer?: NodeJS.Timeout
  private stopped = false
  private geometry = ''
  private locked = false
  constructor(
    private state: State,
    private update: () => void,
    private log: (s: string) => void,
    private transport: (action: string, ms: number) => void,
  ) {}
  get error() {
    return Array.from(this.surfaces.values()).some((v) => v.error)
  }
  get visible() {
    return Array.from(this.surfaces.values()).some((v) => !v.paused)
  }
  send(locked: boolean) {
    this.locked = locked
    if (this.state.anchor?.playing || pausedAlbum(this.state)) {
      clearTimeout(this.idleTimer)
      this.idleTimer = undefined
      if (!this.surfaces.size) this.refresh()
    } else if (this.surfaces.size && !this.idleTimer) {
      // The renderer clears immediately. Keep the host warm across a track change.
      this.idleTimer = setTimeout(() => {
        this.idleTimer = undefined
        if (!this.state.anchor?.playing && !pausedAlbum(this.state)) {
          this.remove()
          this.geometry = ''
        }
      }, 1000)
    }
    for (const s of this.surfaces.values()) {
      if (s.socket?.writable) {
        const { art, particleMask, prefs } = this.state
        const cover = prefs.style === 'Album Stage' || prefs.background === 'Cover' ? art : ''
        const mask = prefs.style === 'Particle Image' ? (particleMask ?? '') : ''
        // The local pipe is ordered. Omit unchanged bitmaps until this surface reconnects.
        s.socket.write(
          JSON.stringify({
            ...this.state,
            profiles: undefined,
            art: s.art === cover ? undefined : cover,
            particleMask: s.mask === mask ? undefined : mask,
            suspended: locked || s.paused,
          }) + '\n',
        )
        s.art = cover
        s.mask = mask
      }
    }
  }
  pulse(v: number, r: import('@shared/energy').Energy) {
    for (const s of this.surfaces.values())
      if (!s.paused && !this.locked && s.socket?.writable && !s.socket.writableNeedDrain)
        s.socket.write(JSON.stringify([v, r]) + '\n')
  }
  refresh(force = false) {
    if (this.stopped) return
    const p = this.state.prefs
    const all = screen.getAllDisplays()
    const chosen = p.display === 'all' ? all : all.filter((d) => String(d.id) === p.display)
    const displays =
      (!this.state.anchor?.playing && !pausedAlbum(this.state) && !this.surfaces.size) ||
      (!p.lyrics && !p.light)
        ? []
        : chosen.length
          ? chosen
          : [screen.getPrimaryDisplay()]
    const signature = JSON.stringify(displays.map((d) => [d.id, d.workArea, d.scaleFactor]))
    if (!force && signature === this.geometry) return
    this.geometry = signature
    this.remove()
    for (const display of displays) this.create(display, 0)
  }
  private create(display: Display, retries: number) {
    const args = app.isPackaged ? [] : [app.getAppPath()]
    const token = randomUUID()
    args.push('--osoka-wallpaper=' + display.id, '--osoka-channel=' + token)
    const server = createServer()
    server.listen(address(token))
    const child = spawn(process.execPath, args, { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const entry: Surface = { child, server, paused: true, error: false, retries }
    this.surfaces.set(display.id, entry)
    const current = () => !this.stopped && this.surfaces.get(display.id) === entry
    const fail = () => {
      if (!current()) return
      entry.paused = entry.error = true
      this.log('Desktop host unavailable for display ' + display.id)
      this.update()
    }
    entry.timer = setTimeout(fail, 9000)
    child.on('error', fail)
    child.stdin.on('error', () => {})
    child.stderr.on('data', (chunk) => {
      if (/FATAL|ERROR/.test(String(chunk))) this.log('Desktop renderer reported a system error.')
    })
    child.once('close', (code) => {
      clearTimeout(entry.timer)
      server.close()
      entry.socket?.destroy()
      if (!current()) return
      entry.paused = true
      this.log('Desktop process ended (' + code + '). Reconnecting to the shell.')
      if (entry.retries >= 2) fail()
      else this.update()
      entry.timer = setTimeout(
        () => {
          if (current()) this.create(display, entry.retries + 1)
        },
        Math.min(12000, 1400 * (entry.retries + 1)),
      )
    })
    child.stdout.resume()
    server.on('error', fail)
    server.on('connection', (socket) => {
      if (!current() || entry.socket) {
        socket.destroy()
        return
      }
      entry.socket = socket
      server.close()
      socket.on('error', () => {})
      createInterface({ input: socket }).on('line', (line) => {
        if (!current() || !line.startsWith('OSOKA:')) return
        const status = line.slice('OSOKA:'.length)
        if (status.startsWith('hit ')) {
          const event = /^hit ([0-3]) (\d{1,5})$/.exec(status)
          const { prefs, track, anchor, controls } = this.state
          if (
            !event ||
            entry.paused ||
            this.locked ||
            !prefs.lyrics ||
            prefs.style !== 'Album Stage' ||
            prefs.mode !== 'Wallpaper' ||
            !anchor ||
            (!anchor.playing && !pausedAlbum(this.state)) ||
            track?.key !== anchor.trackKey
          )
            return
          const action = albumAction(anchor.playing, controls, Number(event[1]))
          const percent = Number(event[2])
          if (percent <= 10000 && action)
            this.transport(action, Math.round(((track?.durationMs ?? 0) * percent) / 10000))
          return
        }
        this.log('Desktop ' + display.id + ': ' + status)
        if (status === 'error') {
          fail()
          return
        }
        if (status !== 'visible' && status !== 'covered') return
        clearTimeout(entry.timer)
        entry.error = false
        entry.retries = 0
        entry.paused = status !== 'visible'
        this.update()
      })
    })
  }
  private remove() {
    const old = [...this.surfaces.values()]
    this.surfaces.clear()
    for (const s of old) {
      clearTimeout(s.timer)
      s.server.close()
      s.socket?.end()
      const timer = setTimeout(() => {
        if (s.child.exitCode === null) s.child.kill()
      }, 1500)
      timer.unref()
    }
  }
  stop() {
    clearTimeout(this.idleTimer)
    this.stopped = true
    this.remove()
  }
}

export async function startSurface(id: string, resources: string) {
  if (!/^-?[0-9]+$/.test(id)) throw Error('Invalid monitor')
  const data = join(app.getPath('userData'), 'Walls', id)
  mkdirSync(data, { recursive: true })
  app.setPath('userData', data)
  app.setPath('sessionData', data)
  const token = process.argv.find((s) => s.startsWith('--osoka-channel='))?.split('=')[1]
  if (!token || !/^[a-f0-9-]{36}$/.test(token)) throw Error('Missing desktop channel')
  const socket = createConnection(address(token))
  socket.on('error', () => app.quit())
  const commands = createInterface({ input: socket })
  commands.on('close', () => app.quit())
  await app.whenReady()
  const display = screen.getAllDisplays().find((d) => String(d.id) === id)
  if (!display) throw Error('Display is disconnected')
  const win = new BrowserWindow({
    ...display.workArea,
    show: false,
    frame: false,
    thickFrame: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    transparent: true,
    backgroundColor: '#00000000',
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      preload: join(__dirname, '../preload/index.js'),
    },
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.webContents.on('render-process-gone', () => app.exit(2))
  win.on('closed', () => app.quit())
  const url = process.env.ELECTRON_RENDERER_URL
  if (url && !app.isPackaged) await win.loadURL(url + '/stage.html#wallpaper')
  else await win.loadFile(join(__dirname, '../renderer/stage.html'), { hash: 'wallpaper' })
  // A shell child cannot receive mouse events without blocking desktop icons.
  // The native helper separately validates Album Stage control hits on empty desktop space.
  let pointerTimer: NodeJS.Timeout | undefined
  const areaDip = display.workArea
  let dx = 0,
    dy = 0
  function samplePointer() {
    const point = screen.getCursorScreenPoint()
    const x = ((point.x - areaDip.x) / areaDip.width) * 2 - 1
    const y = ((point.y - areaDip.y) / areaDip.height) * 2 - 1
    const inside = Math.abs(x) <= 1 && Math.abs(y) <= 1
    const nextX = inside ? x : 2
    const nextY = inside ? y : 2
    if (nextX === dx && nextY === dy) return
    dx = nextX
    dy = nextY
    if (!win.isDestroyed()) win.webContents.send('tilt', dx, dy)
  }
  win.on('closed', () => clearInterval(pointerTimer))
  let art = '',
    mask = '',
    samplePeriod = 16
  commands.on('line', (line) => {
    if (win.isDestroyed()) return
    const data = JSON.parse(line)
    if (Array.isArray(data)) win.webContents.send('audio', data[0], data[1])
    else {
      art = data.art ?? art
      mask = data.particleMask ?? mask
      data.art = art
      data.particleMask = mask
      win.webContents.send('state', data)
      const active =
        !data.suspended &&
        data.anchor?.playing &&
        (data.prefs.pointer || (data.prefs.particlePointer && isMagnetic(data.prefs.style))) &&
        data.prefs.lyrics &&
        (!!data.lyrics || data.prefs.style === 'Album Stage')
      const period = data.prefs.lowPower ? 33 : 16
      if (active && (!pointerTimer || samplePeriod !== period)) {
        clearInterval(pointerTimer)
        samplePeriod = period
        pointerTimer = setInterval(samplePointer, period)
      }
      if (!active && pointerTimer) {
        clearInterval(pointerTimer)
        pointerTimer = undefined
        dx = dy = 0
        win.webContents.send('tilt', 2, 2)
      }
    }
  })
  const hwnd = win.getNativeWindowHandle().readBigUInt64LE().toString()
  const area = screen.dipToScreenRect(null, display.workArea)
  const args = [hwnd, String(process.pid), ...[area.x, area.y, area.width, area.height].map(String)]
  const child = spawn(join(resources, 'Desktop.exe'), args, { windowsHide: true })
  child.stdin.on('error', () => {})
  ipcMain.on('album-zones', (event, values: unknown) => {
    if (
      event.sender !== win.webContents ||
      !Array.isArray(values) ||
      ![0, 16].includes(values.length) ||
      !values.every((v) => Number.isInteger(v) && v >= 0 && v <= 10000)
    )
      return
    if (child.stdin.writable) child.stdin.write(values.join(' ') + '\n')
  })
  app.on('before-quit', () => child.kill())
  child.on('error', () => app.exit(3))
  child.once('close', (code) => app.exit(code ?? 1))
  // Native ShowWindow alone does not wake Chromium's compositor. Only expose
  // the surface after the helper has validated the z-order below the icon view.
  createInterface({ input: child.stdout }).on('line', (line) => {
    if (line.startsWith('attached')) win.showInactive()
    socket.write('OSOKA:' + line + '\n')
  })
}
