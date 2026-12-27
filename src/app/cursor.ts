// 싸우는 동안의 커서(01의 17.5절). 기본은 운영체제의 십자이고, 키우거나 또렷하게 하면 직접 그린다.

const SIDES = { 1: 27, 2: 41, 3: 61 } as const

/** CSS `cursor`의 값. 그림을 쓰지 못하면 십자로 떨어진다 */
export function cursorOf(size: 1 | 2 | 3, contrast: boolean): string {
  if (size === 1 && !contrast) return 'crosshair'
  const side = SIDES[size]
  const mid = side / 2
  const gap = side * 0.13
  const line = contrast ? 3 : 2
  const arms = `M${mid} 2V${mid - gap}M${mid} ${side - 2}V${mid + gap}M2 ${mid}H${mid - gap}M${side - 2} ${mid}H${mid + gap}`
  const stroke = (color: string, width: number) =>
    `<path d="${arms}" fill="none" stroke="${color}" stroke-width="${width}"/>`
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}">` +
    stroke('#000', line + (contrast ? 4 : 2)) +
    stroke(contrast ? '#fff' : '#e6e1d6', line) +
    `<circle cx="${mid}" cy="${mid}" r="${line / 2 + 0.5}" fill="#fff" stroke="#000"/></svg>`
  const hot = Math.floor(mid)
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${hot} ${hot}, crosshair`
}
