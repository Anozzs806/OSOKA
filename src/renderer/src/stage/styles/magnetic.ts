import { gridWidth, gridHeight, maskSize } from '@shared/particles'
import type { Palette } from '@shared/types'
import { activeWordIndex, type LyricsModel } from '../model'
import type { StageStyle } from './types'

// Particle coordinates live in an 800 x 640 drawing, independent of DPI.
const W = 800,
  H = 640
type Dot = [number, number, number]
function field() {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  return canvas.getContext('2d', { willReadFrequently: true })!
}
function dots(c: CanvasRenderingContext2D, step: number): Dot[] {
  const mask = c.getImageData(0, 0, W, H).data
  const result: Dot[] = []
  for (let y = 0; y < H; y += step)
    for (let x = 0; x < W; x += step) {
      const a = mask[(y * W + x) * 4 + 3]!
      if (a > 15) result.push([x, y, a / 255])
    }
  return result
}
function garden(record: boolean, custom?: string) {
  if (custom) {
    const bytes = atob(custom)
    if (bytes.length === maskSize) {
      const result: Dot[] = []
      for (let i = 0; i < bytes.length; i++) {
        const alpha = bytes.charCodeAt(i)
        if (alpha > 15)
          result.push([
            (W - gridWidth * 3) / 2 + (i % gridWidth) * 3,
            (H - gridHeight * 3) / 2 + Math.floor(i / gridWidth) * 3,
            alpha / 255,
          ])
      }
      if (result.length) return result
    }
  }
  const ctx = field()
  ctx.lineWidth = 2.6
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#fff'
  if (custom !== undefined) {
    // Mirrored wings provide a built-in example before the first import.
    for (const side of [-1, 1]) {
      ctx.setTransform(side, 0, 0, 1, 400, 320)
      ctx.fillStyle = 'rgba(255,255,255,.25)'
      const wing = new Path2D(
        'M4 10 C60 -145 227 -226 300 -232 C300 -91 276 -5 115 15 C256 15 236 129 142 201 Q70 241 4 10Z',
      )
      ctx.fill(wing)
      ctx.stroke(wing)
      ctx.stroke(
        new Path2D(
          'M3 13 Q125 -74 300 -232 M8 12 Q136 -25 270 -105 M7 18 Q94 25 142 201 M10 18 Q98 28 203 118 M2 2 Q1 -65 42 -92',
        ),
      )
      ctx.fillStyle = 'rgba(255,255,255,.45)'
      ctx.fill(new Path2D('M8 10 Q130 -160 264 -201 Q124 -61 8 10 M13 27 Q105 89 128 184 Q73 177 13 27'))
    }
    ctx.resetTransform()
  } else if (record) {
    for (let i = 0; i < 52; i++) {
      ctx.beginPath()
      ctx.globalAlpha = 0.25 + 0.52 * (0.5 + 0.5 * Math.sin(i * 2.15))
      ctx.arc(400, 320, 69 + i * 4.5, 0, 2 * Math.PI)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    ctx.stroke(new Path2D('M400 262a58 58 0 1 1-.1 0 M400 311a9 9 0 1 1-.1 0'))
    for (let k = 0; k < 2; k++) {
      ctx.beginPath()
      ctx.lineWidth = 7
      ctx.arc(400, 320, 286, Math.PI * k + 0.1, Math.PI * k + 0.84)
      ctx.stroke()
    }
  } else {
    // Petals are layered from the back of the bloom towards its spiral.
    const shape = (path: string, shade: number, lit = 0.85) => {
      const p = new Path2D(path)
      ctx.fillStyle = 'rgba(255,255,255,' + shade + ')'
      ctx.strokeStyle = 'rgba(255,255,255,' + lit + ')'
      ctx.fill(p)
      ctx.stroke(p)
    }
    shape('M407 277Q344 401 381 608Q367 440 421 289Z', 0.36)
    shape('M373 512Q345 451 283 431Q247 414 232 348C226 445 246 504 373 512Z', 0.24)
    shape('M380 550C473 373 509 481 596 392C527 524 480 537 392 538Z', 0.24)
    ctx.lineWidth = 1.8
    ctx.stroke(
      new Path2D(
        'M373 512Q296 478 251 402 M383 546Q430 488 540 445 M438 499L450 467 M462 484L521 484 M305 469L269 461 M314 476L307 450',
      ),
    )
    ctx.lineWidth = 3.6
    shape(
      'M391 331C296 322 210 263 223 163Q249 136 275 94Q352 90 374 55Q425 6 476 70Q528 103 564 98C616 208 525 329 391 331Z',
      0.14,
    )
    shape(
      'M243 138Q317 123 341 82C400 11 519 74 526 139C550 194 459 232 427 240C346 201 267 202 243 138Z',
      0.12,
    )
    shape('M293 110C296 210 540 245 504 116Q540 190 486 216C363 271 275 170 293 110Z', 0.23)
    shape(
      'M328 116C345 38 460 55 487 118C527 211 361 187 348 119C386 196 513 176 470 113C436 64 363 73 328 116Z',
      0.24,
    )
    shape('M364 119C406 63 476 115 453 138C439 156 380 118 414 112Q422 109 433 120Q412 88 364 119Z', 0.2)
    shape('M219 137C287 208 361 188 446 271L401 339C306 321 230 265 219 137Z', 0.2)
    shape('M584 144Q550 220 451 224C387 244 369 288 395 336C482 330 547 255 584 144Z', 0.22)
    shape('M198 234C247 307 327 270 393 332L381 370C289 357 217 316 198 234Z', 0.16)
    shape('M385 373Q428 332 500 315Q554 290 576 238C540 348 472 362 385 373Z', 0.19)
    shape('M380 374Q339 369 315 345Q285 337 263 336Q323 383 380 384Q436 372 500 387Q446 353 380 374Z', 0.13)
  }
  return dots(ctx, 3)
}

const segments = 16
const vertex = `
precision highp float;
attribute vec4 home;
attribute vec4 target;
uniform vec2 scale;
uniform vec3 ink;
uniform vec3 shine;
uniform float song, clockTime, pointSize, spin, still;
uniform vec4 swipe[${segments}];
uniform float age[${segments}], duration[${segments}];
uniform float finish;
varying vec4 color;
void main(){
  float glyph=step(0.,target.z);
  float dt=song-target.z;
  float p=glyph*mix(smoothstep(-.035,.26,dt-home.w*.095),step(0.,dt),still);
  float fade=mix(smoothstep(0.,.19,finish-song),1.,still);
  vec2 center=vec2(400.,320.);
  vec2 o=home.xy-center;
  float a=spin*clockTime*.16*(1.-still);
  o=mat2(cos(a),sin(a),-sin(a),cos(a))*o;
  o*=1.+.004*sin(clockTime*1.3)*(1.-still);
  vec2 pt=mix(mix(o+center,home.xy,glyph),target.xy,p);
  float flight=p*(1.-p)*4.;
  pt.y-=flight*(7.+4.*home.w);
  vec2 impulse=vec2(0.);
  float light=0.,weight=0.;
  for(int i=0;i<${segments};i++){
    float t=age[i];
    if(t<0. || t>=.54 || still>.5)continue;
    vec2 start=swipe[i].xy, v=swipe[i].zw-start;
    float progress=clamp(dot(pt-start,v)/max(1.,dot(v,v)),0.,1.);
    t+=duration[i]*(1.-progress);
    vec2 off=pt-start-v*progress;
    float d=length(off);
    float force=(1.-smoothstep(0.,39.,d))*smoothstep(0.,.055,t)*(1.-smoothstep(.055,.54,t))*smoothstep(0.,11.,length(v));
    // Nearby segments share the same displacement budget, regardless of input rate.
    float influence=force*force;
    impulse+=influence*(off/max(2.3,d)+.21*v/max(12.,length(v)));
    weight+=influence;
    light=max(light,force);
  }
  vec2 bend=vec2(sin(pt.y*.069),cos(pt.x*.067));
  pt+=light*(10.*impulse/max(.006,weight)+bend*1.65);
  float shimmer=.94+.06*sin(home.x*.022+home.y*.009+clockTime*1.6*(1.-still));
  float alpha=mix(home.z*shimmer,target.w*smoothstep(0.,.62,p)*fade,glyph);
  vec3 gold=mix(ink,shine,.22+.23*shimmer+.35*p);
  color=vec4(mix(gold,vec3(1.),min(1.,light+flight*.36)),alpha);
  gl_Position=vec4((pt-center)*scale,0.,1.);
  gl_PointSize=max(1.,pointSize*mix(3.05,2.85,p));
}`
const fragment = `
precision mediump float;
varying vec4 color;
void main(){
  float edge=1.-smoothstep(.34,.53,length(gl_PointCoord-vec2(.5)));
  gl_FragColor=vec4(color.rgb,color.a*edge);
}`
function graphics(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: true,
  })
  if (!gl) return
  const program = gl.createProgram()!
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(kind)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
  gl.useProgram(program)
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  for (const [i, key] of ['home', 'target'].entries()) {
    const id = gl.getAttribLocation(program, key)
    gl.enableVertexAttribArray(id)
    gl.vertexAttribPointer(id, 4, gl.FLOAT, false, 32, i * 16)
  }
  gl.enable(gl.BLEND)
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  const u = {
    scale: uniform('scale'),
    ink: uniform('ink'),
    shine: uniform('shine'),
    size: uniform('pointSize'),
    song: uniform('song'),
    clock: uniform('clockTime'),
    spin: uniform('spin'),
    still: uniform('still'),
    swipe: uniform('swipe[0]'),
    age: uniform('age[0]'),
    duration: uniform('duration[0]'),
    finish: uniform('finish'),
  }
  return {
    gl,
    u,
    dispose() {
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
    },
  }
}
const rgb = (hex: string) => [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16) / 255)
export function magnetic(record: boolean, custom?: string): StageStyle {
  const canvas = document.createElement('canvas')
  canvas.className = 'magnetic'
  const sources = garden(record, custom)
  const mask = field()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let gfx = graphics(canvas)
  const alt = document.createElement('canvas')
  const preview = gfx ? canvas : alt
  preview.className = 'magnetic'
  let model: LyricsModel | null = null,
    palette: Palette
  let key = '',
    count = 0
  // Keep the shape in the same GPU buffer. Only update the glyph region.
  const shapeCount = sources.length
  let points = new Float32Array((shapeCount + 16384) * 8)
  for (const [i, [x, y, a]] of sources.entries()) points.set([x, y, a * 0.9, 0, x, y, -1, 0], i * 8)
  let allocated = 0
  const paths = new Float32Array(segments * 4),
    stamps = new Float64Array(segments).fill(-Infinity),
    duration = new Float32Array(segments),
    age = new Float32Array(segments)
  let lastX = 0,
    lastY = 0,
    lastTime = -Infinity,
    next = -1,
    began = -Infinity,
    finish = 0
  let signature = ''
  const reset = () => {
    lastTime = -Infinity
    began = -Infinity
    next = -1
    stamps.fill(-Infinity)
  }
  const rebuild = (start: number, font: string) => {
    count = shapeCount
    if (model && start >= 0) {
      const first = model.words[start]!
      const words = model.words.slice(start, start + 6).filter((w) => w.line === first.line)
      finish = Math.min(words.at(-1)!.end + 1600, model.words[start + words.length]?.start ?? Infinity) / 1000
      const rows = Array.from({ length: Math.ceil(words.length / 2) }, (_, i) =>
        words.slice(i * 2, i * 2 + 2),
      )
      let size = 94
      const c = mask
      c.textBaseline = 'middle'
      c.clearRect(0, 0, W, H)
      const spans: { x: number; width: number; start: number }[] = []
      c.font = '830 ' + size + 'px ' + font
      const measure = (s: string) => c.measureText(s).width
      const widest = Math.max(1, ...rows.map((row) => measure(row.map((w) => w.text).join(' '))))
      size *= Math.min(1, 710 / widest)
      c.font = '830 ' + size + 'px ' + font
      const gap = measure(' ')
      for (const [i, row] of rows.entries()) {
        let x = (W - row.reduce((sum, w) => sum + measure(w.text), 0) - (row.length - 1) * gap) / 2
        const y = (record || custom !== undefined ? 326 : 230) + (i - (rows.length - 1) * 0.5) * size * 1.08
        for (const word of row) {
          const width = measure(word.text)
          spans.push({ x, width, start: word.start / 1000 })
          c.fillStyle = 'rgb(' + spans.length * 40 + ',0,0)'
          c.fillText(word.text, x, y)
          x += width + gap
        }
      }
      // One readback per phrase. Red encodes the word and alpha its coverage.
      const pixels = c.getImageData(0, 0, W, H).data
      for (let y = 0; y < H; y += 2)
        for (let x = 0; x < W; x += 2) {
          const i = 4 * (y * W + x),
            alpha = pixels[i + 3]!
          if (alpha < 16) continue
          const span = spans[Math.round(pixels[i]! / 40) - 1]
          if (!span) continue
          const phase = Math.max(0, Math.min(1, (x - span.x) / Math.max(1, span.width)))
          // A coherent ribbon of light gathers from the left, in reading order.
          if (count * 8 >= points.length) {
            const expanded = new Float32Array(points.length * 2)
            expanded.set(points)
            points = expanded
          }
          const j = count++ * 8
          points[j] = x - 46 - 18 * phase
          points[j + 1] = y + 12 + 7 * Math.sin(x * 0.018)
          points[j + 3] = phase
          points[j + 4] = x
          points[j + 5] = y
          points[j + 6] = span.start
          points[j + 7] = alpha / 255
        }
    }
    if (gfx) {
      const { gl } = gfx
      if (allocated !== points.length) {
        gl.bufferData(gl.ARRAY_BUFFER, points, gl.DYNAMIC_DRAW)
        allocated = points.length
      } else if (count > shapeCount) {
        gl.bufferSubData(gl.ARRAY_BUFFER, shapeCount * 32, points.subarray(shapeCount * 8, count * 8))
      }
    }
  }
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault())
  canvas.addEventListener('webglcontextrestored', () => {
    gfx = graphics(canvas)
    allocated = 0
    key = ''
  })
  return {
    mount(root) {
      root.append(preview)
    },
    setLyrics(data) {
      model = data
      const nextSignature = data ? JSON.stringify(data.words) : ''
      if (signature !== nextSignature) {
        signature = nextSignature
        key = ''
        reset()
      }
    },
    setPalette(p) {
      palette = p
    },
    setMode() {},
    destroy() {
      gfx?.dispose()
      preview.remove()
    },
    pointer(x, y, now, leave) {
      if (leave) {
        lastTime = began = -Infinity
        return
      }
      if (x === null || reduced.matches) {
        reset()
        return
      }
      const rect = preview.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const px = ((x - rect.left) / rect.width) * W,
        py = ((y - rect.top) / rect.height) * H
      if (now - lastTime < 180 && Math.hypot(px - lastX, py - lastY) > 1) {
        if (now - began >= 38) {
          next = (next + 1) % segments
          began = now
          paths[next * 4] = lastX
          paths[next * 4 + 1] = lastY
        }
        paths[next * 4 + 2] = px
        paths[next * 4 + 3] = py
        duration[next] = (now - began) / 1000
        stamps[next] = now
      }
      lastX = px
      lastY = py
      lastTime = now
    },
    frame({ songMs, wallMs, width, height }) {
      if (!width || !height) return false
      const wordIndex = model ? activeWordIndex(model, songMs) : -1
      const word = model?.words[wordIndex]
      const group = word && songMs - word.end < 1600 ? wordIndex - (word.indexInLine % 6) : -1
      const font = preview.parentElement?.style.fontFamily || 'sans-serif'
      const newKey = group + '|' + font
      if (newKey !== key) {
        rebuild(group, font)
        key = newKey
      }
      if (preview.dataset.current !== word?.text) preview.dataset.current = word?.text ?? ''
      const scale = Math.min(
        (height * (preview.closest('#preview,.mini') ? 0.94 : 0.72)) / H,
        (width * 0.95) / W,
      )
      const ratio = document.body.classList.contains('low-power')
        ? Math.min(1, 720 / (W * scale))
        : Math.min(2, devicePixelRatio)
      const w = Math.max(1, Math.round(W * scale * ratio)),
        h = Math.max(1, Math.round(H * scale * ratio))
      if (preview.width !== w || preview.height !== h) {
        preview.width = w
        preview.height = h
        preview.style.width = w / ratio + 'px'
        preview.style.height = h / ratio + 'px'
      }
      const accent = palette.highlight === '#8ef2d0' ? '#ffae63' : palette.highlight
      if (!gfx) {
        const ctx = alt.getContext('2d')!
        ctx.resetTransform()
        ctx.clearRect(0, 0, w, h)
        ctx.setTransform(w / W, 0, 0, h / H, 0, 0)
        for (let i = 0; i < count * 8; i += 8) {
          const start = points[i + 6]!
          if (start >= 0 && songMs < start * 1000) continue
          const j = i + (start >= 0 ? 4 : 0)
          ctx.fillStyle = start >= 0 ? palette.lyric : accent
          ctx.globalAlpha = start >= 0 ? 1 : points[i + 2]!
          ctx.fillRect(points[j]!, points[j + 1]!, 2.5, 2.5)
        }
        return false
      }
      const { gl, u } = gfx
      gl.viewport(0, 0, w, h)
      gl.clear(gl.COLOR_BUFFER_BIT)
      for (let i = 0; i < segments; i++) age[i] = Math.min(1, (wallMs - stamps[i]!) / 1000)
      gl.uniform4fv(u.swipe, paths)
      gl.uniform1fv(u.age, age)
      gl.uniform1fv(u.duration, duration)
      gl.uniform1f(u.still, reduced.matches ? 1 : 0)
      gl.uniform1f(u.clock, wallMs * 0.001)
      gl.uniform1f(u.spin, record ? 1 : 0)
      gl.uniform1f(u.finish, finish)
      gl.uniform1f(u.song, songMs * 0.001)
      gl.uniform1f(u.size, w / W)
      gl.uniform2f(u.scale, 2 / W, -2 / H)
      gl.uniform3fv(u.ink, rgb(accent))
      gl.uniform3fv(u.shine, rgb(palette.lyric))
      gl.drawArrays(gl.POINTS, 0, count)
      return true
    },
  }
}
