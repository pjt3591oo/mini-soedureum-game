// 월드 생성기와 검증기의 시험(06의 18.5절). 시험용 월드만 쓴다. 게임의 배치는 M2에서 `WORLD_LAYOUT`으로 더한다.
import { beforeAll, describe, expect, test } from 'vitest'
import type { WorldLayout } from '../../src/data/world/worldDef.ts'
import { createRecordedSim, playReplay } from '../../src/sim/replay.ts'
import { type GeneratedWorld, generateWorld } from '../../src/sim/world/generate.ts'
import { BLOCK, type Terrains, WALK_SLOPE } from '../../src/sim/world/ground.ts'
import { flood, UNREACHED } from '../../src/sim/world/reach.ts'
import {
  createFixture,
  type EditableLayout,
  FIXTURE_REACH,
  FIXTURE_TERRAINS,
} from './worldFixture.ts'
import {
  checkReferences,
  checkWorld,
  countWorld,
  hashWorld,
  progressStates,
  RULE_IDS,
  type RuleId,
  reachKey,
  reachTable,
  validateWorld,
  type WorldCheckOptions,
  type WorldProblem,
} from './worldRules.ts'

const terrains = FIXTURE_TERRAINS
const seen = (layout: EditableLayout, options: Partial<WorldCheckOptions> = {}) =>
  validateWorld(layout as WorldLayout, { terrains, reach: FIXTURE_REACH, ...options }).problems

const poi = (layout: EditableLayout, id: string) => {
  const found = layout.pois.find((each) => each.id === id)
  if (!found) throw new Error(`시험용 월드에 ${id}가 없다`)
  return found
}
const region = (layout: EditableLayout, id: string) => {
  const found = layout.regions.find((each) => each.id === id)
  if (!found) throw new Error(`시험용 월드에 ${id}가 없다`)
  return found
}

let world: GeneratedWorld
beforeAll(() => {
  world = generateWorld(createFixture() as WorldLayout, { terrains })
})

describe('시험용 월드', () => {
  test('모든 규칙을 지킨다', () => {
    const layout = createFixture()
    const counts = Object.fromEntries(
      Object.entries(countWorld(layout as WorldLayout)).map(([name, n]) => [name, [n, n]]),
    )
    expect(seen(layout, { counts })).toEqual([])
  })

  test('진행 상태 15가지마다 닿는 POI의 수가 손으로 센 값과 같다', () => {
    const rows = reachTable(world)
    expect(rows).toHaveLength(15)
    for (const { progress, open, reached } of rows) {
      const key = reachKey(progress)
      expect([key, open, reached]).toEqual([key, FIXTURE_REACH[key], FIXTURE_REACH[key]])
    }
  })

  test('도편수가 하나면 상태는 셋이다', () => {
    const layout = createFixture()
    layout.pois = layout.pois.filter(({ id }) => !/East|North/.test(id))
    expect(progressStates(layout as WorldLayout)).toHaveLength(3)
  })
})

