// 스테이지의 지도마다 지켜야 하는 것. 어긋난 것을 한 줄씩 돌려준다.
import { DELVE_GATES, frontOf } from '../../src/data/delve.ts'
import { BOUNTIES } from '../../src/data/quests.ts'
import { nextStage, STAGES } from '../../src/data/stages.ts'
import { STREET_GATE } from '../../src/data/street.ts'
import { STAGE_MAPS } from '../../src/data/world/stages/index.ts'
import { distance } from '../../src/shared/math.ts'
import type { StageId } from '../../src/shared/stages.ts'
import type { Vec2 } from '../../src/shared/types.ts'
import { BELL_IDS, CHEST_IDS, POI_IDS } from '../../src/sim/save/catalog.ts'
import { distanceToCollider } from '../../src/sim/world/collide.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { distanceToLine } from '../../src/sim/world/geometry.ts'
import { standOf } from '../../src/sim/world/place.ts'
import { flood, UNREACHED } from '../../src/sim/world/reach.ts'

const SIZE = 1024
const cell = ({ x, z }: Readonly<Vec2>) => Math.floor(z) * SIZE + Math.floor(x)
const text = ({ x, z }: Readonly<Vec2>) => `(${x.toFixed(1)}, ${z.toFixed(1)})`

/** 걷는 땅의 넓이(m²). 옛 땅과 견준다 */
export function walkable(world: GeneratedWorld): number {
  const { layout } = { layout: world.def }
  const steps = flood(world.blocked, layout.size, layout.start)
  return steps.reduce((sum, each) => sum + (each === UNREACHED ? 0 : 1), 0)
}

