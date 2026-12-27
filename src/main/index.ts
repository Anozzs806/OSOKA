import { maskSize } from '@shared/particles'
import { restore, editProfile } from '@shared/profiles'
import { readMask, importParticleImage } from './particle-image'
import { albumWallpaper, displayMs, TrackSequence } from '@shared/playback'
import {
  app,
  powerMonitor,
  BrowserWindow,
  Menu,
  Tray,
  screen,
  nativeImage,
  dialog,
  ipcMain,
  powerSaveBlocker,
  shell,
} from 'electron'
import { join, resolve } from 'node:path'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { readFile, stat, writeFile, mkdtemp, rm } from 'node:fs/promises'
import { Desktop, startSurface } from './desktop'
import { STYLE_IDS } from '@shared/types'
import { Audio } from './audio'
import { MediaWatcher } from './media/watcher'
import { sessionLabel, sessionId, browser } from './media/sources'
import { Lookup } from './lyrics/lookup'
import { parseLocal } from './lyrics/lyricsfile'
import { parseLrc } from './lyrics/lrc'
import { buildTimedLyrics } from './lyrics/word-timing'
import { extractPalette } from './palette/extract'
import { effects, defaults, type State, type Action } from '@shared/state'
import { createLogger } from './logger'

app.commandLine.appendSwitch(
  'disable-features',
  'HardwareMediaKeyHandling,MediaSessionService,CalculateNativeWinOcclusion',
)
app.setName('OSOKA')
app.setAppUserModelId('OSOKA.Desktop')
const verify = process.argv.includes('--verify')
const smoke = process.argv.includes('--smoke')
const res = app.isPackaged ? process.resourcesPath : join(app.getAppPath(), 'resources')
const user = app.getPath('userData')
const config = join(user, 'preferences.json')
const log = createLogger(join(user, 'osoka.log'), !app.isPackaged || verify)
const state: State = {
  prefs: { ...defaults },
  profiles: {},
  monitors: [],
  sources: [],
  controls: [],
  track: null,
  anchor: null,
  art: '',
  colors: null,
  lyrics: null,
  status: 'Waiting for a player',
  volume: -1,
}
const legacy = join(app.getPath('appData'), 'Rona')
const previous = !existsSync(config) && existsSync(join(legacy, 'preferences.json'))
if (
  !verify &&
  !smoke &&
  !process.argv.some((v) => v.startsWith('--osoka-wallpaper=')) &&
  (existsSync(config) || previous)
) {
  try {
    Object.assign(
      state,
      restore(JSON.parse(readFileSync(previous ? join(legacy, 'preferences.json') : config, 'utf8'))),
    )
    if (previous) {
      state.prefs.login = false
      save()
    }
  } catch {
    log('Could not read preferences. Using defaults.')
  }
}
const particlePath = join(user, 'particle-mask.bin')
if (
  !verify &&
  previous &&
  !smoke &&
  !existsSync(particlePath) &&
  existsSync(join(legacy, 'particle-mask.bin')) &&
  !process.argv.some((v) => v.startsWith('--osoka-wallpaper='))
) {
  try {
    writeFileSync(particlePath, Buffer.from(readMask(join(legacy, 'particle-mask.bin')), 'base64'), {
      flag: 'wx',
    })
  } catch {
    log('Could not migrate the custom image.')
  }
}
if (!verify && existsSync(particlePath)) {
  try {
    state.particleMask = readMask(particlePath)
  } catch {
    log('Could not load the particle image.')
  }
}
state.prefs.mode = 'Wallpaper'
let panel: BrowserWindow, layer: BrowserWindow, tray: Tray
let desktop: Desktop | undefined
let locked = false
let closing = false,
  blocker: number | undefined,
  request = 0,
  write: NodeJS.Timeout | undefined