describe('생성기', () => {
  test('시드가 다르면 다른 월드가 나온다', () => {
    const make = (seed: number) =>
      hashWorld(generateWorld(createFixture() as WorldLayout, { terrains, seed }))
    expect(make(1)).toBe(make(1))
    expect(make(2)).not.toBe(make(1))
  })

  test('해시가 배열과 생성점의 한 값만 달라도 바뀐다', () => {
    const before = hashWorld(world)
    const [first, ...rest] = world.spawns
    expect(hashWorld({ ...world, spawns: [{ ...first, x: first.x + 1e-9 }, ...rest] })).not.toBe(
      before,
    )
    for (const key of ['heights', 'blocked', 'clearance', 'region'] as const) {
      const cells = world[key].slice()
      cells[cells.length - 1] += 1
      expect(hashWorld({ ...world, [key]: cells })).not.toBe(before)
    }
  })

  test('한 청크의 소품을 바꿔도 다른 청크의 소품은 그대로다', () => {
    const layout = createFixture()
    region(layout, 'region.charWood').scatter = []
    const other = generateWorld(layout as WorldLayout, { terrains })
    const inEast = ({ structures }: GeneratedWorld) =>
      structures.filter(({ x, z }) => x > 256 && z > 64 && z < 192)
    expect(inEast(other).length).toBeGreaterThan(0)
    expect(inEast(other)).toEqual(inEast(world))
  })

  test('여유 거리가 막힘에서 잰 값과 같다', () => {
    const { blocked, clearance, def } = world
    const isBlocked = (i: number, j: number) =>
      i < 0 || j < 0 || i >= def.size || j >= def.size || blocked[j * def.size + i] !== 0
    for (let cell = 0; cell < blocked.length; cell += 97) {
      const [i, j] = [cell % def.size, Math.floor(cell / def.size)]
      let away = 0
      const clear = (r: number) => {
        for (let k = -r; k <= r; k++) {
          if (isBlocked(i + k, j - r) || isBlocked(i + k, j + r)) return false
          if (isBlocked(i - r, j + k) || isBlocked(i + r, j + k)) return false
        }
        return true
      }
      while (clear(away)) away += 1
      expect(clearance[cell]).toBe(away)
    }
  })

  test('막힌 까닭이 모두 나오고 닫힌 문마다 막을 칸이 있다', () => {
    let all = 0
    for (const each of world.blocked) all |= each
    const { edge, slope, ground, barrier, solid, cutOff } = BLOCK
    expect(all).toBe(edge | slope | ground | barrier | solid | cutOff)
    for (const { id } of world.def.gates) expect(world.gateCells[id].length).toBeGreaterThan(0)
  })

  test('막히지 않은 칸은 모두 시작 지점에서 닿는다', () => {
    const { blocked, def } = world
    const steps = flood(blocked, def.size, def.start)
    expect(blocked.some((each, cell) => each === 0 && steps[cell] === UNREACHED)).toBe(false)
  })

  test('오를 수 있는 단과 오를 수 없는 단이 갈린다', () => {
    const step = (height: number) => {
      const layout = createFixture()
      layout.roads = []
      layout.pois = []
      layout.gates = []
      layout.barriers = []
      layout.districts = []
      for (const each of layout.regions) Object.assign(each, { terrain: 'cliff', scatter: [] })
      const cliff = { height: (x: number) => (x > 250 ? height : 0) }
      const made = generateWorld(layout as WorldLayout, { terrains: { cliff } })
      return made.blocked[266 * made.def.size + 280]
    }
    expect(WALK_SLOPE).toBeGreaterThan(0.5)
    expect(step(0.5)).toBe(0)
    expect(step(1.5)).toBe(BLOCK.cutOff)
  })

  test('sim이 이 월드에서 걷고 재생해도 같다', () => {
    const { sim, exportReplay } = createRecordedSim({ build: 'test', runSeed: 1, world })
    sim.step([{ type: 'move', dir: 2 }])
    for (let i = 1; i < 700; i++) sim.step([])
    // 동쪽으로 걸어 식은 쇠문에 막힌다
    const { x } = sim.view.player
    expect(x).toBeGreaterThan(80)
    expect(x).toBeLessThan(84)
    expect(playReplay(exportReplay(), world).finalHash).toBe(sim.hash())
  })

  test('색인이 문, 구역, 둑을 찾는다', () => {
    const { x, z } = world.def.start
    expect(world.walk.clearanceAt(x, z)).toBeGreaterThan(0)
    const near: number[] = []
    const gate = world.def.gates[0].at
    expect(world.queryColliders(gate.x, gate.z, 0.1, near)).toBe(1)
    expect(world.colliders[near[0]].gate).toBe('gate.testCold')
    expect(world.districtAt(160, 160)).toBeNull()
    expect(world.districtAt(96, 110)).toBe('district.testWest')
    expect(world.bankDepth('bank.charWood', 44, 78)).toBeCloseTo(14 * Math.cos(Math.PI / 8), 9)
    expect(world.bankDepth('bank.charWood', 80, 78)).toBeCloseTo(-22, 9)
  })
})

