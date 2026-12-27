import type { TimedLine } from './types'

// Match whole names locally. Prefer the most specific name at each position.
const cities = [
  'Jakarta',
  'Bandung',
  'Surabaya',
  'Yogyakarta',
  'Semarang',
  'Malang',
  'Bekasi',
  'Tangerang',
  'Medan',
  'Makassar',
  'Denpasar',
  'Bali',
  'Bogor',
  'Depok',
  'Solo City',
  'Surakarta',
  'Palembang',
  'Balikpapan',
  'Samarinda',
  'Manado',
  'Batam',
  'Padang',
  'Pekanbaru',
  'Pontianak',
  'Banda Aceh',
  'Jayapura',
  'Lombok',
  'Cirebon',
  'Banyuwangi',
  'Ambon',
  'Kupang',
  'Banjarmasin',
  'Ubud',
  'Kuta',
  'Sleman',
  'Malioboro',
  'Tokyo',
  'Shibuya',
  'Shibuya Crossing',
  'Shinjuku',
  'Kyoto',
  'Osaka',
  'Yokohama',
  'Seoul',
  'Busan',
  'Gangnam',
  'Taipei',
  'Shanghai',
  'Beijing',
  'Hong Kong',
  'Singapore',
  'Bangkok',
  'Kuala Lumpur',
  'Manila',
  'Hanoi',
  'Saigon',
  'Ho Chi Minh City',
  'Phuket',
  'Mumbai',
  'Delhi',
  'New Delhi',
  'Bengaluru',
  'Kolkata',
  'Dubai',
  'Istanbul',
  'London',
  'Paris',
  'Rome',
  'Venice',
  'Milan',
  'Madrid',
  'Barcelona',
  'Berlin',
  'Vienna',
  'Amsterdam',
  'Brussels',
  'Prague',
  'Lisbon',
  'Dublin',
  'Moscow',
  'Stockholm',
  'Helsinki',
  'Copenhagen',
  'Liverpool',
  'Manchester',
  'Athens',
  'Munich',
  'Zurich',
  'Naples',
  'Oslo',
  'Warsaw',
  'Budapest',
  'Edinburgh',
  'New York',
  'New York City',
  'Manhattan',
  'Brooklyn',
  'Queens',
  'Times Square',
  'Los Angeles',
  'Hollywood',
  'San Francisco',
  'Las Vegas',
  'San Diego',
  'Seattle',
  'Portland',
  'Chicago',
  'Boston',
  'Miami',
  'Nashville',
  'Dallas',
  'Austin',
  'Houston',
  'New Orleans',
  'Atlanta',
  'Philadelphia',
  'Detroit',
  'Washington DC',
  'Toronto',
  'Montreal',
  'Vancouver',
  'Mexico City',
  'Havana',
  'Rio de Janeiro',
  'São Paulo',
  'Buenos Aires',
  'Lima',
  'Santiago',
  'Cairo',
  'Lagos',
  'Cape Town',
  'Sydney',
  'Melbourne',
  'Auckland',
]
const aliases: Record<string, string> = {
  jogja: 'Yogyakarta',
  jogjakarta: 'Yogyakarta',
  jaksel: 'South Jakarta',
  nyc: 'New York City',
  sgp: 'Singapore',
  singapura: 'Singapore',
  tokio: 'Tokyo',
  bangalore: 'Bengaluru',
  'sao paulo': 'São Paulo',
}
const names = new Map(cities.map((name) => [name.toLowerCase(), name]))
for (const [alias, canonical] of Object.entries(aliases)) if (canonical) names.set(alias, canonical)
const scripts = [
  ['渋谷', 'Shibuya'],
  ['東京', 'Tokyo'],
  ['大阪', 'Osaka'],
  ['京都', 'Kyoto'],
  ['서울', 'Seoul'],
  ['부산', 'Busan'],
  ['北京', 'Beijing'],
  ['上海', 'Shanghai'],
  ['香港', 'Hong Kong'],
  ['台北', 'Taipei'],
  ['Москва', 'Moscow'],
]
export function placeIn(text: string): string | undefined {
  const words =
    text
      .normalize('NFKC')
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? []
  for (let i = 0; i < words.length; i++)
    for (let n = Math.min(words.length - i, 4); n >= 1; n--) {
      const place = names.get(words.slice(i, i + n).join(' '))
      if (place) return place
    }
  for (const [word, label] of scripts) if (text.includes(word!)) return label
  if (words.some((w) => ['map', 'maps', 'peta', 'lokasi', 'coordinates'].includes(w)))
    return 'Shared location'
  return undefined
}

// A reproducible shuffle avoids changing speakers on seek or repeated IPC updates.
export function turns(lines: TimedLine[]) {
  let seed = 2166136261
  function mix(s: string) {
    for (let i = 0; i < s.length; i++) seed = Math.imul(seed ^ s.charCodeAt(i), 16777619) >>> 0
  }
  let left = 0,
    prior = 0
  let side: 'in' | 'out' = 'out'
  return lines.map((line, i) => {
    const prev = lines[i - 1]
    mix(line.text + '|' + line.start)
    if (!left || (prev && line.start - prev.end > 2500)) {
      side = side === 'in' ? 'out' : 'in'
      const size = 1 + ((seed >>> 12) % 4)
      left = prior = size === prior ? (size % 4) + 1 : size
    }
    left--
    return side
  })
}
