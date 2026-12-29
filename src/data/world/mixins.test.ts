// 무리에 섞는 적(02의 9.7·9.8절): 비율, 자리의 특성, 이웃한 무리의 배역, 수와 순번.
import { expect, test } from 'vitest'
import type { Medium } from '../../shared/ids.ts'
import { distance } from '../../shared/math.ts'
import { STAGE_IDS, type StageId } from '../../shared/stages.ts'
import { castOf, fillOf } from './casts.ts'
import { MINORS } from './minors.ts'
import { mixEcho } from './mixins.ts'
import { STAGE_MAPS } from './stages/index.ts'
import type { HandPackDef, RegionDef } from './worldDef.ts'

/** 스테이지의 땅에서만 서는 적. 윗동네의 거푸집 병사는 대주조당에서 내려온 것이라 여기 적지 않는다 */
const LOCALS: Readonly<Record<StageId, readonly string[]>> = {
  'stage.pond': ['enemy.mudHopper', 'enemy.gaffer', 'enemy.mireLurker', 'enemy.netCaster'],
  'stage.charWood': ['enemy.charHound', 'enemy.logThrower', 'enemy.stumpling', 'enemy.branchHorn'],
  'stage.slagFlat': ['enemy.slagCrab', 'enemy.spewer', 'enemy.oilLeech', 'enemy.slagRoller'],
  'stage.coldRidge': ['enemy.galeKite', 'enemy.frostBell', 'enemy.icicleBack', 'enemy.rimeStilt'],
  'stage.sunkenStreet': [
    ...['enemy.crucibleRat', 'enemy.sootSheet', 'enemy.sootSweep'],
    ...['enemy.lampBearer', 'enemy.wallHand'],
  ],
  'stage.greatFoundry': ['enemy.castGuard', 'enemy.sledger', 'enemy.craneHook', 'enemy.moldMaw'],
}
const FROM_FOUNDRY = ['enemy.castGuard', 'enemy.sledger']
const packsIn = (id: StageId): readonly HandPackDef[] => STAGE_MAPS[id].layout.handPacks ?? []
const packs = STAGE_IDS.flatMap(packsIn)
const crowdsOf = (list: readonly HandPackDef[]) =>
  list.filter(({ members }) => members.some(({ minor }) => minor))
const crowds = crowdsOf(packs)
const membersIn = (id: StageId) => packsIn(id).flatMap(({ members }) => members)

function insideArea(area: RegionDef['area'], { x, z }: { x: number; z: number }): boolean {
  if ('circle' in area) return distance(area.circle, { x, z }) <= area.radius
  let inside = false
  area.polygon.forEach((a, i, all) => {
    const b = all[(i + all.length - 1) % all.length]
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside
  })
  return inside
}

test.each(STAGE_IDS)('%s: 그 땅의 적이 셋에 둘이 넘고 다른 땅의 것은 없다', (id) => {
  const members = membersIn(id)
  expect(members.length).toBeGreaterThan(800)
  const share = (ids: readonly string[]) =>
    members.filter(({ enemy }) => ids.includes(enemy)).length / members.length
  // 새로 놓은 떼는 거의 그 땅의 적으로 채운다
  expect(share(LOCALS[id])).toBeGreaterThanOrEqual(0.65)
  expect(share(LOCALS[id])).toBeLessThanOrEqual(0.92)
  for (const enemy of LOCALS[id]) expect(share([enemy]), enemy).toBeGreaterThan(0.02)
  const strangers = STAGE_IDS.filter((other) => other !== id)
    .flatMap((other) => LOCALS[other])
    .filter((enemy) => id !== 'stage.sunkenStreet' || !FROM_FOUNDRY.includes(enemy))
  expect(share(strangers)).toBe(0)
})

test.each([
  ['stage.pond', { water: 0.65, ash: 0.35, oil: 0 }],
  ['stage.charWood', { ash: 0.65, water: 0.35, oil: 0 }],
  ['stage.slagFlat', { oil: 0.65, ash: 0.35, water: 0 }],
  ['stage.coldRidge', { water: 0.4, oil: 0.4, ash: 0.2 }],
] as const)('%s: 쇳물의 매질이 02의 4절 표에서 6%포인트 안이다', (id, table) => {
  const members = membersIn(id)
  for (const [medium, wanted] of Object.entries(table) as [Medium, number][]) {
    const share = members.filter((each) => each.medium === medium).length / members.length
    expect(Math.abs(share - wanted), `${medium} ${share.toFixed(3)}`).toBeLessThan(0.06)
  }
})

test('비틀쇠는 처음 손으로 놓은 온전한 것뿐이다. 졸개로는 서지 않는다', () => {
  for (const id of STAGE_IDS) {
    const members = membersIn(id)
    const plain = members.filter(({ enemy }) => enemy === 'enemy.shambler')
    expect(plain.some(({ minor, mixed }) => minor || mixed)).toBe(false)
    expect(plain.length / members.length, id).toBeLessThanOrEqual(0.13)
  }
})

/** 그 적을 부르는 무리 */
const homesOf = (enemy: string) =>
  packs.filter(({ members }) => members.some((each) => each.enemy === enemy && each.minor))