/** 배치를 한 군데씩 망가뜨린 것. 이름의 규칙이 반드시 걸려야 한다 */
const BROKEN: [RuleId, string, RegExp, (layout: EditableLayout) => void][] = [
  ['참조', '같은 ID', /둘 이상/, (it) => it.pois.push(structuredClone(it.pois[0]))],
  ['참조', '없는 템플릿', /템플릿 none/, (it) => Object.assign(it.pois[0], { template: 'none' })],
  ['참조', '없는 무리', /무리 pack/, (it) => Object.assign(it, { packs: it.packs.slice(1) })],
  [
    '참조',
    '점이 없는 길',
    /7번 길의 점이 0개/,
    (it) => {
      it.roads[7].points = []
    },
  ],
  [
    '참조',
    '월드 밖의 달굼 사물',
    /bellowsAnvil의 자리/,
    (it) => it.heatables.push({ kind: 'bellowsAnvil', at: { x: -500, z: 9000 } }),
  ],
  ['참조', '수가 아닌 자리', /NaN/, (it) => Object.assign(it.pois[1].at, { x: Number.NaN })],
  [
    '참조',
    '원형을 바꾸는 문 이름',
    /이름이/,
    (it) => Object.assign(it.gates[0], { id: '__proto__' }),
  ],
  [
    '참조',
    '한 도편수의 두 터',
    /도편수 boss.charMother가 둘 이상/,
    (it) => {
      poi(it, 'poi.testEastYard').boss = 'boss.charMother'
    },
  ],
  ['참조', '없는 청크', /25번 청크가 없다/, (it) => it.districts[3].chunks.push(25)],
  [
    '참조',
    '템플릿에만 있는 정예',
    /템플릿에만/,
    (it) => {
      delete poi(it, 'poi.testCamp').elite
    },
  ],
  [
    '참조',
    'POI에만 있는 정예',
    /POI에만/,
    (it) => {
      for (const each of it.templates.camp.spawns) delete each.elite
    },
  ],
  [
    '참조',
    '빈 무리 표',
    /slagFlat의 무리 비중/,
    (it) => {
      region(it, 'region.slagFlat').packTable = []
    },
  ],
  [
    '참조',
    '비중이 모두 0인 무리 표',
    /slagFlat의 무리 비중/,
    (it) => {
      const slag = region(it, 'region.slagFlat')
      slag.packTable = slag.packTable.map((each) => ({ ...each, weight: 0 }))
    },
  ],
  ['높이', '수가 아닌 높이', /NaN/, (it) => Object.assign(it.regions[0], { terrain: 'broken' })],
  [
    '지역',
    '빈틈',
    /지역이 없다/,
    (it) => {
      region(it, 'region.pondVillage').area = { polygon: [] }
    },
  ],
  [
    '지역',
    '겹침',
    /두 지역이 겹친다/,
    (it) => {
      const { area } = region(it, 'region.charWood')
      if ('polygon' in area) area.polygon[0].x += 40
    },
  ],
  [
    '지역',
    '다른 지역에 놓인 POI',
    /testCamp가/,
    (it) => {
      poi(it, 'poi.testCamp').region = 'region.charWood'
    },
  ],
  [
    '가장자리',
    '산비탈에 걸친 POI',
    /testOilVat/,
    (it) => {
      poi(it, 'poi.testOilVat').at.z = 288
    },
  ],
  ['길', '담장을 지나는 길', /7번 길.*막혔다/, (it) => it.barriers[2].gaps.pop()],
  ['길', '가파른 길', /경사가 1/, (it) => Object.assign(it.regions[0], { terrain: 'steep' })],
  [
    '도달성',
    '열려도 닿지 않는 POI',
    /testCamp에 닿지 않는다/,
    (it) => {
      const { x, z } = poi(it, 'poi.testCamp').at
      const corners = [
        [-20, -20],
        [20, -20],
        [20, 20],
        [-20, 20],
      ]
      const polygon = corners.map(([dx, dz]) => ({ x: x + dx, z: z + dz }))
      it.barriers.push({ polygon, width: 3, gaps: [] })
    },
  ],
  [
    '도달성',
    '닫혀도 닿는 터',
    /Yard에 닿으면 안 되는데/,
    (it) => {
      const { yard } = it.templates
      yard.structures = yard.structures.slice(4)
    },
  ],
  [
    '도달성',
    '둑이 없는 굴',
    /Pit에 닿으면 안 되는데/,
    (it) => {
      it.banks[0].polygon = it.banks[0].polygon.map(({ x, z }) => ({ x: x + 4, z: z - 26 }))
    },
  ],
  [
    '도달성',
    '몸만 지나는 문 옆의 틈',
    /닫혔는데 몸이/,
    (it) => {
      it.gates[2].width = 4.4
    },
  ],
  [
    '도달성',
    '때를 잘못 적은 둑',
    /열린 POI가/,
    (it) => {
      for (const each of it.banks) each.clearsAt = 0
    },
  ],
  [
    '도달성',
    '둑과 함께 사라진 잠금',
    /열린 POI가 12곳/,
    (it) => {
      it.banks.shift()
      delete poi(it, 'poi.testWestPit').behind
    },
  ],
  [
    '도달성',
    '돌에 둘러싸인 곁종',
    /testWestBell에 닿지 않는다/,
    (it) => {
      for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6
        it.templates.bell.structures.push({
          ...{ kind: 'filler', x: 2 * Math.cos(angle), z: 2 * Math.sin(angle) },
          ...{ facing: angle + Math.PI / 2, width: 1.3, height: 1.2, depth: 0.8 },
        })
      }
    },
  ],
  ['문', '식은 쇠문이 없다', /식은 쇠문이 0개/, (it) => it.gates.splice(0, 1)],
  ['문', '쐐기문이 없다', /쐐기문이 0개/, (it) => it.gates.splice(1, 1)],
  ['문', '문이 없는 터', /testWestYard의 문이 0개/, (it) => it.gates.splice(2, 1)],
  [
    '식은 쇠문',
    '몸만 지나는 문 옆의 틈',
    /닫혔는데 몸이/,
    (it) => {
      it.gates[0].width = 4.2
    },
  ],
  [
    '식은 쇠문',
    '시작 못의 새는 담',
    /testPondBell에 닿는다/,
    (it) => it.barriers[1].gaps.push(gapAt(60, 238)),
  ],
  ['출구', '둘째 출구', /출구가 2개/, (it) => it.barriers[0].gaps.push(gapAt(250, 208))],
  [
    '레벨',
    '고정 레벨이 없는 못골',
    /pondVillage의 레벨이 공식/,
    (it) => {
      delete region(it, 'region.pondVillage').level
    },
  ],
  ['열기 관문', '먼 쐐기', /쐐기가 없다/, (it) => it.heatables.splice(0, 3)],
  [
    '열기 관문',
    '둑에 붙은 달굼 사물',
    /bank.courtyard에서/,
    (it) => Object.assign(it.heatables[0].at, { z: 184 }),
  ],
  [
    '열기 관문',
    '띠에 갇힌 쐐기',
    /wedge .*닿지 않는다\(상태 7가지 중 7\)/,
    (it) => {
      it.heatables.push({ kind: 'wedge', at: { x: 150, z: 191 } })
      const corners = [
        [146, 187],
        [154, 187],
        [154, 195],
        [146, 195],
      ]
      const polygon = corners.map(([x, z]) => ({ x, z }))
      it.barriers.push({ polygon, width: 2.5, gaps: [] })
    },
  ],
  [
    'POI 간격',
    '붙은 POI',
    /testPondBell와 poi.testOilVat/,
    (it) => {
      poi(it, 'poi.testOilVat').at.x = 180
    },
  ],
  [
    '배치 1 길에서 60 m',
    '길에서 먼 주 진행 POI',
    /testWestPit가 길에서/,
    (it) => {
      poi(it, 'poi.testWestPit').main = true
      it.roads = it.roads.filter(({ kind }) => kind !== 'outerRing')
    },
  ],
  [
    '배치 2 빈 길 30 m',
    '주 진행이 없는 길',
    /1번 길.*비었다/,
    (it) => {
      for (const each of it.pois) if (each.region === 'region.pondVillage') each.main = false
    },
  ],
  [
    '배치 3 탕도 끝의 터',
    '탕도가 닿지 않는 터',
    /testWestYard/,
    (it) => {
      it.roads[2].points[1].x = 80
    },
  ],
  [
    '배치 4 샛길 끝의 곁종',
    '짧은 샛길',
    /pondVillage/,
    (it) => {
      it.roads[6].points.pop()
    },
  ],
  [
    '배치 5 담금통의 매질',
    '그 지역에 흔한 매질',
    /매질 ash/,
    (it) => {
      poi(it, 'poi.testOilVat').medium = 'ash'
    },
  ],
  [
    '배치 5 담금통의 매질',
    '섞인 지역의 흔한 매질',
    /매질 water/,
    (it) => {
      poi(it, 'poi.testAshVat').medium = 'water'
    },
  ],
  [
    '둑',
    '얕은 데 놓인 굴',
    /testWestPit가 bank.charWood의/,
    (it) => {
      poi(it, 'poi.testWestPit').at.x = 54
    },
  ],
  [
    '둑',
    '길에 걸친 둑',
    /5번 길.*걸린다/,
    (it) => {
      it.banks[0].polygon = it.banks[0].polygon.map(({ x, z }) => ({ x: x + 38, z: z + 30 }))
    },
  ],
  [
    '바람 구간',
    '바람 속의 POI',
    /testEastPit/,
    (it) => {
      it.windZones[0] = it.banks[1].polygon
    },
  ],
  ['구역', '빠진 청크', /11번 청크의 구역이 0개/, (it) => it.districts[0].chunks.pop()],
  ['구역', '두 구역의 청크', /12번 청크의 구역이 2개/, (it) => it.districts[0].chunks.push(12)],
  [
    '구역',
    '끊긴 구역',
    /이어져 있지 않다/,
    (it) => {
      const [west, east] = it.districts
      west.chunks = [...west.chunks.filter((each) => each !== 2), 14]
      east.chunks = [...east.chunks.filter((each) => each !== 14), 2]
    },
  ],
  [
    '길가의 충돌체',
    '길에 붙은 돌',
    /길에서 2 m/,
    (it) => {
      it.templates.bell.structures[0].x = -11
    },
  ],
  [
    '길가의 충돌체',
    '끝만 길에 닿은 긴 담',
    /길에서 2 m/,
    (it) => {
      const vat = poi(it, 'poi.testOilVat')
      const wall = { kind: 'filler', x: 230 - vat.at.x, z: 170 - vat.at.z } as const
      const long = { ...wall, facing: Math.PI / 2, width: 12, height: 1.2, depth: 0.8 }
      it.templates.wall = { radius: 5, structures: [long], spawns: [] }
      vat.template = 'wall'
    },
  ],
  [
    '생성점',
    '무리가 없는 지역',
    /slagFlat에 떠도는 무리가 없다/,
    (it) => {
      region(it, 'region.slagFlat').packs = { onRoadGap: [5000, 5000], offRoadGap: [5000, 5000] }
    },
  ],
  [
    '생성점',
    '무리를 세울 수 없는 야영지',
    /testCamp의 무리가 1개/,
    (it) => {
      it.templates.camp.spawns[0].x = -8
      it.templates.camp.spawns[0].z = 3
    },
  ],
  [
    '생성점',
    '둘 자리가 모자란 정예',
    /길 위 정예가/,
    (it) => {
      const { roadElites } = region(it, 'region.charWood')
      while (roadElites.length < 12) roadElites.push({ ...roadElites[0] })
    },
  ],
]
const gapAt = (x: number, z: number) => ({ at: { x, z }, width: 14 })

