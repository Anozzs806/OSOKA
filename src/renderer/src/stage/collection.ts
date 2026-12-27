import type { StyleId, TimedLyrics } from '@shared/types'
export const collection: Record<StyleId, [string, string, string, string, string]> = {
  'Album Stage': [
    'Now playing',
    'Album art beside lyrics that light up word by word.',
    '#1b162c',
    '#964347',
    '#ffce80',
  ],
  Messages: [
    'Conversation',
    'A shifting conversation with animated location cards.',
    '#101b3c',
    '#1664b5',
    '#7bcfff',
  ],
  Wall: ['Kinetic type', 'A grid of words pulses in time with the vocals.', '#360a1f', '#b52639', '#ff9e5e'],
  Butter: [
    'Kinetic type',
    'Bouncy lettering with little illustrations between words.',
    '#1c1346',
    '#7660b9',
    '#ffb893',
  ],
  Record: ['Magnetic', 'A spinning field of particles gathers into words.', '#09202d', '#077a78', '#75eab2'],
  'Particle Image': [
    'Magnetic',
    'Turn a picture into a moving field of light.',
    '#100e29',
    '#473283',
    '#f4b885',
  ],
  'Magnetic Rose': [
    'Magnetic',
    'Sweep through the petals to scatter the words, then watch them return.',
    '#320f28',
    '#a93663',
    '#ffb879',
  ],
  Silk: ['Kinetic type', 'Italic words roll gently along a shifting curve.', '#271337', '#755484', '#ffcfc6'],
  'Slot Machine': [
    'Kinetic type',
    'Spinning reels settle on the words as you hear them.',
    '#32200d',
    '#9d6615',
    '#ffce6b',
  ],
  Prism: [
    'Geometry',
    'Layered triangles turn behind split-color lettering.',
    '#191134',
    '#5c48c7',
    '#67cbff',
  ],
  'Messages Visual': [
    'Conversation',
    'Message bubbles with a small icon for matching words.',
    '#071f34',
    '#226c75',
    '#74d6cb',
  ],
  Lines: [
    'Classic',
    'Follow the current line as the words fill with color.',
    '#0b1534',
    '#344d9d',
    '#df7bbb',
  ],
  Wave: ['Kinetic type', 'Each word rises gently as the music plays.', '#0a1738', '#2345a0', '#48dfd5'],
  Ink: ['Kinetic type', 'A stroke of ink traces each word in turn.', '#141733', '#504994', '#dc8aab'],
  Neon: ['Kinetic type', 'The current word flickers into a soft glow.', '#1f1531', '#633b9c', '#ff678d'],
  Cards: ['Classic', 'A moving highlight travels across a dark caption.', '#201831', '#715159', '#ef9c56'],
  Orbit: ['Kinetic type', 'A loose circle swings around the current word.', '#0b1c28', '#13667f', '#a1f582'],
  Ship: ['Motion', 'Words approach in a rolling stack of type.', '#081a39', '#0f5898', '#ff9382'],
  Fisheye: ['Motion', 'A curved lens magnifies the word in focus.', '#210c25', '#882d50', '#ff9642'],
  'Fisheye Visual': [
    'Motion',
    'Illustrated words bend through a wide-angle lens.',
    '#142237',
    '#30658c',
    '#ceda93',
  ],
  Visual: ['Illustrated', 'One word and one illustration at a time.', '#151633', '#3a51a5', '#d3a6f1'],
  Codestyle: ['Motion', 'A glowing cursor types each word as it arrives.', '#0b172e', '#245284', '#fb9362'],
  'Codestyle Visual': [
    'Motion',
    'Tiny illustrations accompany each typed phrase.',
    '#21142f',
    '#4c368e',
    '#eb7192',
  ],
  Branches: ['Geometry', 'Words sprout from a flowing line of light.', '#032521', '#196452', '#9bee90'],
  Web: ['Geometry', 'Each new word draws its neighbors into a web.', '#2d1320', '#ac5330', '#ffbd78'],
  Constellation: ['Geometry', 'A trail of stars connects nearby words.', '#111234', '#38358f', '#a484e9'],
}
// Synthetic preview data never enters the playback cache.
const phrases = [
  'Color in motion',
  'Follow the light',
  'A little spark',
  'Next stop Tokyo',
  'A heart in bloom',
  'Soft as the rain',
  'Turn up the light',
  'Under the moon',
]
const length = 3200
export const sampleDuration = phrases.length * length
export const sample: TimedLyrics = {
  wordTiming: 'native',
  lines: phrases.map((text, i) => {
    const tokens = text.split(' '),
      start = i * length
    return {
      text,
      start,
      end: start + length,
      words: tokens.map((word, k) => ({
        text: word,
        start: start + Math.round((k * length) / tokens.length),
        end: start + Math.round(((k + 1) * length) / tokens.length),
      })),
    }
  }),
}
export const sampleTime = 14050
