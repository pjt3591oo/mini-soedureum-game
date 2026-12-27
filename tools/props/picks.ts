// 묶음에서 고른 모형과 굽는 법. `faces`는 줄인 뒤의 삼각형 수, `crumbs`는 버리는 부스러기의 크기(m)다.
import type { Color } from './gltf.ts'

/** 게임의 재료 이름(src/render/build/pondKit.ts의 Material)과, 묶음에서 그 재료로 볼 색(sRGB 0~1) */
type Look = readonly [role: string, r: number, g: number, b: number]
export interface Pick {
  file: string
  faces: number
  crumbs?: number
  /** glTF 재질의 이름 → 재료. 없으면 `WHOLE`을 따르고, 목록이면 색이 가까운 것을 고른다 */
  looks?: Readonly<Record<string, string | readonly Look[]>>
  /** 두께가 없어 뒷면도 그려야 하는 재료 */
  thin?: string
}

export const WHOLE: Readonly<Record<string, string>> = {
  MI_Trim_Furniture: 'wood',
  MI_Trim_Metal: 'iron',
  MI_Trim_Cloth: 'sack',
  MI_Trim_Props: 'wood',
  MI_Trim_Metal_Vertex: 'brass',
  MI_Banner: 'dyed',
  MI_Page_Empty: 'linen',
}

const BLADE: readonly Look[] = [
  ['iron', 0.5, 0.36, 0.17],
  ['iron', 0.67, 0.4, 0.17],
  ['iron', 0.5, 0.33, 0],
  ['brass', 0.45, 0.14, 0],
  ['hide', 0.17, 0, 0],
  ['hide', 0.33, 0.17, 0.12],
]
const TOOL: readonly Look[] = [
  ['wood', 0.33, 0.3, 0.17],
  ['wood', 0.33, 0.17, 0.12],
  ['iron', 0.6, 0.36, 0.1],
]
/** 병의 마개는 밝은 갈색이다 */
const corked = (role: string): Record<string, readonly Look[]> => ({
  MI_Trim_Props_Vertex: [
    [role, 0.17, 0.12, 0.12],
    [role, 0.17, 0.3, 0.17],
    [role, 0.17, 0.17, 0.25],
    ['wood', 0.4, 0.25, 0.1],
  ],
})
const all = (role: string) => ({ MI_Trim_Props_Vertex: role })

export const PICKS = {
  anvil: { file: 'Anvil', faces: 300 },
  barrel: { file: 'Barrel', faces: 330, crumbs: 0.06 },
  barrelApples: {
    file: 'Barrel_Apples',
    faces: 620,
    crumbs: 0.06,
    looks: all('clay'),
  },
  cask: { file: 'Barrel_Holder', faces: 760, crumbs: 0.12 },
  crate: { file: 'Crate_Wooden', faces: 330, crumbs: 0.08 },
  tray: { file: 'FarmCrate_Empty', faces: 330, crumbs: 0.08 },
  trayApples: { file: 'FarmCrate_Apple', faces: 640, crumbs: 0.05, looks: all('clay') },
  bucket: { file: 'Bucket_Wooden_1', faces: 210, crumbs: 0.04 },
  bucketIron: { file: 'Bucket_Metal', faces: 400 },
  workbench: { file: 'Workbench', faces: 480, crumbs: 0.07 },
  drawers: { file: 'Workbench_Drawers', faces: 70, crumbs: 0.05 },
  whetstone: { file: 'Whetstone', faces: 520, crumbs: 0.07, looks: all('stone') },
  weaponStand: { file: 'WeaponStand', faces: 420, crumbs: 0.1 },
  sword: { file: 'Sword_Bronze', faces: 130, looks: { MI_Trim_Props_Vertex: BLADE } },
  axe: { file: 'Axe_Bronze', faces: 130, looks: { MI_Trim_Props_Vertex: TOOL } },
  pickaxe: { file: 'Pickaxe_Bronze', faces: 130, looks: { MI_Trim_Props_Vertex: TOOL } },
  shield: {
    file: 'Shield_Wooden',
    faces: 230,
    crumbs: 0.05,
    looks: { MI_Trim_Metal_Vertex: 'iron', MI_Trim_Props: 'hide' },
  },
  cauldron: { file: 'Cauldron', faces: 360 },
  chain: { file: 'Chain_Coil', faces: 1400 },
  rope: { file: 'Rope_1', faces: 420, looks: { MI_Trim_Furniture: 'sack' } },
  ropeLoose: { file: 'Rope_2', faces: 380, looks: { MI_Trim_Furniture: 'sack' } },
  bag: { file: 'Bag', faces: 230 },
  pouch: { file: 'Pouch_Large', faces: 110, looks: all('hide') },
  bench: { file: 'Bench', faces: 190, crumbs: 0.08 },
  pennant: { file: 'Banner_1_Cloth', faces: 70, thin: 'dyed' },
  potionRound: { file: 'Potion_1', faces: 90, looks: corked('glass') },
  potionTall: { file: 'Potion_2', faces: 90, looks: corked('dyed') },
  potionWide: { file: 'Potion_4', faces: 90, looks: corked('moss') },
  bottle: { file: 'Bottle_1', faces: 70, looks: corked('glass') },
  bottles: { file: 'SmallBottles_1', faces: 130, looks: corked('clay') },
  vaseWide: { file: 'Vase_2', faces: 130, looks: all('clay') },
  vase: { file: 'Vase_4', faces: 120, looks: all('clay') },
  books: {
    file: 'Book_Stack_1',
    faces: 100,
    looks: {
      MI_Trim_Props_Vertex: [
        ['linen', 0.33, 0.33, 0.17],
        ['hide', 0.33, 0.17, 0.12],
        ['moss', 0.17, 0.17, 0],
        ['dyed', 0.17, 0, 0],
      ],
    },
  },
  coins: { file: 'Coin_Pile_2', faces: 200 },
  mug: { file: 'Mug', faces: 80, crumbs: 0.05 },
  pot: { file: 'Pot_1_Lid', faces: 200, crumbs: 0.06 },
  chest: { file: 'Chest_Wood', faces: 460, crumbs: 0.1 },
} as const satisfies Record<string, Pick>

export function roleOf(pick: Pick, material: string, color: Color): string {
  const look = pick.looks?.[material] ?? WHOLE[material]
  if (look === undefined) throw new Error(`${pick.file}: 모르는 재질 ${material}`)
  if (typeof look === 'string') return look
  const shown = color.map(Math.sqrt)
  const away = ([, ...rgb]: Look) => Math.hypot(...rgb.map((each, i) => each - shown[i]))
  return [...look].sort((a, b) => away(a) - away(b))[0][0]
}