/** 배치가 아니라 생성기의 결함으로만 생기는 것. 만든 월드를 고쳐서 본다 */
const TAMPERED: [
  RuleId,
  string,
  RegExp,
  (spawns: GeneratedWorld['spawns']) => GeneratedWorld['spawns'],
][] = [
  ['생성점', '겹친 번호', /번호가 겹친다/, ([a, b, ...rest]) => [a, { ...b, id: a.id }, ...rest]],
  [
    '생성점',
    '다른 청크의 번호',
    /번호의 청크/,
    ([a, ...rest]) => [{ ...a, id: a.id + 64 * 7 }, ...rest],
  ],
  ['생성점', '적이 빠진 무리', /0체뿐/, ([a, ...rest]) => [{ ...a, members: [] }, ...rest]],
  [
    '생성점',
    '벽 속의 적',
    /설 수 없는/,
    ([a, ...rest]) => [
      { ...a, members: a.members.map((each) => ({ ...each, x: 5, z: 5 })) },
      ...rest,
    ],
  ],
  [
    '생성점',
    '지역에 없는 매질',
    /없는 매질 oil/,
    (spawns) =>
      spawns.map((each) => ({
        ...each,
        members: each.members.map((member) => ({ ...member, medium: 'oil' as const })),
      })),
  ],
  [
    '생성점',
    '대신할 구성이 없는 큰 무리',
    /모자랄 때의 구성/,
    ([a, ...rest]) => [{ ...a, minWedges: 1, fallback: null }, ...rest],
  ],
  [
    '생성점',
    '정예가 빠진 야영지',
    /testCamp의 정예가 0체/,
    (spawns) =>
      spawns.map((each) => ({
        ...each,
        members: each.members.filter(({ elite }) => !elite || each.place !== 'poi.testCamp'),
      })),
  ],
  [
    '생성점',
    '길 위에서 사라진 무리',
    /5번 길.*무리가 없다/,
    (spawns) => spawns.filter(({ place }) => place !== 'road'),
  ],
  [
    '생성점',
    '바람 구간의 식힘 정예',
    /식힘 정예/,
    ([a, ...rest]) => {
      const members = a.members.map((each) => ({ ...each, elite: 'elite.chilling' as const }))
      return [{ ...a, x: 188, z: 78, members }, ...rest]
    },
  ],
  [
    '생성점',
    '못골에 나온 큰 무리',
    /나올 수 없는 pack.largeLunger/,
    (spawns) => spawns.map((each) => ({ ...each, pack: 'pack.largeLunger' as const })),
  ],
  [
    '생성점',
    '시작 지점의 무리',
    /시작 지점에 붙어/,
    (spawns) => spawns.map((each) => (each.place === 'wild' ? { ...each, x: 62, z: 262 } : each)),
  ],
  [
    '생성점',
    '한데 모인 무리',
    /너무 가깝다/,
    (spawns) => spawns.map((each) => (each.place === 'wild' ? { ...each, x: 60, z: 80 } : each)),
  ],
  [
    '생성점',
    '곁종에 붙은 무리',
    /testWestBell에 붙어/,
    (spawns) => spawns.map((each) => (each.place === 'road' ? { ...each, x: 96, z: 119 } : each)),
  ],
  [
    '생성점',
    '무리를 두지 않는 자리의 무리',
    /두지 않는 자리/,
    (spawns) => spawns.map((each) => (each.place === 'road' ? { ...each, x: 160, z: 200 } : each)),
  ],
]

