import { readFileSync, statSync } from 'node:fs'
import { readFile, stat, writeFile, rename, rm } from 'node:fs/promises'
import { maskSize } from '@shared/particles'
import { nativeImage } from 'electron'
import { gridWidth, gridHeight, intensityMap } from '@shared/particles'

// Bound both encoded bytes and decoded pixels before handing a file to Chromium.
export function decodeImage(bytes: Buffer) {
  let w = 0,
    h = 0
  if (
    bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
    bytes.toString('ascii', 12, 16) === 'IHDR'
  ) {
    w = bytes.readUInt32BE(16)
    h = bytes.readUInt32BE(20)
  } else if (bytes.readUInt16BE(0) === 0xffd8) {
    let i = 2
    while (i + 4 < bytes.length && bytes[i++] === 255) {
      while (bytes[i] === 255) i++
      const marker = bytes[i++]!
      const len = bytes.readUInt16BE(i)
      if (marker === 218 || marker === 217 || len < 2) break
      if ([192, 193, 194].includes(marker)) {
        h = bytes.readUInt16BE(i + 3)
        w = bytes.readUInt16BE(i + 5)
        break
      }
      i += len
    }
  }
  if (!w || !h || w * h > 25000000 || Math.max(w, h) > 16384) throw Error('Invalid or oversized image')
  const photo = nativeImage.createFromBuffer(bytes)
  if (photo.isEmpty()) throw Error('Unreadable image')
  const { width, height } = photo.getSize()
  const scale = Math.min(gridWidth / width, gridHeight / height)
  const small = photo.resize({
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    quality: 'best',
  })
  const size = small.getSize()
  return Buffer.from(intensityMap(small.toBitmap(), size.width, size.height))
}

export async function importParticleImage(path: string, destination: string) {
  const info = await stat(path)
  if (!info.isFile() || info.size > 10 * 1024 * 1024) throw Error('Invalid file size')
  const mask = decodeImage(await readFile(path))
  const temp = destination + '.tmp'
  try {
    await writeFile(temp, mask)
    await rename(temp, destination)
  } finally {
    await rm(temp, { force: true }).catch(() => {})
  }
  return mask.toString('base64')
}
export function readMask(path: string) {
  if (statSync(path).size !== maskSize) throw Error('Invalid mask size')
  const mask = readFileSync(path)
  if (mask.length !== maskSize || !mask.some((v) => v > 15)) throw Error('Empty mask')
  return mask.toString('base64')
}
