// 대주조당 안뜰을 render가 받는 모양으로 꾸민다(02의 4.5절, 04의 9.3절): 종으로 모이는 판석과 쇳물 줄기의 자료, 담장 너머에
// 남은 주조 성당의 뼈대. 여기서 더하는 것은 모두 그림이다. 막는 자리와 규칙은 바꾸지 않는다.
import { CASTING_RUNS, GREAT_BELL } from '../data/world/courtyardTerrain.ts'
import { CHANNEL } from '../data/world/stages/greatFoundryTerrain.ts'
import { moduleAt, type Structure } from '../data/world/structures.ts'
import { FOUNDRY_CENTER, WALL_RADIUS } from '../data/world/valleyTerrain.ts'
import type { WorldLayout } from '../data/world/worldDef.ts'
import type { FixedLight } from '../render/build/bake.ts'
import type { FoundryFloor } from '../render/build/foundryFloor.ts'
import { hash } from '../shared/hash.ts'
import type { Vec2 } from '../shared/types.ts'
import type { PlacedStructure } from '../sim/world/place.ts'

/** 배치에 먼동종이 없으면 안뜰도 없다 */
export const foundryFloor = ({ pois, regions }: WorldLayout): FoundryFloor | undefined =>
  pois.some(({ id }) => id === 'poi.greatBell')
    ? {
        yard: { ...FOUNDRY_CENTER, radius: WALL_RADIUS },
        bell: { x: GREAT_BELL.x, z: GREAT_BELL.z },
        runs: CASTING_RUNS,
        // 땅 전체가 주조 도시인 마지막 스테이지
        ...(regions.some(({ terrain }) => terrain === 'foundryCity') && {
          channel: CHANNEL.map(([x, z]) => ({ x, z })),
        }),
      }
    : undefined

/** 주조 도시에서 꺼지지 않은 불. 바닥에서 잰 높이, 닿는 반경, 앞으로 내놓은 거리(m)다 */
const EMBERS: Partial<
  Record<Structure['kind'], { state: string; height: number; radius: number; front: number }>
> = {
  blastFurnace: { state: 'lit', height: 2.2, radius: 9, front: 4.6 },
  crucible: { state: 'hot', height: 3, radius: 6.5, front: 0 },
  meltVat: { state: 'hot', height: 2, radius: 8, front: 0 },
  meltRun: { state: 'hot', height: 1, radius: 4.5, front: 0 },
}

export const cityGlows = (
  def: WorldLayout,
  structures: readonly PlacedStructure[],
): FixedLight[] =>
  foundryFloor(def)?.channel
    ? structures.flatMap(({ kind, state, x, y, z, facing }) => {
        const ember = EMBERS[kind]
        if (!ember || ember.state !== state) return []
        const { height, radius, front } = ember
        return [
          {
            ...{ x: x - front * Math.sin(facing), z: z + front * Math.cos(facing) },
            ...{ y: y + height, radius },
          },
        ]
      })
    : []

interface Terrain {
  size: number
  blocked: Uint8Array
  heightAt: (x: number, z: number) => number
}

/** 담장을 따라 칸을 나눈 수 */
const BAYS = 40
/** 담장의 막힌 띠의 한가운데가 담장의 선에서 나온 거리(m) */
const OUT = -0.8
/** 화면의 위쪽(북동)을 보는 정도가 이보다 큰 칸에만 세운다. 나머지는 싸움을 가린다 */
const UPWARD = 0.22
/** 담장 너머의 무리가 이보다 가까우면 그 칸을 비운다(m). 5 m 벽은 화면에서 뒤의 4 m를 가린다 */
const PACK_ROOM = 9

/**
 * 담장 위에 남은 성당의 벽과 버팀벽과 굴뚝. 칸마다 모양을 바꾸고 몇 칸은 비워 간격이 고르지 않다.
 * 담장의 막힌 띠 안에만 서고, 안뜰에서 보아 화면의 위쪽에만 두므로 안의 싸움을 가리지 않는다
 */
export function cathedralRuins(
  def: WorldLayout,
  { size, blocked, heightAt }: Terrain,
  packs: readonly Readonly<Vec2>[],
): PlacedStructure[] {
  if (!foundryFloor(def)) return []
  /** 구조물의 바닥이 걷는 땅에 걸치지 않는가 */
  const isClear = ({ x, z, facing, width, depth }: Structure) => {
    const [c, s] = [Math.cos(facing), Math.sin(facing)]
    return [-0.5, 0, 0.5].every((i) =>
      [-0.5, 0, 0.5].every((j) => {
        const [u, v] = [i * width, j * depth]
        const cell = [z + u * s + v * c, x + u * c - v * s].map(Math.floor)
        return blocked[cell[0] * size + cell[1]] !== 0
      }),
    )
  }
  const found: Structure[] = []
  for (let bay = 0; bay < BAYS; bay++) {
    const chance = (salt: number) => (hash('cathedral', bay, salt) % 4096) / 4096
    const spot = (turn: number, out: number) => {
      const angle = ((bay + turn) / BAYS) * 2 * Math.PI
      const away = WALL_RADIUS + out
      return {
        x: Math.round((FOUNDRY_CENTER.x + away * Math.cos(angle)) * 100) / 100,
        z: Math.round((FOUNDRY_CENTER.z + away * Math.sin(angle)) * 100) / 100,
      }
    }
    const angle = ((bay + 0.5) / BAYS) * 2 * Math.PI
    if ((Math.cos(angle) - Math.sin(angle)) * Math.SQRT1_2 < UPWARD) continue
    const at = spot(0.5, OUT)
    if (packs.some(({ x, z }) => Math.hypot(x - at.x, z - at.z) < PACK_ROOM && !isInYard(x, z))) {
      continue
    }
    // 폭이 담장을 따라 눕고 앞면(+z)이 안을 본다
    const inside = angle + Math.PI / 2
    const kind = chance(1)
    const [left, right] = [spot(0.36, OUT), spot(0.64, OUT)]
    if (kind < 0.4) {
      // 나란한 뾰족창 두 칸과 창 너머로 늘어진 사슬
      found.push(moduleAt('lancetWall', left, inside), moduleAt('lancetWall', right, inside))
      if (chance(2) < 0.6) found.push(moduleAt('hangingChain', spot(0.5, OUT - 0.5), inside))
    } else if (kind < 0.55) {
      found.push(moduleAt('lancetWall', left, inside), moduleAt('brokenWallEnd', right, inside))
    } else if (kind < 0.7) found.push(moduleAt('plainWall', at, inside))
    else if (kind < 0.85) found.push(moduleAt('chimney', spot(0.4 + 0.2 * chance(3), OUT), 0))
    // 칸과 칸 사이를 받치는 버팀벽
    if (chance(4) < 0.7) found.push(moduleAt('buttress', spot(0.02, OUT), inside))
  }
  return found.filter(isClear).map((each) => ({ ...each, y: heightAt(each.x, each.z) }))
}

const isInYard = (x: number, z: number) =>
  Math.hypot(x - FOUNDRY_CENTER.x, z - FOUNDRY_CENTER.z) < WALL_RADIUS
