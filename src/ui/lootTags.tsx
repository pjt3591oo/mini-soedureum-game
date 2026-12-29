// 바닥에 놓인 장비의 이름표. 등급의 색과 고리로 이름을 적고, 겹치면 위로 쌓는다.
// 적의 몸과 공격 예고에 걸리는 것은 그동안 감춘다. 빛기둥은 그대로 서 있어 자리를 잃지 않는다.
import { signal } from '@preact/signals'
import { ENEMIES } from '../data/enemies.ts'
import type { ItemTier } from '../data/items.ts'
import type { Shape, Vec2 } from '../shared/types.ts'
import type { SimView } from '../sim/view.ts'
import { noteCamera } from './cameraNow.ts'
import { type GearItem, itemName, type LookTier, lookOf } from './gear.ts'
import { spotOf } from './hudDetail.tsx'
import { say } from './pondStrings.ko.ts'
import { TierMark } from './tidy/tierMark.tsx'
import './lootTags.css'

/** 한꺼번에 띄우는 수. 드문 것부터 고른다 */
export const MOST = 12
/** 이름이 보이는 거리(m). 흔한 것은 바로 곁에서만 읽힌다 */
const REACH: Readonly<Record<LookTier, number>> = {
  ...{ blackIron: 0, redCopper: 4.5, brass: 14, quenchSteel: 26, set: 32, named: 32 },
}
/** 지금 낀 것보다 나은 것은 흔해도 이만큼에서 보인다 */
const BETTER_REACH = 12
/** 가방이 차서 줍지 못한 것은 흔해도 이만큼에서 보인다 */
const FULL_REACH = 3.5
const RANK: readonly LookTier[] = [
  ...(['blackIron', 'redCopper', 'brass', 'quenchSteel', 'set', 'named'] as const),
]
/** 이름표가 놓이는 높이(m) */
const ABOVE = 0.35
/** 적의 몸으로 보는 높이와 여유(m) */
const BODY = { high: 2, spare: 0.25 }
/** 예고의 둘레에 두는 여유(m) */
const WARN_SPARE = 0.4

interface Camera {
  focus: Readonly<Vec2>
  distance: number
  aspect: number
  /** 화면의 높이(CSS px)와 글의 배율 */
  height: number
  scale: number
}
/** 화면의 자리와 크기(px) */
interface Box {
  x: number
  y: number
  wide: number
  high: number
}
export interface LootTag extends Box {
  key: string
  tier: LookTier
  name: string
  /** 지금 낀 것보다 낫다 */
  better: boolean
  full: boolean
  hidden: boolean
}

/** HUD가 놓인 네 귀(px). 넓이와 높이다. 이름표가 판 밑에 반쯤 깔리지 않게 감춘다 */
const DESK = {
  top: [
    { wide: 350, high: 105 },
    { wide: 270, high: 400 },
  ],
  bottom: [
    { wide: 440, high: 185 },
    // 스킬 칸 넷과 그 위의 거르기 줄
    { wide: 270, high: 385 },
  ],
} as const
const underHud = (box: Box, width: number, height: number, scale: number) => {
  const top = Math.max(box.y - box.high, 0)
  const [left, right] = [box.x - box.wide / 2, box.x + box.wide / 2]
  const row = (corners: (typeof DESK)['top' | 'bottom'], from: number) =>
    from < corners[0].high * scale && left < corners[0].wide * scale
      ? true
      : from < corners[1].high * scale && right > width - corners[1].wide * scale
  return row(DESK.top, top) || row(DESK.bottom, height - box.y)
}

/** 뷰의 장비에는 등급뿐이다. 놓인 칸이 장비를 함께 들고 있으면 이름까지 읽는다 */
type Dropped = SimView['drops'][number] & { readonly item?: GearItem | null }

const crosses = (a: Box, b: Box) =>
  Math.abs(a.x - b.x) * 2 < a.wide + b.wide && a.y - a.high < b.y && b.y - b.high < a.y

/** 땅의 한 점이 예고의 도형에 드는가 */
export function isWarned(
  { shape, x, z, facing }: { shape: Shape | null; x: number; z: number; facing: number },
  at: Readonly<Vec2>,
): boolean {
  // 터 전체를 덮는 것은 피할 데가 없으니 모두 감춘다
  if (!shape) return true
  const [dx, dz] = [at.x - x, at.z - z]
  const far = Math.hypot(dx, dz)
  if (shape.kind === 'lane') {
    const along = dx * Math.cos(facing) + dz * Math.sin(facing)
    const side = Math.abs(dz * Math.cos(facing) - dx * Math.sin(facing))
    return (
      along > -WARN_SPARE &&
      along < shape.length + WARN_SPARE &&
      side < shape.width / 2 + WARN_SPARE
    )
  }
  return far < shape.radius + WARN_SPARE
}

