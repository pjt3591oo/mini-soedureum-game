// 칠한 아이콘(tools/art/icons)을 그림으로 구워 src/ui/art에 둔다. 실행: node tools/art/bake.ts [id의 앞부분…]
// `--sheet 파일.png`는 구운 것을 한 장에 늘어놓는다. 눈으로 볼 때 쓴다. `--dry`는 src/ui/art에 쓰지 않는다.
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { launchChrome } from '../browser/launch.ts'
import { type Icon, type Icons, svgOf } from './paint.ts'

/** 화면에서 가장 크게 보일 때의 두 배쯤 */
const SIZE = 192
/** 대화 화면과 직업 고르기의 초상은 크게 보인다 */
const sizeOf = (id: string) =>
  id.startsWith('npc.')
    ? 448
    : id.startsWith('portrait.')
      ? 576
      : // 갈래의 그림은 72 px 안쪽으로만 보인다
        id.startsWith('branch.')
        ? 144
        : SIZE
const args = process.argv.slice(2)
const sheetAt = args.indexOf('--sheet')
const sheet = sheetAt < 0 ? null : resolve(args.splice(sheetAt, 2)[1])
const isDry = args.includes('--dry')
const wanted = args.filter((each) => !each.startsWith('--'))
const out = resolve(import.meta.dirname, '../../src/ui/art')

const icons = new Map<string, Icon>()
const folder = join(import.meta.dirname, 'icons')
for (const name of readdirSync(folder).sort()) {
  if (!name.endsWith('.ts')) continue
  const made = (await import(join(folder, name))) as { icons?: Icons }
  for (const [id, icon] of Object.entries(made.icons ?? {})) {
    if (icons.has(id)) throw new Error(`${id}를 두 번 그렸다`)
    icons.set(id, icon)
  }
}
const ids = [...icons.keys()]
  .sort()
  .filter((id) => wanted.length === 0 || wanted.some((each) => id.startsWith(each)))

const browser = await launchChrome()
try {
  const page = await browser.newPage()
  const shots: [string, string][] = []
  let bytes = 0
  mkdirSync(out, { recursive: true })
  for (const id of ids) {
    const url = await page.evaluate(
      async ([svg, size]) => {
        const image = new Image()
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const draw = canvas.getContext('2d')
        if (!draw) throw new Error('2D를 쓸 수 없다')
        draw.imageSmoothingQuality = 'high'
        draw.drawImage(image, 0, 0, size, size)
        return canvas.toDataURL('image/webp', 0.9)
      },
      [svgOf(icons.get(id) as Icon, sizeOf(id) * 2), sizeOf(id)] as const,
    )
    const data = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')
    if (!isDry) writeFileSync(join(out, `${id}.webp`), data)
    bytes += data.length
    shots.push([id, url])
  }
  console.log(`${ids.length}개, ${Math.round(bytes / 1024)} KB`)
  if (sheet) {
    await page.setViewportSize({ width: Math.min(1500, 24 + shots.length * 226), height: 60 })
    await page.setContent(
      `<body style="margin:12px;background:#15181d;color:#cfc8ba;font:11px sans-serif;display:flex;flex-wrap:wrap;gap:8px">${shots
        .map(
          ([id, url]) =>
            `<div style="width:218px;text-align:center"><img src="${url}" width="160"><img src="${url}" width="44"><br>${id}</div>`,
        )
        .join('')}`,
    )
    await page.screenshot({ path: sheet, fullPage: true })
  }
} finally {
  await browser.close()
}
