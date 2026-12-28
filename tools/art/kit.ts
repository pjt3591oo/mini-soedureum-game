// 내려받은 CC0 틀(tools/art/kit)을 우리 쇠와 불의 색에 맞춰 구워 src/ui/art에 둔다. 실행: node tools/art/kit.ts [이름의 앞부분…]
// `--sheet 파일.png`는 구운 것을 한 장에 늘어놓는다. `--dry`는 src/ui/art에 쓰지 않는다.
// 원본의 두 배로 굽는다. 아홉 칸의 여백도 원본의 두 배이고 ui/frame.css의 `--cut-*`에 적는다.
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { launchChrome } from '../browser/launch.ts'

interface Piece {
  /** 아래에서 위로 겹치는 원본. 글을 바꿔 색을 맞춘다 */
  from: readonly { file: string; swap?: readonly (readonly [string | RegExp, string])[] }[]
  /** 비울 가운데의 가장자리까지의 거리. 왼쪽, 위, 오른쪽, 아래. 원본의 px */
  hollow?: readonly [number, number, number, number]
  /** png의 어두운 쇠를 밝힌다 */
  tune?: string
  /** 마지막에 거는 색 손질. 비우면 WORN */
  wash?: string
  /** 덮을 자리. [x, y, 너비, 높이, 옮겨 올 x] */
  mend?: readonly [number, number, number, number, number]
  /** 원본의 몇 배로 굽나 */
  scale?: number
  /** 주철의 거친 결을 얹는 세기 */
  grain?: number
}

const EMBER = '#d9935a'
/** 달군 안쪽 줄. 바깥의 황동 테와 겹쳐 색을 못 가려도 두 겹으로 보인다 */
const heated = (at: number, wide: number, high: number): readonly [RegExp, string] => [
  /<\/(g|svg)>/,
  `<rect x="${at}" y="${at}" width="${wide - at * 2}" height="${high - at * 2}" rx="2" fill="none" stroke="#8a4a26" stroke-opacity=".5" stroke-width="6"/><rect x="${at}" y="${at}" width="${wide - at * 2}" height="${high - at * 2}" rx="2" fill="none" stroke="${EMBER}" stroke-width="2.4"/></$1>`,
]

