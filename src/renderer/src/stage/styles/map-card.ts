import { clamp } from '../util'

// Schematic street grid, drawn locally. No map tiles or location requests.
export function mapCard(place: string) {
  const frame = document.createElement('div')
  frame.className = 'msg-map'
  frame.setAttribute('aria-hidden', 'true')
  frame.innerHTML = `<svg viewBox="0 0 320 94" preserveAspectRatio="none">
 <rect width="320" height="94" fill="#26334a"/>
 <g transform="rotate(-20 160 47)" stroke="#435169" stroke-width="3">
   <path d="M-22 5H344 M-22 28H344 M-22 51H344 M-22 73H344 M-22 95H344 M-22 -18H344 M-22 119H344 M-22 -39H344"/>
   <path d="M9 -80V180 M44 -80V180 M76 -80V180 M113 -80V180 M136 -80V180 M176 -80V180 M216 -80V180 M254 -80V180 M294 -80V180 M330 -80V180"/>
   <path d="M45 29h29v20H45z M178 52h36v20h-36z M256 6h36v21h-36z" fill="#285550" stroke="none"/>
 </g>
 <path d="M-3 0 Q60 8 81 36 T193 70 T323 97" stroke="#21466d" stroke-width="15" fill="none"/>
 <path d="M-4 76L125 7L175 19L340 -12M12 -8L109 100M268 -5L322 91" stroke="#697285" stroke-width="4" fill="none"/>
 <path d="M29 62L69 46L93 64L149 43L179 56L231 35L247 47L284 31" stroke="#172138" fill="none" stroke-width="10" stroke-linejoin="round"/>
 <path class="route" d="M29 62L69 46L93 64L149 43L179 56L231 35L247 47L284 31" stroke="#4398ff" fill="none" stroke-width="6" stroke-linejoin="round" stroke-linecap="round" pathLength="1" stroke-dasharray="1"/>
 <circle class="traveler" cx="29" cy="62" r="6" fill="#3294ff" stroke="white" stroke-width="2.4"/>
 <path fill="#ff6558" d="M284 33C280 27 271 21 271 14A13 13 0 0 1 297 14Q297 21 284 33"/>
 <circle cx="284" cy="14" r="4.2" fill="white"/></svg>`
  const caption = document.createElement('div')
  caption.className = 'msg-place'
  caption.textContent = '↗  ' + place
  const path = frame.querySelector<SVGPathElement>('.route')!
  const pin = frame.querySelector('.traveler')!
  let last = -1
  const length = path.getTotalLength()
  return {
    frame,
    caption,
    update: (part: number) => {
      const position = Math.round(120 * clamp(part)) / 120
      if (position === last) return
      last = position
      const point = path.getPointAtLength(length * position)
      path.style.strokeDashoffset = String(1 - position)
      pin.setAttribute('cx', String(point.x))
      pin.setAttribute('cy', String(point.y))
    },
  }
}
