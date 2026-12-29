// 본디 그림을 새 uv로 옮겨 두 장으로 묶는다: 색(그늘을 곱했다), 결(법선의 x와 y, 거칠기와 쇠).
// 그림을 여는 일은 이 저장소가 이미 쓰는 playwright-core로 창 없는 크롬에 맡긴다.
import { chromium } from 'playwright-core'
import { type Lookup, TEXEL } from './bake.ts'
import type { Source } from './glb.ts'

export interface Painter {
  paint(source: Source, from: Lookup): Promise<[Uint8Array, Uint8Array]>
  close(): Promise<void>
}

const base64 = (bytes: Uint8Array) =>
  Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64')

/** 창 안에서 돈다. 밖의 이름을 쓰지 않는다 */
async function paintIn([list, where, side, step]: readonly [
  readonly (string | null)[],
  string,
  number,
  number,
]): Promise<string[]> {
  const bytesOf = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))
  const pixels = async (image: string | null) => {
    if (!image) return null
    const blob = new Blob([bytesOf(image)], { type: 'image/jpeg' })
    const bitmap = await createImageBitmap(blob, { colorSpaceConversion: 'none' })
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
    const context = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D
    context.drawImage(bitmap, 0, 0)
    return context.getImageData(0, 0, bitmap.width, bitmap.height)
  }
  const [color, normal, orm] = await Promise.all(list.map(pixels))
  if (!color || !normal) throw new Error('그림이 비었다')
  const texel = new Float32Array(bytesOf(where).buffer)
  const outs = [new ImageData(side, side), new ImageData(side, side)]
  const filled = new Uint8Array(side * side)
  const from = ({ width, height }: ImageData, u: number, v: number) =>
    4 *
    (Math.min(Math.max(Math.floor(v * height), 0), height - 1) * width +
      Math.min(Math.max(Math.floor(u * width), 0), width - 1))
  for (let i = 0; i < side * side; i++) {
    const [u, v, ax, ay, bx, by, nx, ny] = texel.subarray(i * step, i * step + step)
    if (u < 0) continue
    filled[i] = 1
    const c = from(color, u, v)
    const n = from(normal, u, v)
    const o = orm ? from(orm, u, v) : 0
    const shade = orm ? 0.35 + (0.65 * orm.data[o]) / 255 : 1
    // 색은 sRGB라 제곱근 언저리에서 곱해야 빛의 세기로 맞는다
    for (let k = 0; k < 3; k++) outs[0].data[i * 4 + k] = color.data[c + k] * shade ** (1 / 2.2)
    const x = normal.data[n] / 127.5 - 1
    const y = normal.data[n + 1] / 127.5 - 1
    const z = Math.sqrt(Math.max(1 - x * x - y * y, 0))
    const lean = [x * ax + y * bx + z * nx, x * ay + y * by + z * ny]
    const long = Math.max(Math.hypot(...lean) / 0.9, 1)
    for (let k = 0; k < 2; k++) outs[1].data[i * 4 + k] = 127.5 + (127.5 * lean[k]) / long
    const rough = orm ? orm.data[o + 1] / 255 : 0.8
    const metal = orm ? orm.data[o + 2] / 255 : 0
    // 0~0.4는 쇠, 0.55~1은 쇠가 아닌 것이다
    outs[1].data[i * 4 + 2] = 255 * (metal > 0.5 ? 0.4 * rough : 0.55 + 0.45 * rough)
  }
  // 빈 화소는 가까운 색으로 채운다. 작게 줄여 읽어도 이음매에 검은 줄이 서지 않는다
  let edge = [...filled.keys()].filter((i) => filled[i])
  while (edge.length > 0) {
    const next: number[] = []
    for (const i of edge) {
      const [x, y] = [i % side, Math.floor(i / side)]
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const [a, b] = [x + dx, y + dy]
        const j = b * side + a
        if (a < 0 || b < 0 || a >= side || b >= side || filled[j]) continue
        filled[j] = 1
        for (const { data } of outs) data.copyWithin(j * 4, i * 4, i * 4 + 3)
        next.push(j)
      }
    }
    edge = next
  }
  return Promise.all(
    outs.map(async (image, i) => {
      for (let k = 3; k < image.data.length; k += 4) image.data[k] = 255
      const canvas = new OffscreenCanvas(side, side)
      canvas.getContext('2d')?.putImageData(image, 0, 0)
      const blob = await canvas.convertToBlob({ type: 'image/webp', quality: i ? 0.9 : 0.88 })
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let text = ''
      for (let k = 0; k < bytes.length; k += 8192) {
        text += String.fromCharCode(...bytes.subarray(k, k + 8192))
      }
      return btoa(text)
    }),
  )
}

export async function openPainter(): Promise<Painter> {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  return {
    async paint({ color, normalMap, orm }, { side, data }) {
      const page = await browser.newPage()
      try {
        const images = [base64(color), base64(normalMap), orm && base64(orm)]
        const where = base64(new Uint8Array(data.buffer))
        const [a, b] = await page.evaluate(paintIn, [images, where, side, TEXEL] as const)
        return [Buffer.from(a, 'base64'), Buffer.from(b, 'base64')]
      } finally {
        await page.close()
      }
    },
    close: () => browser.close(),
  }
}
