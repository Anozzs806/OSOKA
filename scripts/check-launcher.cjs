// Run after npm run build. Synthetic track and IPC data, real Electron renderers.
const { app, BrowserWindow, ipcMain } = require('electron')
const path = require('path'),
  fs = require('fs'),
  assert = require('node:assert/strict')
const wait = (n) => new Promise((r) => setTimeout(r, n))
const output = path.resolve('release/launcher-check')
fs.mkdirSync(output, { recursive: true })
const state = {
  prefs: {
    style: 'Wave',
    font: 'Inter',
    size: 58,
    offset: 0,
    ink: '#fff7eb',
    accent: '#8ef2d0',
    second: '#ff895e',
    third: '#999aff',
    fourth: '#ff78ad',
    glow: 90,
    cornerRadius: 0,
    fillCorners: true,
    thickness: 7,
    art: true,
    lyrics: true,
    light: true,
    mode: 'Wallpaper',
    motion: 'Music',
    colorCount: 2,
    balance: 60,
    background: 'Transparent',
    dim: 0,
    effect: 'Liquid',
    backdrop: '#10202a',
    position: 60,
    source: '',
    display: '',
    pointer: true,
    coverX: 20,
    coverY: 50,
    lyricX: 72,
    lyricY: 50,
    coverSize: 100,
    albumBackdrop: true,
    lowPower: false,
    particlePointer: true,
    titles: true,
    awake: false,
    login: false,
    netease: false,
  },
  monitors: [{ id: '', label: 'Primary display' }],
  sources: [],
  lyrics: null,
  track: null,
  controls: [],
  volume: 72,
  status: 'Waiting for a player',
  art: '',
  colors: null,
  anchor: null,
}
const profile = path.resolve('release/check-data')
fs.mkdirSync(profile, { recursive: true })
app.setPath('userData', profile)
app
  .whenReady()
  .then(async () => {
    const opts = {
      width: 1190,
      height: 790,
      show: false,
      frame: false,
      transparent: true,
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        backgroundThrottling: false,
        preload: path.resolve('out/preload/index.js'),
      },
    }
    const w = new BrowserWindow(opts),
      desk = new BrowserWindow({ ...opts, width: 1280, height: 720 })
    const send = () => {
      for (const win of [w, desk]) win.webContents.send('state', state)
    }
    let zones = []
    const actions = []
    ipcMain.on('album-zones', (event, v) => {
      if (event.sender === desk.webContents) zones = v
    })
    let errorCount = 0
    ipcMain.on('control', (_, key, v) => {
      if (['pause', 'play', 'toggle', 'previous', 'next', 'seek'].includes(key)) actions.push([key, v])
      if (key === 'settings') {
        const { profile, ...values } = v
        Object.assign(state.prefs, values)
      }
      if (key === 'importImage') {
        const mask = Buffer.alloc(240 * 192)
        for (let y = 0; y < 192; y++)
          for (let x = 0; x < 240; x++) {
            const u = (x - 120) / 73,
              v = (103 - y) / 73
            const s = (u * u + v * v - 1) ** 3 - u * u * v ** 3
            if (s < 0) mask[y * 240 + x] = s > -0.05 ? 225 : 65
          }
        state.particleMask = mask.toString('base64')
        state.imageRevision = (state.imageRevision ?? 0) + 1
      }
      if (key === 'clearImage') delete state.particleMask
      send()
    })
    for (const win of [w, desk])
      win.webContents.on('console-message', (msg) => {
        if (msg.level === 'error') {
          console.log('Renderer', msg.message)
          errorCount++
        }
      })
    const js = (code) => w.webContents.executeJavaScript(code)
    const click = async (sel) => {
      await js('document.querySelector(' + JSON.stringify(sel) + ').click()')
      await wait(210)
    }
    const shot = async (name, win = w) => {
      await wait(230)
      if (win === w)
        await js(
          'document.getAnimations().filter(a=>a.effect.getComputedTiming().iterations!==Infinity).forEach(a=>a.finish())',
        )
      await win.webContents.capturePage()
      await wait(220)
      fs.writeFileSync(path.join(output, name + '.png'), (await win.webContents.capturePage()).toPNG())
    }
    const inspect = async () =>
      console.log(
        await js(
          "JSON.stringify({width:innerWidth,body:document.body.scrollWidth,header:document.querySelector('header').scrollWidth,title:document.getElementById('name').textContent,selected:document.querySelector('.styles .chosen').dataset.choice,toggles:[...document.querySelectorAll('[data-section=screen] input')].map(el=>getComputedStyle(el,'::before').transform)})",
        ),
      )
    await w.loadFile(path.resolve('out/renderer/stage.html'), { hash: 'panel' })
    await desk.loadFile(path.resolve('out/renderer/stage.html'), { hash: 'wallpaper' })
    await wait(550)
    send()
    await wait(450)
    await inspect()
    await shot('launcher')
    // Synthetic media, artwork and messages for offline UI checks.
    const initiallyMounted = await js("document.querySelectorAll('.mini>.original').length")
    console.log('Initial gallery mounts', initiallyMounted)
    assert(initiallyMounted > 0 && initiallyMounted < 26)
    const saved = structuredClone(state)
    await click('[data-choice="Album Stage"]')
    const sampleTime = () => js("document.querySelector('#preview .album-time input').valueAsNumber")
    if (await js("document.querySelector('#demo').dataset.playing==='true'"))
      await click('#preview .album-controls button:nth-child(2)')
    // Seek away from a line boundary before checking navigation. Native range
    // inputs round to a 100 ms step and may already show the next timestamp.
    await js(`(()=>{ const bar=document.querySelector('#preview .album-time input')
      bar.value='4000';bar.dispatchEvent(new Event('change')) })()`)
    assert.equal(await sampleTime(), 4000)
    await click('#preview .album-controls button:last-child')
    assert.equal(await sampleTime(), 6400)
    await click('#preview .album-controls button:first-child')
    assert.equal(await sampleTime(), 3200)
    console.log('Local sample seek and navigation passed')
    assert.equal(actions.length, 0)
    await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))")
    const view = (code) => desk.webContents.executeJavaScript(code)
    state.prefs.style = 'Album Stage'
    state.prefs.light = false
    state.player = 'Example player'
    state.controls = ['pause', 'seek', 'next']
    state.art = await js(`(()=>{
      const c=document.createElement('canvas');c.width=c.height=512
      const g=c.getContext('2d'), grad=g.createLinearGradient(120,0,260,480)
      grad.addColorStop(0,'#273458');grad.addColorStop(.55,'#e47b60');grad.addColorStop(1,'#fcc379')
      g.fillStyle=grad;g.fillRect(0,0,512,512)
      g.fillStyle='#ffe6aa';g.beginPath();g.arc(328,223,98,0,Math.PI*2);g.fill()
      for(let i=0;i<5;i++){
        g.beginPath();g.moveTo(0,512)
        for(let x=0;x<513;x++)g.lineTo(x,255+i*48+Math.sin(x/83+i*2)*39+Math.sin(x/27)*8)
        g.lineTo(512,512);g.fillStyle=['#a55356','#753e52','#493450','#2b2844','#17182a'][i];g.fill()
      }
      g.font='italic 46px Georgia';g.fillStyle='white';g.fillText('Afterglow',32,80)
      return c.toDataURL()
    })()`)
    state.track = {
      key: 'local',
      title: 'Afterglow',
      artist: 'OSOKA Studio',
      durationMs: 192000,
      eligible: true,
      app: 'Example',
    }
    state.status = 'Local file · Word timing'
    state.anchor = { trackKey: 'local', positionMs: 21700, atEpochMs: Date.now(), playing: true, rate: 0.001 }
    state.lyrics = {
      wordTiming: 'native',
      lines: [
        'Color in motion',
        'Next stop Tokyo',
        'A little spark',
        'Follow the light',
        'Across the sky',
      ].map((text, i) => ({
        start: 16000 + 4000 * i,
        end: 20000 + 4000 * i,
        text,
        words: text
          .split(' ')
          .map((text, j) => ({ text, start: 16000 + 4000 * i + 1000 * j, end: 17000 + 4000 * i + 1000 * j })),
      })),
    }
    send()
    await wait(520)
    await shot('album', desk)
    await shot('album-panel')
    assert.equal(await view("document.querySelector('.record-side strong').textContent"), 'Afterglow')
    assert(await view("document.querySelector('.sleeve img').naturalWidth>0"))
    assert(await view("document.querySelector('.album-lines .singing').textContent==='stop'"))
    assert(await view("document.querySelector('.album-controls button').disabled"))
    assert(
      await js(
        "document.querySelector('#preview .album-controls button').disabled&&!document.querySelector('#preview .album-controls button:last-child').disabled",
      ),
    )
    assert(
      await view(
        "document.querySelector('.sunset').hidden&&!document.querySelector('.sleeve').textContent.trim()",
      ),
    )
    assert.equal(zones.length, 16)
    assert.deepEqual(zones.slice(0, 4), [0, 0, 0, 0])
    assert(zones[6] > zones[4] && zones[10] > zones[8] && zones[14] > zones[12])
    const realClick = async (sel) => {
      const [x, y] = await js(
        `(()=>{const node=document.querySelector(${JSON.stringify(sel)}),r=node.getBoundingClientRect();return [Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)]})()`,
      )
      assert(
        await js(`document.elementFromPoint(${x},${y})?.closest(${JSON.stringify(sel)})!=null`),
        sel + ' is covered',
      )
      for (const type of ['mouseMove', 'mouseDown', 'mouseUp'])
        w.webContents.sendInputEvent({ type, x, y, button: 'left', clickCount: 1 })
      await wait(160)
    }
    const area = '#preview .album-controls button'
    await realClick(area + ':last-child')
    await realClick(area + ':nth-child(2)')
    await realClick('#preview .album-time input')
    assert.deepEqual(
      actions.slice(-3).map((a) => a[0]),
      ['next', 'pause', 'seek'],
    )
    assert(Math.abs(actions.at(-1)[1] - 96000) < 4500)
    state.controls = ['play', 'previous']
    state.anchor.playing = false
    send()
    await wait(245)
    await realClick(area + ':first-child')
    await realClick(area + ':nth-child(2)')
    assert.deepEqual(
      actions.slice(-2).map((a) => a[0]),
      ['previous', 'play'],
    )
    await wait(1200)
    await shot('album-paused', desk)
    assert.equal(zones.length, 16)
    assert(zones[6] > zones[4] && zones[2] > zones[0])
    assert.deepEqual(zones.slice(8), Array(8).fill(0))
    assert(
      await view(
        "document.querySelector('.sleeve img').naturalWidth>0 && document.querySelector('.album-controls button:nth-child(2)').title==='Play' && document.querySelector('.record-side').getBoundingClientRect().width>0",
      ),
    )
    const heldTime = await view("document.querySelector('.album-time input').value")
    await wait(310)
    assert.equal(await view("document.querySelector('.album-time input').value"), heldTime)
    assert(Math.abs(Number(heldTime) - 21700) < 100)
    state.controls = ['pause', 'previous', 'next', 'seek']
    state.anchor.playing = true
    send()
    await wait(220)
    assert(await view("document.querySelector('.album-controls button:nth-child(2)').title==='Pause'"))
    const centers = () =>
      view(
        "['.record-side','.album-lines'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return [(r.left+r.width/2)/innerWidth,(r.top+r.height/2)/innerHeight,r.width]})",
      )
    const initial = await centers()
    const move = async (key, val) => {
      await js(
        `(()=>{const input=document.querySelector('[data-pref="${key}"]');input.value=${val};input.dispatchEvent(new Event('input'))})()`,
      )
      await wait(115)
    }
    await click('[data-page="text"]')
    await move('coverX', 31)
    await move('coverY', 37)
    await move('coverSize', 80)
    const movedCover = await centers()
    assert(
      movedCover[0][0] > initial[0][0] + 0.09 &&
        movedCover[0][1] < initial[0][1] - 0.08 &&
        movedCover[0][2] < initial[0][2],
    )
    assert.deepEqual(initial[1], movedCover[1])
    await move('lyricY', 66)
    await move('lyricX', 65)
    const movedWords = await centers()
    assert.deepEqual(movedCover[0], movedWords[0])
    assert(movedWords[1][1] > initial[1][1] + 0.1 && movedWords[1][0] < initial[1][0] - 0.05)
    await shot('layout')
    await shot('positioned', desk)
    await click('#resetAlbum')
    assert.deepEqual(await centers(), initial)
    await click('[data-page="styles"]')
    console.log('Unobstructed sleeve, transport, seek, button bounds and independent layout passed')

    await click('[data-page="player"]')
    await shot('sync')
    assert.equal(await js("document.getElementById('syncState').textContent"), 'Synced')
    await click('[data-page="styles"]')
    state.prefs.albumBackdrop = false
    state.lyrics = null
    state.status = 'Looking for timed lyrics…'
    send()
    await wait(230)
    assert.equal(await js("document.getElementById('syncState').textContent"), 'Connected')
    assert.equal(await view("document.querySelector('.song-cover').style.backgroundImage"), '')
    assert.equal(await js("document.querySelector('#preview .album-time time').textContent"), '0:21')
    assert(
      await view(
        "document.querySelector('.record-side strong').textContent==='Afterglow'&&!document.querySelector('.album-lines .current')",
      ),
    )
    state.lyrics = {
      wordTiming: 'native',
      lines: ['Color in motion', 'Next stop Tokyo', 'A little spark', 'Follow the light'].map((text, i) => ({
        start: 16000 + 4000 * i,
        end: 20000 + 4000 * i,
        text,
        words: text
          .split(' ')
          .map((text, j) => ({ text, start: 16000 + 4000 * i + 900 * j, end: 16900 + 4000 * i + 900 * j })),
      })),
    }
    state.prefs.style = 'Messages'
    state.anchor.positionMs = 22400
    send()
    await shot('route', desk)
    await shot('map-panel')
    const route = () => view("Number(document.querySelector('.msg-map .traveler').getAttribute('cx'))")
    const from = await route()
    assert(from > 29 && from < 284)
    state.anchor.positionMs = 23800
    state.prefs.style = 'Messages Visual'
    state.prefs.lowPower = true
    state.prefs.light = true
    send()
    await shot('route-visual', desk)
    assert((await route()) > from)
    const width = await view("document.querySelector('canvas.glow').width")
    assert(width <= 1024 && width > 0)
    console.log('Album, timing, map motion and low power passed', width)
    Object.assign(state, saved)
    delete state.player
    send()
    await wait(310)
    if (await js("document.querySelector('#demo').dataset.playing==='true'")) await click('#demo')
    await click('[data-choice="Magnetic Rose"]')
    await shot('rose')
    const probe = () =>
      js(`(()=>{const gl=document.querySelector('#preview canvas.magnetic').getContext('webgl')
      if(!gl)return null
      const p=gl.getParameter(gl.CURRENT_PROGRAM)
      return {age: Math.min(...Array.from({length:16},(_,i)=>gl.getUniform(p,gl.getUniformLocation(p,'age['+i+']')))),err:gl.getError()}
    })()`)
    const swipe = () =>
      js(`(()=>{const hero=document.querySelector('#hero')
      for(const x of [470,525,607,660])hero.dispatchEvent(new PointerEvent('pointermove',{clientX:x,clientY:220}))
    })()`)
    assert.equal((await probe()).err, 0)
    await swipe()
    await wait(100)
    await w.webContents.capturePage()
    await wait(70)
    const moved = await probe()
    console.log('Rose pointer age', moved)
    assert(moved.age < 0.8)
    fs.writeFileSync(path.join(output, 'sweep.png'), (await w.webContents.capturePage()).toPNG())
    await wait(880)
    await w.webContents.capturePage()
    await wait(110)
    assert((await probe()).age >= 0.8)
    for (const [screen, particles] of [
      [false, true],
      [false, false],
      [true, false],
      [true, true],
    ]) {
      if (state.prefs.pointer !== screen) await click('[data-pref="pointer"]')
      if (state.prefs.particlePointer !== particles) await click('[data-pref="particlePointer"]')
      await swipe()
      await w.webContents.capturePage()
      await wait(135)
      const pos = await js(
        "getComputedStyle(document.querySelector('#preview')).getPropertyValue('--drift-x')",
      )
      assert.equal(parseFloat(pos) !== 0, screen)
      assert.equal((await probe()).age < 0.54, particles)
      console.log('Pointer combination passed', screen, particles)
    }
    await click('[data-page="settings"]')
    await click('[data-pref="pointer"]')
    await click('#importImage')
    assert.equal(await js("document.getElementById('name').textContent"), 'Particle Image')
    assert.equal(await js("document.getElementById('pickImage').textContent"), 'Replace image')
    assert.equal(state.prefs.style, 'Wave')
    const imageVertices = () =>
      js(
        "(()=>{const gl=document.querySelector('#preview .magnetic').getContext('webgl');return gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE)})()",
      )
    const loaded = await imageVertices()
    await shot('custom')
    await click('#pickImage')
    assert.equal(state.imageRevision, 2)
    assert.equal(await imageVertices(), loaded)
    await swipe()
    await w.webContents.capturePage()
    await wait(135)
    assert((await probe()).age < 0.54)
    await click('[data-page="settings"]')
    await shot('motion')
    await click('#clearImage')
    assert.notEqual(await imageVertices(), loaded)
    await click('[data-pref="pointer"]')
    await click('[data-page="styles"]')
    await shot('wings')
    await click('[data-choice="Record"]')
    await shot('disc')
    for (const id of ['Codestyle Visual', 'Branches', 'Constellation', 'Web']) {
      await click('[data-choice="' + id + '"]')
      await shot(id.toLowerCase().replace(' ', '-'))
    }
    await click('#demo')
    await click('[data-choice="Messages"]')
    assert.equal(state.prefs.style, 'Wave')
    await shot('preview')
    await click('#apply')
    assert.equal(state.prefs.style, 'Messages')
    await click('#demo')
    await wait(420)
    await shot('messages')
    await click('#demo')
    await shot('selected')
    await js(
      "document.querySelector('#hero').dispatchEvent(new PointerEvent('pointermove',{clientX:940,clientY:180}))",
    )
    assert(
      await js(
        "parseFloat(getComputedStyle(document.querySelector('#preview')).getPropertyValue('--drift-x'))>0",
      ),
    )
    await click('[data-page="player"]')
    await click('#later')
    assert.equal(state.prefs.offset, 1)
    await click('#earlier')
    assert.equal(state.prefs.offset, 0)
    await shot('player')
    await click('[data-page="player"]')
    await js("document.querySelector('#hero').dispatchEvent(new PointerEvent('pointerleave'))")
    assert.equal(await js("document.querySelectorAll('#dots button').length"), 26)
    assert.equal(await js("document.querySelector('#dots [aria-current=true]').title"), 'Messages')
    if (!(await js("document.getElementById('favorite').classList.contains('liked')")))
      await click('#favorite')
    await click('#favorites')
    assert.equal(await js("document.querySelectorAll('[data-choice]:not([hidden])').length"), 1)
    await click('#favorite')
    await click('#all')
    await click('#expand')
    assert(await js("document.querySelector('#hero').classList.contains('large')"))
    await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))")
    await click('#nextStyle')
    await click('#backStyle')
    await inspect()
    await click('[data-page="light"]')
    await shot('ambient')
    await js(
      "const radius=document.querySelector('[data-pref=cornerRadius]');radius.value='55';radius.dispatchEvent(new Event('input'))",
    )
    await w.webContents.capturePage()
    await wait(135)
    assert.equal(state.prefs.cornerRadius, 55)
    await click('[data-pref="fillCorners"]')
    assert.equal(state.prefs.fillCorners, false)
    state.track = {
      key: 'sample',
      title: 'Sample',
      artist: 'OSOKA',
      durationMs: 120000,
      eligible: true,
      app: 'Test',
    }
    state.anchor = { trackKey: 'sample', positionMs: 0, atEpochMs: Date.now(), playing: true, rate: 1 }
    send()
    await shot('rounded', desk)
    assert.equal((await desk.webContents.capturePage()).toBitmap()[3], 0)
    await click('[data-pref="fillCorners"]')
    for (const effect of ['Liquid', 'Aurora', 'Comet', 'Waves', 'Spectrum', 'Ribbons', 'Minimal']) {
      state.prefs.effect = effect
      state.prefs.glow = 0
      for (const r of [0, 55, 160]) {
        state.prefs.cornerRadius = r
        send()
        await w.webContents.capturePage()
        await wait(135)
        await desk.webContents.capturePage()
        await wait(80)
        const im = await desk.webContents.capturePage(),
          pix = im.toBitmap(),
          { width, height } = im.getSize()
        const alpha = (x, y) => pix[(y * width + x) * 4 + 3]
        const edges = [alpha(0, 0), alpha(width - 1, 0), alpha(0, height - 1), alpha(width - 1, height - 1)]
        console.log(effect, r, edges)
        assert(edges.every((x) => x > 0))
        assert.equal(alpha(width / 2, height / 2), 0)
      }
    }
    state.prefs.effect = 'Liquid'
    state.prefs.glow = 90
    state.prefs.cornerRadius = 0
    send()
    await shot('filled', desk)
    await click('[data-pref="lyrics"]')
    assert.deepEqual([state.prefs.lyrics, state.prefs.light], [false, true])
    await click('[data-pref="light"]')
    assert.deepEqual([state.prefs.lyrics, state.prefs.light], [false, false])
    await click('[data-pref="lyrics"]')
    assert.deepEqual([state.prefs.lyrics, state.prefs.light], [true, false])
    await click('[data-pref="light"]')
    assert.deepEqual([state.prefs.lyrics, state.prefs.light], [true, true])
    await click('[data-page="text"]')
    await shot('lyrics')
    await click('[data-page="settings"]')
    await shot('settings')
    await click('[data-pref="pointer"]')
    await js(
      "document.querySelector('#hero').dispatchEvent(new PointerEvent('pointermove',{clientX:940,clientY:180}))",
    )
    assert.equal(
      await js("getComputedStyle(document.querySelector('#preview')).getPropertyValue('--drift-x')"),
      '0px',
    )
    await click('[data-pref="pointer"]')
    await click('[data-page="screen"]')
    await shot('screen')
    await click('[data-page="font"]')
    await shot('font')
    await click('[data-page="styles"]')
    await js("document.querySelector('#browse').scrollTop=586")
    await shot('library')
    for (const offset of [1000, 1500, 2000, 2500, 3000]) {
      await js("document.querySelector('#browse').scrollTop=" + offset)
      await w.webContents.capturePage()
      await wait(130)
    }
    assert.equal(await js("document.querySelectorAll('.mini>.original').length"), 26)
    assert.equal(
      await js("Array.from(document.querySelectorAll('.styles .artwork')).filter(c=>c.width>300).length"),
      26,
    )
    w.setSize(890, 660)
    await wait(250)
    await inspect()
    await click('[data-choice="Magnetic Rose"]')
    await shot('small')
    await click('[data-page="light"]')
    await shot('small-light')
    await click('[data-page="styles"]')
    state.lyrics = {
      wordTiming: 'native',
      lines: Array.from({ length: 6 }, (_, i) => ({
        text: 'Heart light sky',
        start: i * 3000,
        end: (i + 1) * 3000,
        words: ['Heart', 'light', 'sky'].map((text, j) => ({
          text,
          start: i * 3000 + j * 1000,
          end: i * 3000 + (j + 1) * 1000,
        })),
      })),
    }
    state.anchor = { trackKey: 'sample', positionMs: 12750, atEpochMs: Date.now(), playing: true, rate: 1 }
    await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))")
    for (const style of await js(
      "Array.from(document.querySelectorAll('[data-choice]'),b=>b.dataset.choice)",
    )) {
      state.prefs.style = style
      state.anchor.atEpochMs = Date.now()
      send()
      await wait(150)
      await desk.webContents.capturePage()
      await wait(180)
      const im = await desk.webContents.capturePage(),
        pixels = im.toBitmap()
      let count = 0
      for (let y = 120; y < 600; y += 2)
        for (let x = 150; x < 1130; x += 2) if (pixels[(y * 1280 + x) * 4 + 3] > 50) count++
      console.log('Wallpaper', style, count)
      if (count <= 18) {
        console.log(
          await desk.webContents.executeJavaScript(
            "({hidden:document.querySelector('main').hidden, lines:document.querySelectorAll('.msg-bubble').length, style:document.querySelector('.original').dataset.style})",
          ),
        )
        await shot('failure', desk)
      }
      assert(count > 18)
    }
    const checkClear = async (name, visible) => {
      send()
      await shot(name, desk)
      const pix = (await desk.webContents.capturePage()).toBitmap()
      let n = 0
      for (let i = 3; i < pix.length; i += 4) if (pix[i]) n++
      console.log(name, 'nontransparent pixels', n)
      assert.equal(n > 0, visible)
    }
    state.prefs.style = 'Messages'
    state.prefs.background = 'Solid'
    state.prefs.dim = 35
    await checkClear('active', true)
    state.anchor.playing = false
    await checkClear('paused', false)
    await click('#demo')
    assert(await js("document.querySelector('#demo').dataset.playing==='true'"))
    await checkClear('desktop-while-testing', false)
    await click('#demo')
    state.prefs.background = 'Transparent'
    state.prefs.dim = 0
    state.anchor.playing = true
    await checkClear('resumed', true)
    state.prefs.style = 'Magnetic Rose'
    state.anchor.positionMs = 2460
    state.anchor.atEpochMs = Date.now()
    await checkClear('rose-desk', true)
    const timed = state.lyrics
    state.changedAt = Date.now()
    state.track = { ...state.track, key: 'next', title: 'Glass Garden', artist: 'OSOKA Studio' }
    state.anchor = { ...state.anchor, trackKey: 'next', positionMs: 0, atEpochMs: Date.now() }
    state.lyrics = null
    await checkClear('next-title', true)
    const onDesk = (code) => desk.webContents.executeJavaScript(code)
    assert(
      await onDesk(
        "!document.querySelector('.song-intro').hidden && document.querySelector('.song-intro b').textContent==='Glass Garden' && document.querySelector('.original').hidden",
      ),
    )
    state.lyrics = timed
    await checkClear('next-words', true)
    assert(
      await onDesk(
        "document.querySelector('.song-intro').classList.contains('compact') && !document.querySelector('.original').hidden",
      ),
    )
    assert(
      await onDesk("document.querySelector('.song-intro').getBoundingClientRect().bottom < innerHeight*.21"),
    )
    state.prefs.titles = false
    send()
    await wait(100)
    assert(await onDesk("document.querySelector('.song-intro').hidden"))
    // Generate two solid covers in memory, with no artwork or song data on disk.
    const art = (color) =>
      js(`(()=>{const c=document.createElement("canvas")
      c.width=c.height=4
      const ctx=c.getContext("2d")
      ctx.fillStyle="${color}"
      ctx.fillRect(0,0,4,4)
      return c.toDataURL()})()`)
    state.prefs.background = 'Cover'
    state.art = await art('#663311')
    send()
    await w.webContents.capturePage()
    await wait(135)
    const currentCover = () =>
      onDesk("Array.from(document.querySelectorAll('.song-cover')).at(-1).style.backgroundImage")
    const before = await currentCover()
    assert(before.includes('data:image'))
    state.track.key = state.anchor.trackKey = 'third'
    state.changedAt = Date.now()
    state.art = ''
    send()
    await w.webContents.capturePage()
    await wait(135)
    assert.equal(await currentCover(), before)
    state.art = await art('#224466')
    send()
    await w.webContents.capturePage()
    await wait(135)
    assert.notEqual(await currentCover(), before)
    console.log('Cover continuity verified')
    state.prefs.background = 'Transparent'
    state.art = ''
    send()
    await wait(100)
    assert(
      await onDesk(
        "document.querySelectorAll('.song-cover').length===1 && !document.querySelector('.song-cover').style.backgroundImage",
      ),
    )
    state.track.durationMs = state.anchor.positionMs + 350
    state.anchor.atEpochMs = Date.now()
    send()
    await wait(1000)
    await desk.webContents.capturePage()
    await wait(180)
    assert(await desk.webContents.executeJavaScript("document.querySelector('main').hidden"))
    await checkClear('ended', false)
    state.track.durationMs = 90000
    await checkClear('replay', true)
    state.track = null
    await checkClear('lost', false)
    state.anchor = null
    await checkClear('idle', false)
    assert.equal(errorCount, 0)
    console.log('Launcher and wallpaper checks passed')
    app.quit()
  })
  .catch((e) => {
    console.log(e)
    app.exit(1)
  })