/** 식은 황동. 빈 칸과 여느 단추의 줄이 그림과 고른 것보다 앞서지 않게 한다 */
const cooled = (...tones: readonly [string, string, string]) =>
  [
    [/#f5d98c/g, tones[0]],
    [/#c99b44/g, tones[1]],
    [/#8a6526/g, tones[1]],
    [/#5a3f15/g, tones[2]],
  ] as const

/** 등급의 쇠. 밝은 데, 가운데, 어두운 데 */
type Metal = readonly [string, string, string]
const RED_COPPER: Metal = ['#f0b08a', '#b96a42', '#55281a']
const BRASS: Metal = ['#ffe9a6', '#d3a045', '#694a18']
const BLUE_STEEL: Metal = ['#dcf0ff', '#7fa9cc', '#2c4763']
const MOSS: Metal = ['#eaf6cc', '#9cb86a', '#3a4a22']
const NAMED: Metal = ['#f6dbe8', '#b9809c', '#573046']

/** 칸의 황동을 등급의 쇠로 바꾸고, 묶음의 등급 고리를 그 색으로 얹는다 */
const tier = (metal: Metal, ring: string, from: string, more: string): Piece => ({
  from: [
    {
      file: 'slot_normal.svg',
      swap: cooled(...metal),
    },
    {
      file: ring,
      swap: [
        [new RegExp(from, 'g'), metal[1]],
        [/flood-color="[^"]*"/g, `flood-color="${metal[1]}"`],
        [/flood-opacity="[^"]*"/g, 'flood-opacity=".4"'],
        ['</svg>', `${more}</svg>`],
      ],
    },
  ],
  hollow: [12, 12, 12, 12],
  wash: FADED,
})
const everyCorner = (body: string) =>
  [0, 90, 180, 270].map((turn) => `<g transform="rotate(${turn} 64 64)">${body}</g>`).join('')

/** 밝은 금은 닳은 청동으로, 푸른 쇠는 검은 쇠로 가라앉힌다(04의 6.5절). 다 그린 뒤 한꺼번에 건다 */
const WORN = 'sepia(.38) hue-rotate(-12deg) saturate(.5) brightness(.74)'
/** 고른 것은 잉걸의 붉은 기를 남긴다 */
const SMOLDER = 'saturate(.72) brightness(.82)'
/** 등급은 색을 가려야 해서 덜 바랜다 */
const FADED = 'saturate(.72) brightness(.86)'

/** png는 돌가루처럼 어둡다. 쇠의 빛이 svg와 맞게 올린다 */
const LIT = 'brightness(1.75) saturate(.82) contrast(1.06)'

const PIECES: Record<string, Piece> = {
  // ── 판 ──
  'frame.panel': { from: [{ file: 'panel_stone_ornate.svg' }], hollow: [23, 23, 23, 23] },
  'frame.hud': { from: [{ file: 'panel_tooltip.svg' }], hollow: [14, 14, 14, 14] },
  'frame.title': { from: [{ file: 'header_ribbon_gold.png' }], tune: LIT, grain: 0 },
  'frame.map': {
    from: [{ file: 'minimap_square_frame.png' }],
    tune: LIT,
    grain: 0,
    // 위 가운데의 뾰족쇠는 북쪽으로 읽힌다. 우리 지도는 화면과 같은 방향이라 지운다
    mend: [106, 0, 44, 28, 60],
  },
  divider: { from: [{ file: 'divider_ornate_gold.svg' }], grain: 0.3 },
  // ── 칸 ──
  'frame.slot': { from: [{ file: 'slot_normal.svg' }], hollow: [12, 12, 12, 12] },
  'frame.vacant': {
    from: [{ file: 'slot_normal.svg', swap: cooled('#75684b', '#55482f', '#2f2618') }],
    hollow: [12, 12, 12, 12],
  },
  'frame.chosen': {
    from: [{ file: 'slot_selected.svg', swap: [heated(11, 128, 128)] }],
    hollow: [14, 14, 14, 14],
    wash: SMOLDER,
  },
  'tier.redCopper': tier(
    RED_COPPER,
    'rarity_uncommon.svg',
    '#34c658',
    everyCorner('<circle cx="11" cy="11" r="3" fill="#f0b08a" stroke="#55281a" stroke-width="1"/>'),
  ),
  'tier.brass': tier(
    BRASS,
    'rarity_legendary.svg',
    '#f5a623',
    everyCorner(
      '<path d="M4 4H40L30 14H14V30L4 40Z" fill="#c99b44" stroke="#3a2708" stroke-width="1.4"/><circle cx="11" cy="11" r="3" fill="#fff0b3"/>',
    ),
  ),
  'tier.quenchSteel': tier(
    BLUE_STEEL,
    'rarity_rare.svg',
    '#388af5',
    everyCorner(
      '<path d="M3 3H48L36 15H15V36L3 48Z" fill="#9cc3e2" stroke="#1b2c3e" stroke-width="1.4"/><path d="M5 5H42L38 9H9V38L5 42Z" fill="#fff" fill-opacity=".35"/><circle cx="11" cy="11" r="3.4" fill="#eef8ff"/>',
    ),
  ),
  'tier.named': tier(
    NAMED,
    'rarity_epic.svg',
    '#b04ef2',
    everyCorner(
      '<path d="M3 3H52L38 16H16V38L3 52Z" fill="#c99b44" stroke="#3a2708" stroke-width="1.4"/><path d="M14 5L23 14L14 23L5 14Z" fill="#f6dbe8" stroke="#573046" stroke-width="1.6"/>',
    ),
  ),
  // 벌은 네 모서리가 사슬 고리로 꿰인다
  'tier.set': tier(
    MOSS,
    'rarity_rare.svg',
    '#388af5',
    everyCorner(
      '<path d="M3 3H44L34 14H14V34L3 44Z" fill="#a3bf72" stroke="#26331a" stroke-width="1.4"/><circle cx="12" cy="12" r="6" fill="none" stroke="#26331a" stroke-width="5"/><circle cx="12" cy="12" r="6" fill="none" stroke="#eaf6cc" stroke-width="2.4"/>',
    ),
  ),
  // ── 단추와 탭 ──
  'frame.button': {
    from: [{ file: 'btn_square_normal.svg', swap: cooled('#c4a968', '#8f6f38', '#4a3515') }],
    hollow: [10, 10, 10, 10],
  },
  'frame.buttonLit': { from: [{ file: 'btn_square_hover.svg' }], hollow: [10, 10, 10, 10] },
  'frame.long': { from: [{ file: 'btn_primary_normal.svg' }], hollow: [10, 10, 10, 10] },
  'frame.longHot': {
    from: [
      {
        file: 'btn_primary_hover.svg',
        swap: [
          [
            '</g>',
            `<rect x="9" y="9" width="238" height="54" rx="2" fill="none" stroke="#8a4a26" stroke-opacity=".5" stroke-width="6"/><rect x="9" y="9" width="238" height="54" rx="2" fill="none" stroke="${EMBER}" stroke-width="2.4"/></g>`,
          ],
        ],
      },
    ],
    hollow: [12, 12, 12, 12],
    wash: SMOLDER,
  },
  'frame.tab': {
    from: [{ file: 'tab_inactive.png' }],
    hollow: [10, 10, 10, 10],
    tune: LIT,
    grain: 0,
  },
  'frame.tabHot': {
    from: [{ file: 'tab_active.png' }],
    hollow: [10, 10, 10, 10],
    tune: 'brightness(2.2) saturate(1.05)',
    wash: SMOLDER,
    grain: 0,
  },
  // ── 계기와 설정 ──
  'frame.gauge': { from: [{ file: 'bar_frame.png' }], tune: LIT, grain: 0 },
  'frame.boss': { from: [{ file: 'boss_bar_frame.png' }], tune: LIT, grain: 0 },
  'frame.groove': { from: [{ file: 'input_normal.svg' }], hollow: [7, 7, 7, 7] },
  'frame.track': { from: [{ file: 'slider_track.svg' }] },
  'control.grabber': { from: [{ file: 'slider_grabber_normal.svg' }] },
  'control.checked': { from: [{ file: 'checkbox_checked.svg' }] },
  'control.unchecked': { from: [{ file: 'checkbox_unchecked.svg' }] },
  // ── 커서. 브라우저가 크기를 줄여 주지 않아 두 벌을 굽는다 ──
  'cursor.point': { from: [{ file: 'cursor_gauntlet.svg' }], scale: 0.5, grain: 0 },
  'cursor.point2x': { from: [{ file: 'cursor_gauntlet.svg' }], scale: 1, grain: 0 },
  'cursor.use': { from: [{ file: 'cursor_interact.svg' }], scale: 0.5, grain: 0 },
  'cursor.use2x': { from: [{ file: 'cursor_interact.svg' }], scale: 1, grain: 0 },
}

/** 주철의 결. 겹쳐 얹으면 밝은 데는 긁히고 어두운 데는 팬다 */
const GRAIN = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><filter id="g" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".09 .11" numOctaves="4" seed="9" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 .4 0 0 -.1"/><feDiffuseLighting surfaceScale="2.6" diffuseConstant=".62" lighting-color="#fff"><feDistantLight azimuth="232" elevation="55"/></feDiffuseLighting></filter><rect width="256" height="256" filter="url(#g)"/></svg>`

const args = process.argv.slice(2)
const sheetAt = args.indexOf('--sheet')
const sheet = sheetAt < 0 ? null : resolve(args.splice(sheetAt, 2)[1])
const isDry = args.includes('--dry')
const wanted = args.filter((each) => !each.startsWith('--'))
const kit = join(import.meta.dirname, 'kit')
const out = resolve(import.meta.dirname, '../../src/ui/art')

const urlOf = ({ file, swap = [] }: Piece['from'][number]): string => {
  const path = join(kit, file)
  if (file.endsWith('.png')) return `data:image/png;base64,${readFileSync(path, 'base64')}`
  let text = readFileSync(path, 'utf8')
  // 남이 만든 그림이다. 그리는 것 말고 다른 일을 하는 것은 굽지 않는다
  if (/<script|<foreignObject|<image|\bon\w+=|href=|url\(\s*["']?(?!#)/i.test(text)) {
    throw new Error(`${file}: 그림이 아닌 것이 들었다`)
  }
  for (const [old, next] of swap) {
    const changed = text.replace(old, next)
    if (changed === text) throw new Error(`${file}: 바꿀 글 ${old}이(가) 없다`)
    text = changed
  }
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`
}

const browser = await launchChrome()
try {
  const page = await browser.newPage()
  const shots: [string, string][] = []
  let bytes = 0
  for (const [name, piece] of Object.entries(PIECES)) {
    if (wanted.length > 0 && !wanted.some((each) => name.startsWith(each))) continue
    const url = await page.evaluate(
      async ({ layers, grainUrl, hollow, tune, wash, mend, scale, grain }) => {
        const load = async (src: string) => {
          const image = new Image()
          image.src = src
          await image.decode()
          return image
        }
        const images = await Promise.all(layers.map(load))
        const wide = images[0].naturalWidth * scale
        const high = images[0].naturalHeight * scale
        const sheetOf = () => {
          const canvas = document.createElement('canvas')
          canvas.width = wide
          canvas.height = high
          const draw = canvas.getContext('2d')
          if (!draw) throw new Error('2D를 쓸 수 없다')
          draw.imageSmoothingQuality = 'high'
          return { canvas, draw }
        }
        const { canvas, draw } = sheetOf()
        if (tune) draw.filter = tune
        for (const image of images) draw.drawImage(image, 0, 0, wide, high)
        draw.filter = 'none'
        if (mend) {
          const [x, y, w, h, source] = mend.map((each) => each * scale)
          const patch = draw.getImageData(source, y, w, h)
          draw.putImageData(patch, x, y)
        }
        if (grain > 0) {
          const over = sheetOf()
          const pattern = over.draw.createPattern(await load(grainUrl), 'repeat')
          if (!pattern) throw new Error('결을 깔 수 없다')
          over.draw.fillStyle = pattern
          over.draw.fillRect(0, 0, wide, high)
          over.draw.globalCompositeOperation = 'destination-in'
          over.draw.drawImage(canvas, 0, 0)
          draw.globalAlpha = grain
          draw.globalCompositeOperation = 'overlay'
          draw.drawImage(over.canvas, 0, 0)
          draw.globalAlpha = 1
          draw.globalCompositeOperation = 'source-over'
        }
        const { canvas: washed, draw: last } = sheetOf()
        last.filter = wash
        last.drawImage(canvas, 0, 0)
        last.filter = 'none'
        if (hollow) {
          const [left, top, right, bottom] = hollow.map((each) => each * scale)
          last.clearRect(left, top, wide - left - right, high - top - bottom)
        }
        return washed.toDataURL('image/webp', 0.92)
      },
      {
        layers: piece.from.map(urlOf),
        grainUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(GRAIN)}`,
        hollow: piece.hollow,
        tune: piece.tune,
        wash: piece.wash ?? WORN,
        mend: piece.mend,
        scale: piece.scale ?? 2,
        grain: piece.grain ?? 0.45,
      },
    )
    const data = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')
    if (!isDry) writeFileSync(join(out, `${name}.webp`), data)
    bytes += data.length
    shots.push([name, url])
  }
  console.log(`${shots.length}개, ${Math.round(bytes / 1024)} KB`)
  if (sheet) {
    await page.setViewportSize({ width: 1500, height: 60 })
    await page.setContent(
      `<body style="margin:12px;background:#3a3f48;color:#cfc8ba;font:12px sans-serif;display:flex;flex-wrap:wrap;gap:14px">${shots
        .map(([name, url]) => `<div><img src="${url}" style="max-width:520px"><br>${name}</div>`)
        .join('')}`,
    )
    await page.screenshot({ path: sheet, fullPage: true })
  }
} finally {
  await browser.close()
}