test('자리의 특성에 맞는 적이 선다', () => {
  // 바람 구간 안의 무리에는 모두 바람연과 고드름등이 선다
  const { windZones } = STAGE_MAPS['stage.coldRidge'].layout
  const windy = crowdsOf(packsIn('stage.coldRidge')).filter(({ at }) =>
    windZones.some((polygon) => insideArea({ polygon }, at)),
  )
  expect(windy.length).toBeGreaterThan(5)
  for (const each of windy) {
    expect(homesOf('enemy.galeKite'), each.id).toContain(each)
    expect(homesOf('enemy.icicleBack'), each.id).toContain(each)
  }
  const at = (id: string) => crowds.find((each) => each.id === id)
  // 가마 마당과 장작 골목, 끊긴 기름 관, 거푸집 야영지
  for (const id of ['pack.kilnYard', 'pack.kilnChest', 'pack.logAlley', 'pack.logChest']) {
    expect(homesOf('enemy.logThrower')).toContain(at(id))
    expect(homesOf('enemy.stumpling')).toContain(at(id))
  }
  for (const id of ['pack.pipeYard', 'pack.pipeChest']) {
    expect(homesOf('enemy.oilLeech')).toContain(at(id))
    expect(homesOf('enemy.spewer')).toContain(at(id))
  }
  for (const id of ['pack.frameYard', 'pack.frameChest']) {
    expect(homesOf('enemy.castGuard')).toContain(at(id))
    expect(homesOf('enemy.craneHook')).toContain(at(id))
  }
})

test('졸개가 있는 무리는 세 종류가 넘고, 첫 무리와 홀로 선 뚜껑지기는 그대로다', () => {
  for (const { id, members } of crowds) {
    expect(new Set(members.map(({ enemy }) => enemy)).size, id).toBeGreaterThanOrEqual(3)
  }
  const plain = (id: string) => packs.find((each) => each.id === id)?.members.map((m) => m.enemy)
  expect(plain('pack.pondFirst')).toEqual(['enemy.shambler', 'enemy.shambler'])
  expect(plain('pack.pondLoneLid')).toEqual(['enemy.lidbearer'])
  // 둘째 무리부터 새 적이 보인다
  expect(plain('pack.pondSecond')).toContain('enemy.mudHopper')
})

test.each(STAGE_IDS)('%s: 배역을 이름으로 정한 무리끼리는 가장 가까운 것과 배역이 다르다', (id) => {
  // `horde()`로 놓은 떼는 자리마다 배역을 바로 적어 여기에 들지 않는다
  const named = crowdsOf(packsIn(id)).filter((each) => castOf(each.id))
  for (const pack of named) {
    const others = named.filter((each) => each !== pack)
    others.sort((a, b) => distance(a.at, pack.at) - distance(b.at, pack.at))
    expect(castOf(others[0].id), `${pack.id}와 ${others[0].id}`).not.toBe(castOf(pack.id))
  }
})

test('졸개의 자리와 매질과 순번은 그대로이고 구성원만 바뀐다', () => {
  // 무리의 죽은 표시는 32비트다
  for (const { id, members } of packs) expect(members.length, id).toBeLessThanOrEqual(31)
  const old = crowds.filter(({ id }) => MINORS[id])
  expect(old.length).toBeGreaterThan(150)
  for (const { id, members } of old) {
    const minors = MINORS[id]
    const tail = members.slice(-minors.length)
    const place = ({ medium, dx, dz }: { medium: string; dx: number; dz: number }) => [
      medium,
      dx,
      dz,
    ]
    expect(tail.map(place)).toEqual(minors.map(place))
    expect(tail.every(({ minor, mixed }) => minor || mixed)).toBe(true)
    expect(members.slice(0, -minors.length).some(({ minor, mixed }) => minor || mixed)).toBe(false)
  }
  expect(fillOf({ fill: { shambler: 1, lunger: 1, needler: 1 } }, 4)).toHaveLength(4)
})

test('되울림에서는 다른 지역의 적까지 단계마다 더 섞이고, 수와 자리와 순번은 그대로다', () => {
  const strangersAt = (tier: number) => {
    let strangers = 0
    packs.forEach(({ members }, id) => {
      const base = members.map((each) => ({ ...each, elite: each.elite ?? null }))
      const roster = mixEcho(id, base, tier)
      expect(roster.map(({ dx, dz }) => [dx, dz])).toEqual(base.map(({ dx, dz }) => [dx, dz]))
      expect(mixEcho(id, base, tier)).toEqual(roster)
      // 졸개가 아니던 적은 바뀌지 않는다
      base.forEach((each, i) => {
        if (!each.minor) expect(roster[i]).toEqual(each)
      })
      const known = new Set(base.map(({ enemy }) => enemy))
      strangers += roster.filter(({ enemy }) => !known.has(enemy)).length
    })
    return strangers
  }
  expect(strangersAt(1)).toBeGreaterThan(300)
  expect(strangersAt(4)).toBeGreaterThan(strangersAt(1))
  expect(strangersAt(8)).toBeGreaterThan(strangersAt(4))
})
