import type { Prefs } from '@shared/state'
export function wheel(send: (p: Partial<Prefs>) => void) {
  const disc = document.querySelector<HTMLElement>('.wheel')!
  const marker = disc.querySelector('i')!
  const value = document.querySelector<HTMLInputElement>('#brightness')!
  const chips = document.querySelector<HTMLElement>('.chips')!
  const keys = ['accent', 'second', 'third', 'fourth'] as const
  let hue = 0,
    sat = 1,
    selected = 0,
    prefs: Prefs
  function update(p: Prefs) {
    prefs = p
    if (selected >= p.colorCount) selected = 0
    const hex = p[keys[selected]!]
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16) / 255)
    const top = Math.max(r, g, b),
      delta = top - Math.min(r, g, b)
    if (delta > 0)
      hue = ((top === r ? (g - b) / delta : top === g ? 2 + (b - r) / delta : 4 + (r - g) / delta) + 6) % 6
    if (top > 0) sat = delta / top
    value.value = String(Math.round(top * 100))
    marker.style.left = 50 + 50 * sat * Math.cos((hue * Math.PI) / 3) + '%'
    marker.style.top = 50 + 50 * sat * Math.sin((hue * Math.PI) / 3) + '%'
    disc.style.filter = 'brightness(' + Math.max(0.12, top) + ')'
    chips.replaceChildren(
      ...keys.slice(0, p.colorCount).map((k, i) => {
        const b = document.createElement('button')
        b.style.background = p[k]
        b.title = 'Edit color ' + (i + 1)
        b.classList.toggle('picked', i === selected)
        b.onclick = () => {
          selected = i
          update(prefs)
        }
        return b
      }),
    )
  }
  function apply() {
    const rgb = [5, 3, 1]
      .map((n) => {
        const k = (n + hue) % 6
        return Math.round(value.valueAsNumber * 2.55 * (1 - sat * Math.max(0, Math.min(k, 4 - k, 1))))
          .toString(16)
          .padStart(2, '0')
      })
      .join('')
    send({ art: false, [keys[selected]!]: '#' + rgb })
  }
  function pick(e: PointerEvent) {
    const r = disc.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * 2 - 1,
      y = ((e.clientY - r.top) / r.height) * 2 - 1
    hue = ((Math.atan2(y, x) * 3) / Math.PI + 6) % 6
    sat = Math.min(1, Math.hypot(x, y))
    apply()
  }
  disc.onpointerdown = (e) => {
    disc.setPointerCapture(e.pointerId)
    pick(e)
  }
  disc.onpointermove = (e) => {
    if (disc.hasPointerCapture(e.pointerId)) pick(e)
  }
  value.oninput = apply
  return update
}
