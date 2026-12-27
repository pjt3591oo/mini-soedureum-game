// 가라앉은 거리의 월드. 손으로 정한 지도 하나라 처음 쓸 때 한 번 만들고 모든 회차가 함께 쓴다.
// 땅이 있어(`land`) 무리, 지점, 보스의 터의 규칙이 골짜기와 같이 돈다. 막는 것은 모두 충돌체이고 땅의 경계, 문, 둑은 없다.
import { STREET_LAYOUT } from '../../data/world/streetLayout.ts'
import { STREET_MAP } from '../../data/world/streetMap.ts'
import { collidersOf } from '../world/collide.ts'
import type { Land } from '../world/land.ts'
import { chunkAt, type PackSpawn, SPAWNS_PER_CHUNK } from '../world/packs.ts'
import { type Collider, createSimWorld, type SimWorld } from '../world/world.ts'

/** 덩이의 높이(m). 집의 지붕까지다 */
const TALL = 6
/** 마당의 매단 종 밑에 놓인 쇠 받침의 반경(m) [가설]. 떨어진 종도 이 자리에 앉아 몸이 겹치지 않는다 */
const BELL_REST = 0.95

/** 적은 차례대로 청크 안의 번호를 붙인다. 저장이 이 번호로 죽은 정예를 기억하므로 새 무리는 표의 맨 뒤에 더한다 */
function spawnsOf(): PackSpawn[] {
  const counts = new Map<number, number>()
  return (STREET_LAYOUT.handPacks ?? []).map(({ id: pack, at, members }) => {
    const chunk = chunkAt(STREET_LAYOUT, at)
    const within = counts.get(chunk) ?? 0
    counts.set(chunk, within + 1)
    return {
      ...{ id: chunk * SPAWNS_PER_CHUNK + within, chunk, x: at.x, z: at.z, region: 0 },
      ...{ place: 'road', pack, minWedges: 0, fallback: null },
      members: members.map(({ dx, dz, elite = null, ...rest }) => ({
        ...{ ...rest, elite, x: at.x + dx, z: at.z + dz },
      })),
    }
  })
}

function build(): SimWorld {
  const { area, solids, props, start, yard } = STREET_MAP
  const { size, edgeBand } = STREET_LAYOUT
  const walls = solids.map(
    ({ x, z, halfX, halfZ }): Collider => ({
      ...{ kind: 'box', x, z, halfX, halfZ, facing: 0, bottom: 0, top: TALL, gate: null },
    }),
  )
  const rests = yard.bells.map(
    ({ x, z }): Collider => ({
      ...{ kind: 'circle', x, z, halfX: BELL_REST, halfZ: BELL_REST, facing: 0 },
      ...{ bottom: 0, top: 1.6, gate: null },
    }),
  )
  const side = 2 * Math.max(area.halfX, area.halfZ) + 8
  const base = createSimWorld({
    def: { size, edgeBand, start: { x: start.x, z: start.z } },
    area: { x: area.x - side / 2, z: area.z - side / 2, size: side },
    colliders: [...walls, ...props.flatMap(collidersOf), ...rests],
  })
  const spawns = spawnsOf()
  const chunks = chunkAt(STREET_LAYOUT, { x: size - 1, z: size - 1 }) + 1
  const spawnsByChunk: number[][] = Array.from({ length: chunks }, () => [])
  spawns.forEach(({ chunk }, index) => {
    spawnsByChunk[chunk].push(index)
  })
  const cells = size * size
  const land: Land = {
    ...{ layout: STREET_LAYOUT, size, spawns, spawnsByChunk },
    // 땅이 막는 것은 없다. 벽은 충돌체가 맡는다
    ...{ blocked: new Uint8Array(cells), shore: new Uint8Array(cells) },
    clearance: new Uint8Array(cells).fill(255),
    ...{ gates: [], banks: [], heightAt: () => 0, districtAt: () => null, now: null },
  }
  return { ...base, land }
}

let world: SimWorld | null = null
export function streetWorld(): SimWorld {
  world ??= build()
  return world
}
export function streetLand(): Land {
  const { land } = streetWorld()
  if (!land) throw new Error('거리에 땅이 없다')
  return land
}
