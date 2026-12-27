// 무리에 섞는 적(02의 9.7·9.8절): 비율, 이웃한 무리의 배역, 수와 순번.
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
  'region.pondVillage': ['enemy.mudHopper', 'enemy.gaffer'],
  'region.charWood': ['enemy.charHound', 'enemy.logThrower'],
  'region.slagFlat': ['enemy.slagCrab', 'enemy.spewer'],
  'region.coldRidge': ['enemy.galeKite', 'enemy.frostBell'],
  'region.greatFoundry': ['enemy.castGuard', 'enemy.sledger'],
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

test.each(REGION_IDS)(
  '%s: 비틀쇠가 넷의 하나를 넘지 않고 그 지역의 두 종이 가장 많다',
  (region) => {
    const members = packs
      .filter(({ at }) => regionOf(at) === region)
      .flatMap((each) => each.members)
    expect(members.length).toBeGreaterThan(300)
    const share = (ids: readonly string[]) =>
      members.filter(({ enemy }) => ids.includes(enemy)).length / members.length
    // 못골에는 처음 배우는 무리가 있다
    expect(share(['enemy.shambler'])).toBeLessThanOrEqual(
      region === 'region.pondVillage' ? 0.35 : 0.25,
    )
    expect(share(LOCALS[region])).toBeGreaterThanOrEqual(0.4)
    expect(share(LOCALS[region])).toBeLessThanOrEqual(0.55)
  },
)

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
