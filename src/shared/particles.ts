export const gridWidth = 240,
  gridHeight = 192
export const maskSize = gridWidth * gridHeight

// Electron returns premultiplied BGRA on Windows. Retain contrast within
// transparent silhouettes, and use the perimeter to identify light paper.
export function intensityMap(pixels: Uint8Array, width: number, height: number) {
  if (
    width < 1 ||
    height < 1 ||
    width > gridWidth ||
    height > gridHeight ||
    pixels.length !== width * height * 4
  )
    throw Error('Invalid bitmap')
  const result = new Uint8Array(maskSize)
  const gray = (i: number) => 0.0722 * pixels[i]! + 0.7152 * pixels[i + 1]! + 0.2126 * pixels[i + 2]!
  let clear = 0,
    border = 0,
    count = 0,
    lo = 255,
    hi = 0
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const b = gray(i)
      if (pixels[i + 3]! < 220) clear++
      lo = Math.min(lo, b)
      hi = Math.max(hi, b)
      if (!y || !x || x === width - 1 || y === height - 1) {
        border += b
        count++
      }
    }
  const transparent = clear > width * height * 0.005
  const flip = border / count > (hi + lo) * 0.5
  const offset = Math.floor((gridHeight - height) / 2) * gridWidth + Math.floor((gridWidth - width) / 2)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const b = gray(i)
      const intensity = transparent
        ? 0.45 * pixels[i + 3]! + 0.45 * b
        : (208 * (flip ? hi - b : b - lo)) / Math.max(12, hi - lo)
      result[offset + y * gridWidth + x] = Math.round(intensity)
    }
  if (!result.some((n) => n > 15)) throw Error('No visible shape')
  return result
}