const watcher = new MediaWatcher({
  scriptPath: join(res, 'smtc-bridge.ps1'),
  log,
  pinned: () => state.prefs.source,
})
const lookup = new Lookup(user, () => state.prefs.netease)
const audio = new Audio(join(res, 'Loopback.exe'), (v, r) => {
  if (closing) return
  const changed = state.volume !== v
  state.volume = v
  if (!locked && (changed || (state.anchor?.playing && state.prefs.light))) {
    desktop?.pulse(v, r)
    for (const w of [panel, layer])
      if (w && !w.isDestroyed() && (w.isVisible() || verify)) w.webContents.send('audio', v, r)
  }
})
const sequence = new TrackSequence()
let endTimer: NodeJS.Timeout | undefined
let pendingPause: NodeJS.Timeout | undefined
function publish() {
  if (closing) return
  clearTimeout(endTimer)
  const left = displayMs(state.track, state.anchor)
  const running = left > 0
  state.changedAt = sequence.update(state.track?.key ?? '', running)
  if (running && Number.isFinite(left)) {
    endTimer = setTimeout(publish, Math.min(Math.ceil(left), 2147483647))
    endTimer.unref()
  } else if (!running && state.anchor?.playing) {
    state.anchor = { ...state.anchor, playing: false, positionMs: state.track?.durationMs ?? 0 }
  }
  if (desktop?.error && !state.desktopError && tray) {
    tray.displayBalloon({
      title: 'OSOKA wallpaper unavailable',
      content: 'Could not attach behind the desktop icons. Retrying automatically.',
    })
  }
  state.desktopError = desktop?.error ?? false
  if (!running && pendingPause) {
    clearTimeout(pendingPause)
    pendingPause = undefined
  }
  desktop?.send(locked || (!!pendingPause && !albumWallpaper(state.prefs)))
  for (const w of [panel, layer])
    if (w && !w.isDestroyed())
      w.webContents.send('state', {
        ...state,
        profiles: w === panel ? state.profiles : undefined,
        suspended: locked || (!verify && (!w.isVisible() || w.isMinimized())),
      })
  audio.listen(
    !locked &&
      running &&
      state.prefs.light &&
      state.prefs.motion === 'Music' &&
      !!(desktop?.visible || layer?.isVisible() || (panel?.isVisible() && !panel?.isMinimized())),
  )
  const awake = !locked && running && state.prefs.awake
  if (awake && blocker === undefined) blocker = powerSaveBlocker.start('prevent-display-sleep')
  if (!awake && blocker !== undefined) {
    powerSaveBlocker.stop(blocker)
    blocker = undefined
  }
}
function save() {
  if (verify) return
  try {
    writeFileSync(
      config,
      JSON.stringify({ ...state.prefs, profiles: state.profiles, source: '', mode: 'Wallpaper' }, null, 2),
    )
  } catch {
    log('Preferences could not be saved.')
  }
}
function monitors() {
  const all = screen.getAllDisplays()
  state.monitors = all.map((s, i) => ({
    id: String(s.id),
    label: (s.label || 'Display ' + (i + 1)) + ' · ' + s.size.width + ' × ' + s.size.height,
  }))
  state.monitors.unshift({ id: 'all', label: 'All displays' })
  const selected = all.find((d) => String(d.id) === state.prefs.display) ?? screen.getPrimaryDisplay()
  if (state.prefs.display !== 'all') state.prefs.display = String(selected.id)
  return selected
}
function place() {
  const target = monitors()
  desktop?.refresh()
  if (state.prefs.mode === 'Fullscreen' && !verify) {
    if (!layer.isVisible()) {
      layer.setBounds(target.bounds)
      layer.show()
      layer.setFullScreen(true)
      layer.focus()
    }
  } else if (layer.isVisible()) {
    layer.setFullScreen(false)
    layer.hide()
  }
}
function openPanel() {
  if (state.prefs.mode === 'Fullscreen') change({ mode: 'Wallpaper' })
  panel.show()
  panel.focus()
  publish()
}
function menu() {
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Open OSOKA', click: openPanel },
      { type: 'separator' },
      {
        label: 'Show lyrics',
        type: 'checkbox',
        checked: state.prefs.lyrics,
        click: (item) => change({ lyrics: item.checked }),
      },
      {
        label: 'Show ambient light',
        type: 'checkbox',
        checked: state.prefs.light,
        click: (item) => change({ light: item.checked }),
      },
      { type: 'separator' },
      { label: 'Quit OSOKA', click: () => app.quit() },
    ]),
  )
}
function change(input: unknown) {
  const before = state.prefs
  const p = (state.prefs = editProfile(before, state.profiles!, input))
  if (p.login !== before.login && !verify) {
    try {
      app.setLoginItemSettings({ openAtLogin: p.login, path: process.execPath, args: ['--autostart'] })
    } catch {
      p.login = false
      state.status = 'Could not change startup settings'
    }
  }
  if (p.source !== before.source) watcher.refreshPolicy()
  if (!p.lyrics && !p.light) p.mode = 'Wallpaper'
  if (!p.lyrics && before.lyrics) ++request
  if (p.lyrics && (p.netease !== before.netease || (!before.lyrics && !state.lyrics))) void lyrics()
  if (
    p.display !== before.display ||
    p.mode !== before.mode ||
    p.lyrics !== before.lyrics ||
    p.light !== before.light
  ) {
    place()
    menu()
  }
  clearTimeout(write)
  write = setTimeout(save, 400)
  publish()
}
async function lyrics(manual?: { artist: string; title: string }, checkBrowser = false) {
  const token = ++request
  const t = state.track
  state.lyrics = null
  if (!t) {
    state.status = 'Waiting for a player'
    publish()
    return
  }
  if (!state.prefs.lyrics) {
    state.status = 'Lyrics off'
    publish()
    return
  }
  if (!manual && !t.eligible) {
    state.status = 'Unverified media · automatic lyrics off'
    publish()
    return
  }
  if (verify && !(checkBrowser && browser(t.app))) {
    state.status = 'Offline verification'
    publish()
    return
  }
  state.status = 'Looking for timed lyrics…'
  publish()
  try {
    const result = await lookup.find(t, manual)
    if (token !== request) return
    state.lyrics = result.lyrics
    state.status = result.lyrics
      ? (result.source === 'lrclib'
          ? 'LRCLIB'
          : result.source === 'netease'
            ? 'NetEase'
            : result.source === 'local'
              ? 'Local file'
              : 'Cache') +
        ' · ' +
        (result.lyrics.wordTiming === 'native' ? 'Word timing' : 'Estimated timing')
      : result.status === 'duration-mismatch'
        ? 'Different recording length · use Find lyrics'
        : result.status === 'instrumental'
          ? 'Instrumental'
          : result.status === 'error'
            ? 'Lookup unavailable · try again'
            : 'No confident match · search or open a file'
  } catch {
    if (token === request) state.status = 'Lyrics lookup failed'
  }
  publish()
}
let picking = false
async function imageAction(clear: boolean) {
  if (picking) return
  picking = true
  try {
    if (clear) {
      await rm(particlePath, { force: true })
      state.particleMask = undefined
    } else {
      const result = await dialog.showOpenDialog(panel, {
        title: 'Choose a particle image',
        properties: ['openFile'],
        filters: [{ name: 'PNG or JPEG', extensions: ['png', 'jpg', 'jpeg'] }],
      })
      const path = result.filePaths[0]
      if (result.canceled || !path) return
      state.particleMask = await importParticleImage(path, particlePath)
      state.imageRevision = (state.imageRevision ?? 0) + 1
    }
    publish()
  } catch {
    if (!closing)
      void dialog.showMessageBox(panel, {
        type: 'warning',
        title: 'Particle Image',
        message: clear ? 'Could not remove the saved image.' : 'Could not import this image.',
        detail: clear
          ? 'Check access to the OSOKA data folder.'
          : 'Use a PNG or JPEG with a visible shape, up to 10 MB and 25 megapixels. Transparent PNGs work best.',
      })
  } finally {
    picking = false
  }
}
async function file() {
  const track = state.track
  if (!track) return
  const res = await dialog.showOpenDialog(panel, {
    title: 'Open timed lyrics',
    filters: [{ name: 'LRC or Lyricsfile YAML', extensions: ['lrc', 'yaml', 'yml', 'lyricsfile'] }],
    properties: ['openFile'],
  })
  const path = res.filePaths[0]
  if (!path || track !== state.track) return
  const token = ++request
  try {
    if ((await stat(path)).size > 4 * 1024 * 1024) throw Error()
    const text = await readFile(path, 'utf8')
    if (token !== request) return
    const next = buildTimedLyrics(parseLocal(text), track.durationMs || undefined)
    if (!next) throw Error()
    state.lyrics = next
    state.status = 'Local file · ' + (next.wordTiming === 'native' ? 'Word timing' : 'Estimated timing')
  } catch {
    if (token === request) state.status = 'Choose a valid UTF-8 LRC or Lyricsfile YAML under 4 MB'
  }
  publish()
}
function wire() {
  watcher.on('sessions', (sessions, active) => {
    const list = sessions.map((s) => ({
      id: sessionId(s),
      label: sessionLabel(s) + (s.slot ? ' ' + (s.slot + 1) : '') + ' · ' + s.status,
    }))
    const caps = active?.controls ?? []
    const changed =
      JSON.stringify(list) !== JSON.stringify(state.sources) || caps.join() !== state.controls.join()
    state.player = active ? sessionLabel(active) : undefined
    state.sources = list
    state.controls = caps
    if (changed) publish()
  })
  watcher.on('track', (t, anchor) => {
    state.track = t
    state.anchor = anchor
    state.lyrics = null
    state.art = ''
    state.colors = null
    place()
    void lyrics()
  })
  watcher.on('anchor', (a) => {
    state.anchor = a
    publish()
  })
  watcher.on('health', (h) => {
    if (!h.ok) {
      state.status = 'Media controls unavailable · retrying'
      state.anchor = null
      state.lyrics = null
      publish()
    }
  })
  watcher.on('artwork', (a) => {
    if (a.key !== state.track?.key) return
    const image = nativeImage.createFromBuffer(a.data)
    if (image.isEmpty()) return
    const thumb = image.resize({ width: 160, height: 160 })
    const size = image.getSize()
    const large =
      Math.max(size.width, size.height) > 512
        ? image.resize(size.width > size.height ? { width: 512 } : { height: 512 })
        : image
    state.art = 'data:image/jpeg;base64,' + large.toJPEG(89).toString('base64')
    state.colors = extractPalette(thumb.toBitmap(), 160, 160)
    publish()
  })
  ipcMain.on('control', (event, action: Action, v: unknown) => {
    if (event.sender !== panel.webContents && event.sender !== layer.webContents) return
    if (action === 'ready') {
      publish()
      return
    }
    if (action === 'dismiss') {
      openPanel()
      return
    }
    const albumTransport =
      event.sender === layer.webContents &&
      state.prefs.mode === 'Fullscreen' &&
      state.prefs.style === 'Album Stage' &&
      ['play', 'pause', 'toggle', 'previous', 'next', 'seek'].includes(action)
    if ((event.sender !== panel.webContents && !albumTransport) || verify) return
    if (action === 'settings') change(v)
    else if (action === 'importImage' || action === 'clearImage') void imageAction(action === 'clearImage')
    else if (action === 'volume' && typeof v === 'number') audio.setVolume(v)
    else if (action === 'folder')
      void lookup.local
        .ensureDir()
        .then(() => shell.openPath(lookup.local.dir))
        .then((err) => {
          if (err) throw Error()
        })
        .catch(() => {
          state.status = 'Could not open lyrics folder'
          publish()
        })
    else if (action === 'file') void file()
    else if (
      action === 'search' &&
      v &&
      typeof v === 'object' &&
      'title' in v &&
      'artist' in v &&
      typeof v.title === 'string' &&
      typeof v.artist === 'string' &&
      v.title.trim()
    ) {
      void lyrics({ title: v.title.trim().slice(0, 240), artist: v.artist.trim().slice(0, 240) })
    } else transport(action, typeof v === 'number' ? v : 0)
  })
}
function transport(action: string, ms: number) {
  if (!state.controls.includes(action) || !Number.isFinite(ms) || locked) return
  if (action === 'seek' && (ms < 0 || ms > (state.track?.durationMs ?? 0))) return

  // The player may acknowledge a pause several hundred milliseconds later.
  // Clear now, then recover if it declines the request or does not reply.
  if (!albumWallpaper(state.prefs) && state.anchor?.playing && (action === 'pause' || action === 'toggle')) {
    clearTimeout(pendingPause)
    pendingPause = setTimeout(() => {
      pendingPause = undefined
      publish()
    }, 1500)
    desktop?.send(true)
  }
  watcher.control(action, ms)
}
async function create() {
  const opts = {
    webPreferences: {
      backgroundThrottling: !verify,
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
    show: false,
    icon: join(res, 'icon.ico'),
  }
  panel = new BrowserWindow({
    ...opts,
    title: 'OSOKA',
    width: 1190,
    height: 780,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#00000000', symbolColor: '#ffffff', height: 33 },
    minWidth: 890,
    minHeight: 660,
    backgroundColor: '#0a0b0f',
    autoHideMenuBar: true,
  })
  panel.removeMenu()
  layer = new BrowserWindow({
    ...opts,
    backgroundColor: '#10202a',
    frame: false,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    focusable: true,
    webPreferences: { ...opts.webPreferences, backgroundThrottling: false },
  })
  panel.on('close', (e) => {
    if (!closing) {
      e.preventDefault()
      panel.hide()
    }
  })
  layer.on('close', (e) => {
    if (!closing) {
      e.preventDefault()
      openPanel()
    }
  })
  for (const w of [panel, layer]) {
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    w.webContents.on('will-navigate', (e) => e.preventDefault())
    w.webContents.on('console-message', (d) => {
      if (d.level === 'error') log('Renderer error: ' + d.message)
    })
  }
  tray = new Tray(join(res, 'tray.ico'))
  tray.setToolTip('OSOKA')
  tray.on('click', openPanel)
  menu()
  wire()
  place()
  const refresh = () => {
    place()
    publish()
  }
  screen.on('display-added', refresh)
  screen.on('display-removed', refresh)
  screen.on('display-metrics-changed', refresh)
  await Promise.all(
    [panel, layer].map((w, i) => {
      const hash = i ? 'layer' : 'panel'
      const url = process.env.ELECTRON_RENDERER_URL
      return !app.isPackaged && url
        ? w.loadURL(url + '/stage.html#' + hash)
        : w.loadFile(join(__dirname, '../renderer/stage.html'), { hash })
    }),
  )
  powerMonitor.on('lock-screen', () => {
    locked = true
    publish()
  })
  powerMonitor.on('unlock-screen', () => {
    locked = false
    place()
    publish()
  })
  powerMonitor.on('suspend', () => {
    desktop?.send(true)
    audio.listen(false)
  })
  powerMonitor.on('resume', () => {
    desktop?.refresh(true)
    publish()
  })
  for (const w of [panel, layer]) {
    w.on('show', publish)
    w.on('hide', publish)
    w.on('minimize', publish)
    w.on('restore', publish)
  }
  if (!verify) {
    desktop = new Desktop(state, publish, log, transport)
    place()
  }
  audio.start()
  if (!verify && !process.argv.includes('--autostart')) panel.show()
  publish()
  if (verify) {
    await verifyBuild()
  } else watcher.start()
}
async function verifyBuild() {
  const pixels = Buffer.alloc(64 * 64 * 4, 255)
  pixels.fill(0, 0, 64 * 32 * 4)
  const testImage = nativeImage.createFromBitmap(pixels, { width: 64, height: 64 })
  const temp = await mkdtemp(join(app.getPath('temp'), 'osoka-image-check-'))
  const file = join(temp, 'input'),
    destination = join(temp, 'mask.bin')
  try {
    for (const bytes of [testImage.toPNG(), testImage.toJPEG(92)]) {
      await writeFile(file, bytes)
      const saved = await importParticleImage(file, destination)
      if (readMask(destination) !== saved || Buffer.from(saved, 'base64').length !== maskSize)
        throw Error('Particle image test failed')
    }
    const before = readMask(destination)
    await writeFile(file, 'Invalid input')
    const rejected = await importParticleImage(file, destination).then(
      () => false,
      () => true,
    )
    if (!rejected || readMask(destination) !== before) throw Error('Invalid image replaced an existing mask')
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
  console.log('PNG, JPEG, replacement, reload and invalid image checks passed.')

  const wait = (time: number) => new Promise((r) => setTimeout(r, time))
  if (process.argv.includes('--live')) {
    watcher.start()
    await wait(4800)
    const t = state.track
    console.log(
      'Media diagnostics',
      JSON.stringify({
        sources: state.sources.map((s) => s.label),
        active: state.player ?? '',
        duration: !!t?.durationMs,
        eligible: t?.eligible,
        playing: state.anchor?.playing,
        art: !!state.art,
        palette: !!state.colors,
        volume: state.volume >= 0,
        controls: state.controls,
      }),
    )
    if (t) {
      state.prefs.style = 'Album Stage'
      publish()
      await wait(500)
      const result = await panel.webContents.executeJavaScript(`(()=>{
        const stage=document.querySelector('#preview .album-stage')
        const cover=stage?.querySelector('.sleeve img')
        return { title:stage?.querySelector('strong')?.textContent,art:!!cover?.naturalWidth,
          position:Number(stage?.querySelector('input')?.value),label:document.getElementById('playerName')?.textContent}
      })()`)
      const a = state.anchor
      const pos = a ? a.positionMs + (a.playing ? (Date.now() - a.atEpochMs) * a.rate : 0) : 0
      console.log(
        'Live Album Stage',
        JSON.stringify({
          title: result.title === t.title,
          art: result.art,
          source: result.label === state.player,
          clock: !!a && Math.abs(pos - result.position) < 1100,
        }),
      )
      if (process.argv.includes('--check-browser-lyrics') && browser(t.app) && t.eligible) {
        await lyrics(undefined, true)
        await wait(300)
        const rendered = await panel.webContents.executeJavaScript(
          "!!document.querySelector('#preview .album-stage .album-lines .current')",
        )
        console.log(
          'Browser lyric lookup',
          JSON.stringify({
            status: state.status,
            timed: !!state.lyrics?.lines.length,
            rendered,
            current: state.track?.key === t.key,
          }),
        )
      }
      state.prefs.style = 'Wave'
    }
    for (const s of [...state.sources]) {
      state.prefs.source = s.id
      watcher.refreshPolicy()
      await wait(300)
      console.log(
        'Session check',
        s.label,
        JSON.stringify({
          active: state.player ?? '',
          art: !!state.art,
          colors: !!state.colors,
          duration: !!state.track?.durationMs,
          eligible: state.track?.eligible,
        }),
      )
    }
    state.prefs.source = ''
    watcher.stop()
  }
  state.volume = -1
  state.track = null
  state.player = undefined
  state.anchor = null
  state.art = ''
  state.colors = null
  state.controls = []
  state.sources = []
  state.status = 'Waiting for a player'
  publish()
  await wait(550)
  const capture = process.argv.find((a) => a.startsWith('--capture='))
  if (capture) {
    await panel.webContents.capturePage()
    await wait(220)
    writeFileSync(resolve(capture.slice(10)), (await panel.webContents.capturePage()).toPNG())
  }
  const ok = await panel.webContents.executeJavaScript(
    "!!window.osoka && document.querySelectorAll('[data-choice]').length===" +
      STYLE_IDS.length +
      " && !!document.querySelector('.phrase span')",
  )
  if (!ok) throw Error('Panel verification failed')
  const canPreview = await panel.webContents.executeJavaScript(`(()=>{
    document.querySelector('[data-choice="Messages"]').click()
    const ok=document.querySelector('#name').textContent==='Messages' &&
       document.querySelector('#preview .msg-thread') && !document.querySelector('#apply').disabled &&
       document.querySelector('.styles .chosen').dataset.choice==='Wave'
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))
    return !!ok&&document.querySelector('#name').textContent==='Wave'
  })()`)
  if (!canPreview) throw Error('Style preview changed the selection')
  const ui = (code: string) => panel.webContents.executeJavaScript(code)
  await ui(`document.querySelector('[data-choice="Album Stage"]').click()`)
  change({ profile: 'Album Stage', coverX: 74, lyricX: 28, size: 67 })
  await wait(100)
  if (
    state.prefs.style !== 'Wave' ||
    state.prefs.size !== 58 ||
    !(await ui(
      `document.querySelector('[data-pref="coverX"]').value==='74'&&document.querySelector('[data-pref="size"]').value==='67'`,
    ))
  )
    throw Error('Preview profile leaked into active settings')
  change({ style: 'Album Stage' })
  await wait(110)
  if (state.prefs.coverX !== 74 || state.prefs.lyricX !== 28) throw Error('Profile not restored')
  change({ style: 'Wave' })
  await wait(110)
  if (
    !(await ui(
      `document.querySelector('[data-pref="size"]').value==='58' && document.getElementById('albumLayout').hidden`,
    ))
  )
    throw Error('Wave profile not restored')
  change({ profile: 'Album Stage', resetStyle: true })
  console.log('Style preview, apply and restoration passed.')
  const demo = buildTimedLyrics(
    parseLrc('[00:00.00]<00:00.00>Timing <00:01.00>heart\n[00:02.00]Test complete'),
    4000,
  )
  if (!demo) throw Error('Timing fixture failed')
  state.lyrics = demo
  state.anchor = { trackKey: 'test', positionMs: 1250, atEpochMs: Date.now(), playing: false, rate: 1 }
  for (const style of STYLE_IDS) {
    state.prefs.style = style
    publish()
    await wait(90)
    for (const target of [panel, layer]) {
      const label = await target.webContents.executeJavaScript(`(()=>{
        const view=document.getElementById('preview')||document.querySelector('main')
        const root=view.querySelector('.original:not([hidden])')
        if (!view.querySelector('.scene.frozen'))return 'running'
        if(!root)return view.querySelector('.scene').dataset.look+'/'+view.querySelector('.now')?.textContent
        if(root.querySelector('.album-lines .current')?.textContent.includes('heart'))return 'Album Stage/heart'
        if(root.querySelector('canvas.magnetic'))return root.dataset.style+'/'+root.querySelector('.magnetic').dataset.current
        if(root.querySelector('.kinetic'))return root.dataset.style+'/'+root.querySelector('.kinetic').dataset.current
        if(root.querySelector('.lines-word,.slot-face,.msg-bubble:not(.msg-typing)')&&root.textContent.includes('heart'))return root.dataset.style+'/heart'
        if(root.querySelector('.network'))return root.dataset.style+'/'+root.querySelector('.network')?.dataset.current
        if(root.querySelector('.ship-word'))return 'Ship/heart'
        if(root.querySelector('.visual-icon svg'))return 'Visual/heart'
        if(root.querySelector('canvas.fisheye-canvas')?.getContext('webgl'))return root.dataset.style+'/heart'
        return 'No matching elements'
      })()`)
      if (label !== style + '/heart') throw Error('Paused renderer mismatch for ' + style + ': ' + label)
    }
  }
  console.log('Both renderers passed all 26 paused style checks.')
  state.prefs.glow = 0
  await panel.webContents.executeJavaScript("document.querySelector('[data-page=light]').click()")
  for (const effect of effects) {
    state.prefs.effect = effect
    publish()
    await wait(90)
    for (const target of [panel, layer]) {
      const code = await target.webContents.executeJavaScript(`(()=>{
       const canvas=document.querySelector('.glow')
       const gl=canvas?.getContext('webgl')
       const program=gl?.getParameter(gl.CURRENT_PROGRAM)
       if(!program)return -1
       const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
       const alpha=(x,y)=>{const px=new Uint8Array(4);gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return px[3]}
       gl.drawArrays(gl.TRIANGLES,0,3)
       if(![alpha(0,0),alpha(w-1,0),alpha(0,h-1),alpha(w-1,h-1)].every(a=>a>0)) return -2
       if(alpha(w>>1,h>>1)!==0)return -3
       return gl.getError()===gl.NO_ERROR?gl.getUniform(program,gl.getUniformLocation(program,'kind')):-1
      })()`)
      if (code !== effects.indexOf(effect)) throw Error('WebGL verification failed for ' + effect)
    }
  }
  console.log('Both renderers passed all seven edge checks including corner coverage.')
  console.log('OSOKA_READY')
  app.quit()
}
app.on('window-all-closed', () => {})
app.on('before-quit', () => {
  closing = true
  desktop?.stop()
  watcher.stop()
  audio.stop()
  tray?.destroy()
  if (write) save()
})
const surface = process.argv.find((arg) => arg.startsWith('--osoka-wallpaper='))
if (surface) void startSurface(surface.split('=')[1]!, res).catch(() => app.exit(2))
else if (!verify && !smoke && !app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (panel) openPanel()
  })
  app
    .whenReady()
    .then(async () => {
      if (smoke) {
        console.log('OSOKA_READY')
        app.quit()
      } else await create()
    })
    .catch((e) => {
      log('Startup failed: ' + String(e))
      app.exit(1)
    })
}
