import type { Prefs } from '@shared/state'
import type { Palette } from '@shared/types'
import { effects } from '@shared/state'
import { silence, type Energy } from '@shared/energy'

// Distance to a rounded box gives the inward normal. A continuous polar
// coordinate around the box carries the hue and the moving pressure peaks.
const fragment = `
precision highp float;
uniform vec2 size;
uniform float radius,fill,t,power,thick,blur,count,share;
uniform vec3 a,b,c,d;
uniform float kind,bass,mid,high,beat,spring;
uniform vec4 bins[4];
float energy(float index){
 vec4 cell=index<4.?bins[0]:index<8.?bins[1]:index<12.?bins[2]:bins[3];
 float j=mod(index,4.);
 return j<1.?cell.x:j<2.?cell.y:j<3.?cell.z:cell.w;
}
const float tau=6.283185307;
vec3 pigment(float u){
 if(count<1.5)return a;
 if(count<2.5){
   float boundary=cos(3.14159265*share);
   return mix(b,a,smoothstep(boundary-.45,boundary+.45,cos(tau*u)));
 }
 float band=fract(u)*count;
 float k=smoothstep(0.,1.,fract(band));
 if(band<1.)return mix(a,b,k);
 if(band<2.)return mix(b,c,k);
 if(band<3.)return mix(c,count<3.5?a:d,k);
 return mix(d,a,k);
}
void main(){
 vec2 halfSize=size*.5;
 vec2 pos=gl_FragCoord.xy-halfSize;
 float rad=min(min(halfSize.x,halfSize.y)*.17,radius);
 vec2 q=abs(pos)-halfSize+rad;
 float dist=rad-length(max(q,vec2(0.)))-min(max(q.x,q.y),0.);
 // The inner contour is rounded independently from the physical screen.
 float inside=dist;
 float joinWidth=max(1.5,thick*.52);
 float corner=1.-smoothstep(0.,max(rad,thick*3.)+2.,max(halfSize.x-abs(pos.x),halfSize.y-abs(pos.y)));
 if(fill>.5)dist=max(0.,dist);
 float limit=thick*7.+blur*2.;
 float cutoff=1.-smoothstep(limit*.69,limit,dist);
 if(dist< -1.||dist>limit){gl_FragColor=vec4(0.);return;}
 float v=atan(pos.y/halfSize.y,pos.x/halfSize.x);
 float u=v/tau;
 float kick=max(0.,spring)+.35*beat;
 float phase=v-.38*t;
 float lobe=pow(.5+.5*cos(phase*5.+sin(3.*v-t*.49)),3.);
 float ripples=.5+.27*sin(9.*v-t*1.55)+.23*cos(16.*v-t*2.3);
 float depth=thick*(.28+power*(.57+2.9*lobe+.72*ripples));
 float mask=1.,shine=0.,sharp=1.;
 float hue=u-t*.026+.07;
 if(kind<.5){
   depth+=thick*(kick*.65+bass*.42)*lobe;
 }else if(kind<1.5){
   // Aurora curtains with counter-moving folds.
   float drift=.5+.5*sin(5.*v-.81*t+1.3*cos(v*3.+.42*t));
   float veil=.5+.5*cos(21.*v+3.*drift+t+mid);
   depth=thick*(.38+drift*(1.25+veil*.66+bass)+kick);
   mask=.38+.62*drift;
   sharp=.42; hue+=.1*drift;
 }else if(kind<2.5){
   float arc=fract(t*.092-u);
   float head=exp(-arc*arc*2800.);
   float tail=exp(-arc*8.);
   depth=thick*(.24+tail*(1.25+kick)+head*(1.+high));
   mask=.21+.79*tail;shine=.87*head;
 }else if(kind<3.5){
   float swell=.5+.5*sin(6.*v-1.8*t+mid);
   float small=.5+.5*cos(12.*v+t);
   depth=thick*(.48+swell*(.95+mid)+small*(.36+high)+kick);
   float crest=(dist-depth)/max(1.,.21*thick);
   shine=.7*exp(-crest*crest);
   mask=.74+.26*shine;
 }else if(kind<4.5){
   float bar=fract(u*4.)*16.;
   float value=energy(floor(bar));
   mask=1.-smoothstep(.37,.48,abs(fract(bar)-.5));
   depth=thick*(.38+4.6*value+.46*kick);
   shine=.28*value;
 }else if(kind<5.5){
   float strand1=thick*(1.35+.8*sin(4.*v-t)+bass+kick);
   float strand2=thick*(1.72+sin(7.*v+t*.64)+mid);
   float gap=min(abs(dist-strand1),abs(dist-strand2));
   dist=gap; depth=max(.8,thick*(.2+.18*high)); sharp=1.6;
   hue+=.22*smoothstep(-1.,1.,strand1-strand2);
 }else{
   depth=max(.8,thick*(.27+.12*bass+.08*beat));sharp=2.6;
 }
 float core=1.-smoothstep(depth-.75,depth+.75,dist);
 float halo=exp(-max(dist-depth,0.)*sharp*3.4/max(1.,blur*(.46+.68*power+.45*lobe)));
 vec3 color=mix(pigment(hue),vec3(1.),shine);
 float alpha=cutoff*mask*(fill>.5?1.:smoothstep(-.8,.6,inside))*max(core*(.72+.28*power),halo*(.32+.45*power)*step(.1,blur));
 // Segmented and offset effects need an unbroken cap even at zero glow.
 if(fill>.5){
   float cap=1.-smoothstep(.5,joinWidth+1.,inside);
   alpha=max(alpha,.8*cap*corner);
 }
 gl_FragColor=vec4(min(vec3(1.),color*(1.06+core*.21))*alpha,alpha);
}`
const rgb = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255)
export class Glow {
  readonly el = document.createElement('canvas')
  private gl = this.el.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true })
  private params = new Map<string, WebGLUniformLocation | null>()
  private p?: Prefs
  private scale = 1
  private current: number[] = []
  private target: number[] = []
  private audio = silence()
  private quiet = silence()
  private phase = 0
  private at = 0
  private dirty = true
  constructor(private host: HTMLElement) {
    host.append(this.el)
    this.el.className = 'glow'
    this.el.addEventListener('webglcontextlost', (e) => e.preventDefault())
    this.el.addEventListener('webglcontextrestored', () => this.init())
    this.init()
  }
  private init() {
    const gl = this.gl
    if (!gl) return
    const program = gl.createProgram()!
    for (const [kind, source] of [
      [gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(kind)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error('Light shader: ' + gl.getShaderInfoLog(shader))
        this.gl = null
        return
      }
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      this.gl = null
      return
    }
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const p = gl.getAttribLocation(program, 'p')
    gl.enableVertexAttribArray(p)
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0)
    for (const k of 'radius fill kind bass mid high beat spring bins[0] size t power thick blur count share a b c d'.split(
      ' ',
    ))
      this.params.set(k, gl.getUniformLocation(program, k))
    this.dirty = true
  }
  paint(p: Prefs, art: Palette | null, scale: number) {
    const cover = p.art ? art : null
    this.p = p
    this.scale = scale
    this.target = [
      cover?.lyric ?? p.accent,
      cover?.highlight ?? p.second,
      cover?.secondary ?? p.third,
      p.fourth,
    ].flatMap(rgb)
    if (!this.current.length) this.current = [...this.target]
    this.dirty = true
    if (!this.gl)
      this.el.style.boxShadow = 'inset 0 0 ' + p.glow * scale + 'px ' + p.thickness * scale + 'px ' + p.accent
  }
  pulse(audio: Energy) {
    this.audio = audio
  }
  draw(now: number, playing: boolean) {
    const gl = this.gl,
      p = this.p
    if (!gl || !p || this.el.hidden) return
    const dt = Math.min(0.08, Math.max(0, (now - this.at) / 1000))
    if (!this.dirty && (!playing || p.motion === 'Still' || dt < 1 / (p.lowPower ? 19 : 35))) return
    this.at = now
    const still = p.motion === 'Still'
    const e = p.motion === 'Music' && playing ? this.audio : this.quiet
    if (playing && !still) this.phase += dt * (p.motion === 'Drift' ? 0.43 : 0.8 + e.power * 0.85)
    let fading = false
    this.current = this.current.map((x, i) => {
      const y = this.target[i]!
      if (!playing || Math.abs(x - y) < 0.002) return y
      fading = true
      return x + (y - x) * (1 - Math.exp(-dt * 2.2))
    })
    const w = this.host.clientWidth,
      h = this.host.clientHeight
    if (!w || !h) return
    const ratio = p.lowPower
      ? Math.min(1, 1024 / Math.max(w, h))
      : Math.min(window.devicePixelRatio, 2048 / w, 1.5)
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio)
    if (this.el.width !== width || this.el.height !== height) {
      this.el.width = width
      this.el.height = height
    }
    gl.viewport(0, 0, width, height)
    gl.uniform2f(this.params.get('size')!, width, height)
    const index = effects.indexOf(p.effect)
    gl.uniform4fv(this.params.get('bins[0]')!, e.bands)
    const values = {
      radius: p.cornerRadius * this.scale * ratio,
      fill: p.fillCorners ? 1 : 0,
      kind: index,
      bass: e.bass,
      mid: e.mid,
      high: e.treble,
      beat: e.beat,
      spring: e.bounce,
      t: still ? 0 : this.phase,
      power: p.motion === 'Music' ? (playing ? e.power : 0.12) : 0.35,
      thick: p.thickness * this.scale * ratio,
      blur: p.glow * this.scale * ratio,
      count: p.colorCount,
      share: p.balance / 100,
    }
    for (const [key, v] of Object.entries(values)) gl.uniform1f(this.params.get(key)!, v)
    for (const [i, name] of ['a', 'b', 'c', 'd'].entries())
      gl.uniform3fv(this.params.get(name)!, this.current.slice(i * 3, i * 3 + 3))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    this.dirty = still && fading
  }
}
