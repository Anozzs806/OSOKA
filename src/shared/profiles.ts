import { defaults, loadPreferences, sanitize, type Prefs } from './state'
import { STYLE_IDS, type StyleId } from './types'

const shared = new Set<keyof Prefs>([
  'style',
  'offset',
  'lyrics',
  'light',
  'display',
  'mode',
  'login',
  'lowPower',
  'awake',
  'source',
  'netease',
])
const keys = (Object.keys(defaults) as (keyof Prefs)[]).filter((k) => !shared.has(k))
export type Profiles = Partial<Record<StyleId, Partial<Prefs>>>
const isStyle = (s: unknown): s is StyleId => typeof s === 'string' && STYLE_IDS.some((id) => id === s)
const appearance = (p: Prefs): Partial<Prefs> => Object.fromEntries(keys.map((k) => [k, p[k]]))
export function forStyle(p: Prefs, profiles: Profiles | undefined, style: string): Prefs {
  if (!profiles || !isStyle(style) || style === p.style) return { ...p, style }
  return { ...p, ...appearance(defaults), ...profiles[style], style }
}
export function restore(input: unknown) {
  const prefs = loadPreferences(input)
  const profiles: Profiles = {}
  const saved = input && typeof input === 'object' && 'profiles' in input ? input.profiles : null
  if (saved && typeof saved === 'object') {
    for (const id of STYLE_IDS)
      if (Object.hasOwn(saved, id)) profiles[id] = appearance(sanitize((saved as Profiles)[id]))
  } else if (input && typeof input === 'object') {
    // The old shared look becomes a separate initial snapshot for each style.
    for (const id of STYLE_IDS) profiles[id] = appearance(prefs)
  }
  profiles[prefs.style as StyleId] = appearance(prefs)
  return { prefs, profiles }
}
export function editProfile(p: Prefs, profiles: Profiles, input: unknown): Prefs {
  if (!input || typeof input !== 'object') return p
  const change = input as Record<string, unknown>
  const applied = p.style as StyleId
  const target = isStyle(change.style) ? change.style : isStyle(change.profile) ? change.profile : applied
  const base = forStyle(p, profiles, target)
  const next = sanitize(change, base)
  const look = appearance(change.resetStyle === true ? defaults : next)
  profiles[target] = look
  if (target !== applied && !isStyle(change.style)) {
    return { ...next, ...appearance(p), style: applied }
  }
  profiles[applied] = target === applied ? look : appearance(p)
  return { ...next, ...look, style: target }
}