export function checkStage(id: StageId, world: GeneratedWorld): string[] {
  const { layout, village, exit } = STAGE_MAPS[id]
  const { region, yard, boss, wedge } = STAGES[id]
  const found: string[] = []
  const bad = (what: string) => void found.push(what)
  const { pois, usables = [], handPacks = [], gates, start } = layout
  const closed = new Uint8Array(world.blocked.length)
  for (const gate of gates) {
    if (gate.opens.need !== 'cleared') continue
    for (const each of world.gateCells[gate.id]) closed[each] = 1
  }
  const all = flood(world.blocked, SIZE, start)
  const before = flood(world.blocked, SIZE, start, closed)
  const near = (steps: Int32Array, at: Readonly<Vec2>, reach: number) => {
    for (let dz = -reach; dz <= reach; dz++)
      for (let dx = -reach; dx <= reach; dx++) {
        const spot = { x: at.x + dx, z: at.z + dz }
        if (Math.hypot(dx, dz) <= reach && steps[cell(spot)] !== UNREACHED) return true
      }
    return false
  }

  // ── 지역과 지점 ──
  if (layout.regions.length !== 1 || layout.regions[0].id !== region)
    bad(`지역은 ${region} 하나여야 한다`)
  for (const poi of pois) {
    if (!POI_IDS.includes(poi.id)) bad(`${poi.id}가 저장의 목록에 없다`)
    if (poi.kind === 'sideBell' && !BELL_IDS.includes(poi.id)) bad(`${poi.id}가 곁종 목록에 없다`)
    if (poi.region !== region) bad(`${poi.id}의 지역이 ${poi.region}`)
    const stand = standOf(layout, poi)
    if (!near(before, stand, 3)) bad(`${poi.id} ${text(stand)}에 닿지 않는다(깨기 전)`)
  }
  pois.forEach((a, i) => {
    for (const b of pois.slice(i + 1))
      if (distance(a.at, b.at) < 40) bad(`${a.id}와 ${b.id}가 ${distance(a.at, b.at).toFixed(0)} m`)
  })
  const last = pois.filter(({ main }) => main).at(-1)
  // 옛 종지기의 터는 계단 아래의 거리 안에 있다. 여기서는 계단이 끝이다
  const isStreet = id === 'stage.sunkenStreet'
  const end = isStreet ? STREET_GATE : last?.at
  if (!isStreet && last?.id !== yard) bad(`main의 마지막이 ${yard}가 아니라 ${last?.id}`)
  if (!isStreet && last?.boss !== boss && id !== 'stage.greatFoundry')
    bad(`${yard}의 보스가 ${last?.boss}`)
  if (isStreet && !usables.some(({ kind }) => kind === 'street')) bad('거리로 내려가는 계단이 없다')
  if (!pois.some((each) => each.id === village.bell)) bad('마을의 곁종이 없다')
  const from = distance(start, end ?? start)
  if (from < 300) bad(`끝 보스가 시작에서 ${from.toFixed(0)} m뿐이다`)

  // ── F로 쓰는 것 ──
  for (const each of usables) {
    const isExit = each.kind === 'stageExit'
    if (!near(isExit ? all : before, each, Math.ceil(each.radius + 2)))
      bad(`${each.kind} ${each.poi} ${text(each)}에 닿지 않는다`)
    if (each.kind === 'chest' && !CHEST_IDS.includes(each.poi))
      bad(`${each.poi}가 상자 목록에 없다`)
    if (isExit && near(before, each, Math.ceil(each.radius + 2))) bad('깨기 전에 출구에 닿는다')
  }
  if ((exit !== null) !== (nextStage(id) !== null)) bad('마지막 스테이지에만 출구가 없어야 한다')
  if (exit && !usables.some(({ kind }) => kind === 'stageExit')) bad('출구를 쓰는 것이 없다')
  const sockets = layout.heatables.filter(({ kind }) => kind === 'wedge')
  if (sockets.length !== (wedge ? 1 : 0)) bad(`쐐기 자리가 ${sockets.length}개다`)
  for (const { at } of sockets) if (!near(before, at, 2)) bad('쐐기 자리에 닿지 않는다')

  // ── 마을 ──
  for (const role of ['Elder', 'Smith', 'Grocer', 'Keeper'])
    if (!village.folk.some((each) => each.id.toLowerCase().endsWith(role.toLowerCase())))
      bad(`마을에 ${role}가 없다`)
  if (!village.folk.some((each) => each.id === 'npc.peddler')) bad('마을에 보따리장수가 없다')
  for (const each of [...village.folk, village.board]) {
    const name = 'id' in each ? each.id : '의뢰판'
    if (!near(before, each, 2)) bad(`${name} ${text(each)}에게 닿지 않는다`)
    // 못지기는 마을이 아니라 처음 눈뜨는 못가에 선다
    if (name !== 'npc.guide' && distance(each, village.at) > village.far)
      bad(`${name}이 마을 밖이다`)
    if ('id' in each && world.colliders.some((one) => distanceToCollider(each, one) < 0.35))
      bad(`${name} ${text(each)}가 구조물에 끼었다`)
  }
  for (const { x, z, pack } of world.spawns)
    if (distance({ x, z }, village.at) < village.near + 25)
      bad(`${pack} ${text({ x, z })}이 마을에서 ${distance({ x, z }, village.at).toFixed(0)} m`)

  // ── 무리 ──
  const ids = handPacks.map((each) => each.id)
  ids.forEach((each, i) => {
    if (ids.indexOf(each) !== i) bad(`무리 ${each}의 이름이 겹친다`)
  })
  for (const { pack, x, z, members } of world.spawns) {
    if (members.length > 31) bad(`${pack}가 ${members.length}마리다`)
    if (distance({ x, z }, start) < 15) bad(`${pack}가 시작에 붙어 있다`)
    if (members.filter(({ elite }) => elite).length > 1) bad(`${pack}의 정예가 둘 이상이다`)
    for (const each of members)
      if (all[cell(each)] === UNREACHED) bad(`${pack}의 ${each.enemy}가 ${text(each)}에 설 수 없다`)
  }
  for (const { points, closed } of layout.roads)
    for (const spot of points)
      if (all[cell(spot)] === UNREACHED && distanceToLine(spot.x, spot.z, points, closed) < 1)
        bad(`길의 ${text(spot)}이 막혔다`)

  // ── 현상범의 자리. 옛 좌표를 그대로 쓴다 ──
  for (const each of Object.values(BOUNTIES))
    if (each.region === region && !near(before, each.at, 3))
      bad(`현상범의 자리 ${text(each.at)}에 닿지 않는다`)

  for (const gate of DELVE_GATES) {
    if (gate.region !== region) continue
    if (!near(before, frontOf(gate), 2)) bad(`굴의 입구 ${gate.id}에 닿지 않는다`)
    if (!pois.some((poi) => poi.id === gate.bell)) bad(`굴의 입구가 딸린 ${gate.bell}이 없다`)
  }

  // ── 구역 ──
  const owners = new Uint8Array(256)
  for (const { bell, chunks } of layout.districts) {
    for (const each of chunks) owners[each] += 1
    if (!pois.some((poi) => poi.id === bell)) bad(`구역의 종 ${bell}이 없다`)
  }
  const wrong = owners.findIndex((each) => each !== 1)
  if (wrong >= 0) bad(`${wrong}번 청크의 구역이 ${owners[wrong]}개다`)
  for (const { id: poi, at, district } of pois)
    if (world.districtAt(at.x, at.z) !== district) bad(`${poi}의 구역이 ${district}가 아니다`)
  return found
}
