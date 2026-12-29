// 무리에 섞는 적(02의 9.7·9.8절): 비율, 자리의 특성, 이웃한 무리의 배역, 수와 순번.
import { expect, test } from 'vitest'
import type { RegionId } from '../../shared/ids.ts'
import { distance } from '../../shared/math.ts'
import { castOf, fillOf } from './casts.ts'
import { MINORS } from './minors.ts'
import { mixEcho } from './mixins.ts'
import { VALLEY_LAYOUT } from './valleyLayout.ts'
import type { RegionDef } from './worldDef.ts'

/** 가라앉은 거리는 골짜기의 배치에 없다 */
type Local = Exclude<RegionId, 'region.sunkenStreet'>
const LOCALS: Readonly<Record<Local, readonly string[]>> = {
  'region.pondVillage': ['enemy.mudHopper', 'enemy.gaffer', 'enemy.mireLurker', 'enemy.netCaster'],
  'region.charWood': ['enemy.charHound', 'enemy.logThrower', 'enemy.stumpling', 'enemy.branchHorn'],
  'region.slagFlat': ['enemy.slagCrab', 'enemy.spewer', 'enemy.oilLeech', 'enemy.slagRoller'],
  'region.coldRidge': ['enemy.galeKite', 'enemy.frostBell', 'enemy.icicleBack', 'enemy.rimeStilt'],
  'region.greatFoundry': ['enemy.castGuard', 'enemy.sledger', 'enemy.craneHook', 'enemy.moldMaw'],
}
const REGION_IDS = Object.keys(LOCALS) as Local[]
const packs = VALLEY_LAYOUT.handPacks ?? []
const crowds = packs.filter(({ members }) => members.some(({ minor }) => minor))

function insideArea(area: RegionDef['area'], { x, z }: { x: number; z: number }): boolean {
  if ('circle' in area) return distance(area.circle, { x, z }) <= area.radius
  let inside = false
  area.polygon.forEach((a, i, all) => {
    const b = all[(i + all.length - 1) % all.length]
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside
  })
  return inside
}
/** 원으로 정한 대주조당이 먼저다 */
const regionOf = (at: { x: number; z: number }) =>
  [...VALLEY_LAYOUT.regions]
    .sort((a, b) => Number('circle' in b.area) - Number('circle' in a.area))
    .find(({ area }) => insideArea(area, at))?.id

const membersIn = (region: Local) =>
  packs.filter(({ at }) => regionOf(at) === region).flatMap((each) => each.members)

test.each(REGION_IDS)('%s: 그 지역의 네 종이 열에 예닐곱이고 다른 지역의 것은 없다', (region) => {
  const members = membersIn(region)
  expect(members.length).toBeGreaterThan(300)
  const share = (ids: readonly string[]) =>
    members.filter(({ enemy }) => ids.includes(enemy)).length / members.length
  expect(share(LOCALS[region])).toBeGreaterThanOrEqual(0.65)
  expect(share(LOCALS[region])).toBeLessThanOrEqual(0.8)
  for (const id of LOCALS[region]) expect(share([id]), id).toBeGreaterThan(0.02)
  const strangers = REGION_IDS.filter((id) => id !== region).flatMap((id) => LOCALS[id])
  expect(share(strangers)).toBe(0)
})

test('비틀쇠는 처음 손으로 놓은 온전한 것뿐이다. 졸개로는 서지 않는다', () => {
  for (const region of REGION_IDS) {
    const members = membersIn(region)
    const plain = members.filter(({ enemy }) => enemy === 'enemy.shambler')
    expect(plain.some(({ minor, mixed }) => minor || mixed)).toBe(false)
    // 그 자리는 저장의 처치 기록과 이어져 더 줄이지 못한다
    const most = region === 'region.pondVillage' ? 0.29 : 0.16
    expect(plain.length / members.length, region).toBeLessThanOrEqual(most)
  }
})

/** 그 적을 부르는 무리 */
const homesOf = (enemy: string) =>
  packs.filter(({ members }) => members.some((each) => each.enemy === enemy && each.minor))

test('자리의 특성에 맞는 적이 선다', () => {
  // 바람 구간 안의 무리에는 모두 바람연과 고드름등이 선다
  const windy = crowds.filter(({ at }) =>
    VALLEY_LAYOUT.windZones.some((polygon) => insideArea({ polygon }, at)),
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

test('가장 가까운 무리는 배역이 다르다', () => {
  for (const pack of crowds) {
    const others = crowds.filter((each) => each !== pack)
    others.sort((a, b) => distance(a.at, pack.at) - distance(b.at, pack.at))
    expect(castOf(others[0].id), `${pack.id}와 ${others[0].id}`).not.toBe(castOf(pack.id))
  }
})

test('졸개의 자리와 매질과 순번은 그대로이고 구성원만 바뀐다', () => {
  for (const { id, members } of crowds) {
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
    // 무리의 죽은 표시는 32비트다
    expect(members.length).toBeLessThanOrEqual(31)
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
