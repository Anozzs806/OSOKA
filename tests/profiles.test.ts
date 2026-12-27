import { it, describe, expect } from 'vitest'
import { defaults, type Prefs } from '../src/shared/state'
import { STYLE_IDS } from '../src/shared/types'
import { editProfile, forStyle, restore, type Profiles } from '../src/shared/profiles'

describe('Independent style profiles', () => {
  it('persists different appearances for all styles after a settings round trip', () => {
    let p: Prefs = { ...defaults }
    const profiles: Profiles = {}
    STYLE_IDS.forEach((style, i) => {
      p = editProfile(p, profiles, { style })
      p = editProfile(p, profiles, {
        size: i + 30,
        position: i + 20,
        thickness: 1 + i,
        dim: i,
        pointer: i % 2 === 0,
        background: i % 2 ? 'Solid' : 'Cover',
      })
    })
    const file = JSON.parse(JSON.stringify({ ...p, profiles }))
    const reloaded = restore(file)
    STYLE_IDS.forEach((style, i) => {
      expect(forStyle(reloaded.prefs, reloaded.profiles, style)).toMatchObject({
        style,
        size: i + 30,
        position: i + 20,
        thickness: 1 + i,
        dim: i,
        pointer: i % 2 === 0,
        background: i % 2 ? 'Solid' : 'Cover',
      })
    })
  })
  it('isolates the preview, preserves controls and applies the saved profile', () => {
    const profiles: Profiles = {}
    const p = editProfile({ ...defaults }, profiles, {
      profile: 'Album Stage',
      coverX: 79,
      lyricX: 26,
      coverY: 60,
      lyricY: 25,
      coverSize: 77,
      size: 63,
      albumBackdrop: false,
      light: false,
      lowPower: true,
      source: 'player',
      font: 'Georgia',
    })
    expect(p).toMatchObject({
      style: 'Wave',
      coverX: 20,
      lyricX: 72,
      size: 58,
      font: 'Inter',
      lowPower: true,
      light: false,
    })
    const applied = editProfile(p, profiles, { style: 'Album Stage' })
    expect(applied).toMatchObject({
      style: 'Album Stage',
      size: 63,
      font: 'Georgia',
      lyricX: 26,
      lyricY: 25,
      coverX: 79,
      coverY: 60,
      coverSize: 77,
      albumBackdrop: false,
      light: false,
      lowPower: true,
      source: 'player',
    })
    const back = editProfile(applied, profiles, { style: 'Wave' })
    expect(back).toEqual(p)
  })
  it('resets only the selected style and validates persisted settings', () => {
    const { prefs, profiles } = restore({
      style: 'Messages',
      size: 44,
      offset: 3,
      display: '2',
      profiles: { Wave: { size: 999, font: 'invalid', light: false }, Unknown: {} },
    })
    expect(forStyle(prefs, profiles, 'Wave')).toMatchObject({ size: 112, font: 'Inter', light: true })
    const p = editProfile(prefs, profiles, { profile: 'Wave', resetStyle: true })
    expect(p.size).toBe(44)
    expect(forStyle(p, profiles, 'Wave')).toMatchObject({ size: 58, display: '2', offset: 3 })
    expect(profiles).not.toHaveProperty('Unknown')
  })
  it('initializes independent legacy snapshots and clamps album inputs', () => {
    const { prefs, profiles } = restore({
      style: 'Wave',
      ink: '#ab12cd',
      pointer: false,
      coverX: -10,
      lyricY: 111,
      coverSize: 99,
    })
    const p = editProfile(prefs, profiles, { ink: '#112233' })
    expect(forStyle(p, profiles, 'Album Stage')).toMatchObject({
      ink: '#ab12cd',
      particlePointer: false,
      coverX: 0,
      lyricY: 100,
      coverSize: 99,
    })
  })
})