/** `validateWorld`에서 두 번째 생성을 뺀 것. 규칙마다 부르므로 시간을 아낀다 */
function checkOnce(layout: EditableLayout, each: Terrains): WorldProblem[] {
  const options = { terrains: each }
  const missing = checkReferences(layout as WorldLayout, options)
  if (missing.length > 0) return missing.map((text) => ({ rule: '참조', text }))
  return checkWorld(generateWorld(layout as WorldLayout, options), { reach: FIXTURE_REACH })
}

const linesOf = (problems: readonly WorldProblem[], rule: RuleId) =>
  problems.flatMap((each) => (each.rule === rule ? [each.text] : [])).join('\n')

describe('검증기가 망가진 월드를 잡는다', () => {
  const broken: Terrains = {
    ...terrains,
    broken: { height: () => Number.NaN },
    steep: { height: (x) => 2 * x },
  }

  test.each(BROKEN)('%s: %s', (rule, _, wanted, damage) => {
    const layout = createFixture()
    damage(layout)
    const problems = checkOnce(layout, broken)
    expect(linesOf(problems, rule)).toMatch(wanted)
  })

  test.each(TAMPERED)('%s: %s', (rule, _, wanted, tamper) => {
    const problems = checkWorld(
      { ...world, spawns: tamper(world.spawns) },
      { reach: FIXTURE_REACH },
    )
    expect(linesOf(problems, rule)).toMatch(wanted)
  })

  test('결정성: 부를 때마다 달라지는 지형', () => {
    let calls = 0
    const drifting: Terrains = { ...terrains, flat: { height: () => 1e-7 * calls++ } }
    const { problems } = validateWorld(createFixture() as WorldLayout, {
      terrains: drifting,
      reach: FIXTURE_REACH,
    })
    expect(problems.map((each) => each.rule)).toContain('결정성')
  })

  test('가장자리: 걸을 수 있는 산비탈', () => {
    const blocked = world.blocked.slice()
    blocked[0] = 0
    const problems = checkWorld({ ...world, blocked }, { reach: FIXTURE_REACH })
    expect(problems.map((each) => each.rule)).toContain('가장자리')
  })

  test('데이터 수량: 모자라거나 넘는 것마다 한 줄', () => {
    const problems = seen(createFixture(), {
      counts: { poi: [15, 40], bank: [0, 2], camp: [1, 8] },
    })
    expect(problems.map((each) => each.rule)).toEqual(['데이터 수량', '데이터 수량'])
  })

  test('규칙마다 망가뜨린 월드가 하나 이상 있다', () => {
    const covered = new Set<string>([...BROKEN, ...TAMPERED].map(([rule]) => rule))
    for (const each of ['결정성', '데이터 수량']) covered.add(each)
    expect(RULE_IDS.filter((rule) => !covered.has(rule))).toEqual([])
  })
})