/** 띄울 이름표. 아래에 놓인 것부터 자리를 잡고, 겹치는 것은 그 위로 올라간다 */
export function lootTagsOf(view: SimView, camera: Camera): LootTag[] {
  const { player, enemies, hazards } = view
  const { focus, distance, aspect, height, scale } = camera
  const line = 24 * scale
  const place = (x: number, z: number, up: number) => {
    const at = spotOf(x - focus.x, z - focus.z, up, distance, aspect)
    return { x: (at.x / 100) * height * aspect, y: (at.y / 100) * height }
  }
  const near = (view.drops as readonly Dropped[]).flatMap((drop, index) => {
    if (!drop.alive || drop.hidden) return []
    const grade: ItemTier = drop.tier === 'silver' ? 'brass' : drop.tier
    const tier: LookTier = drop.item ? lookOf(drop.item) : grade
    const far = Math.hypot(drop.x - player.x, drop.z - player.z)
    const reach = [REACH[tier], drop.full ? FULL_REACH : 0, drop.better ? BETTER_REACH : 0]
    if (far > Math.max(...reach)) return []
    const at = place(drop.x, drop.z, ABOVE)
    if (at.x < 0 || at.y < 0 || at.x > height * aspect || at.y > height) return []
    return [{ drop, tier, far, at, key: `${index}.${drop.gen}` }]
  })
  if (near.length === 0) return []
  near.sort((a, b) => RANK.indexOf(b.tier) - RANK.indexOf(a.tier) || a.far - b.far)
  const chosen = near.slice(0, MOST).sort((a, b) => b.at.y - a.at.y)

  const bodies = enemies.flatMap(({ alive, id, x, z }) => {
    if (!alive || Math.hypot(x - focus.x, z - focus.z) > 30) return []
    const radius = id in ENEMIES ? ENEMIES[id as keyof typeof ENEMIES].radius : 1.6
    const [foot, head] = [place(x, z, 0), place(x, z, BODY.high)]
    const metre = (foot.y - head.y) / BODY.high
    const wide = 2 * (radius + BODY.spare) * metre * 1.3
    return [{ x: foot.x, y: foot.y, wide, high: foot.y - head.y }]
  })
  const placed: LootTag[] = []
  for (const { drop, tier, at, key } of chosen) {
    const name = drop.item ? itemName(drop.item) : say(`tier.${tier}`)
    // 한글 한 자가 글자 크기만 하고, 양옆에 고리와 여백이 있다
    const wide = (name.length * 15 + (drop.better ? 52 : 34)) * scale
    const box: Box = { ...at, wide, high: line }
    for (let i = 0; i < placed.length; i++) {
      const under = placed[i]
      if (!crosses(box, under)) continue
      box.y = under.y - under.high
      // 올라간 자리에서 다시 견준다
      i = -1
    }
    const hidden =
      underHud(box, height * aspect, height, scale) ||
      bodies.some((body) => crosses(box, body)) ||
      hazards.some((each) => each.alive && isWarned(each, drop))
    placed.push({ ...box, key, tier, name, better: Boolean(drop.better), full: drop.full, hidden })
  }
  return placed
}

export function createLootTags() {
  const shown = signal<readonly LootTag[]>([])
  let last = ''
  return {
    /** 프레임마다 부른다. `focus`는 카메라가 보는 땅이다 */
    update(view: SimView, camera: Camera) {
      noteCamera(camera.focus, camera.distance)
      const tags = lootTagsOf(view, camera)
      // 1px보다 잘게 바뀐 것은 다시 그리지 않는다
      const text = tags
        .map(
          ({ key, x, y, hidden, full, better }) =>
            `${key}:${x.toFixed(0)}:${y.toFixed(0)}:${hidden}:${full}:${better}`,
        )
        .join()
      if (text === last) return
      last = text
      shown.value = tags
    },
    View() {
      if (shown.value.length === 0) return null
      return (
        <div class="loot-tags" aria-hidden="true">
          {[...shown.value]
            .sort((a, b) => (a.key < b.key ? -1 : 1))
            .map(({ key, x, y, tier, name, better, full, hidden }) => (
              <p
                key={key}
                class={`tier-${tier} ${hidden ? 'away' : ''} ${full ? 'full' : ''}`}
                style={{ transform: `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)` }}
              >
                <span>
                  <TierMark tier={tier} />
                  {name}
                  {better && <i class="better">▲</i>}
                </span>
              </p>
            ))}
        </div>
      )
    },
  }
}
export type LootTags = ReturnType<typeof createLootTags>
