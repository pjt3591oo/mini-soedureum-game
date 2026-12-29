// 첫 스테이지 못골 한 번의 성장. 배치에 놓인 무리와 졸개, 제단의 파도, 지점으로 셈한다. 몰아치기의 덤은 넣지 않는다.
import { expect, test } from 'vitest'
import { POND_DROPS } from '../../data/drops.ts'
import { isElite, MINOR, type ReadyEnemyId } from '../../data/enemies.ts'
import { POND_LEVELS } from '../../data/levels.ts'
import { STAGE_MAPS } from '../../data/world/stages/index.ts'
import { createLootRng, createRng, nextInt } from '../../shared/rng.ts'
import { distanceToLine } from '../world/geometry.ts'
import { gainXp, type LevelState } from './level.ts'
import { rewardKill, rollDrops, siteXp } from './loot.ts'

/** 제단의 파도(02의 8.3절): 비틀쇠 10, 뚜껑지기 2, 튐쇠 1 */
const WAVES: readonly ReadyEnemyId[] = [
  ...Array.from({ length: 10 }, () => 'enemy.shambler' as const),
  ...(['enemy.lidbearer', 'enemy.lidbearer', 'enemy.lunger'] as const),
]

const { handPacks = [], roads, usables = [] } = STAGE_MAPS['stage.pond'].layout
/** 큰길에서 `far`(m) 안의 무리. 졸개까지 든다 */
const membersOf = (far: number) =>
  handPacks
    .filter(({ at }) => distanceToLine(at.x, at.z, roads[0].points) < far)
    .flatMap(({ members }) => members)
const ON_ROAD = 18
const countOf = (kind: string) => usables.filter((each) => each.kind === kind).length

function runPond(
  seed: number,
  met: ReturnType<typeof membersOf>,
  { bells = 0, chests = 0, altar = false },
) {
  const loot = createLootRng(seed)
  const levels = createRng(seed)
  let state: LevelState = { level: 1, xp: 0 }
  let items = 0
  const kill = (id: ReadyEnemyId, elite: boolean) => {
    const common = POND_LEVELS.common[nextInt(levels, POND_LEVELS.common.length)]
    const reward = rewardKill(loot, { id, level: elite ? POND_LEVELS.elite : common, elite }, 0)
    state = gainXp(state, reward.xp)
    items += reward.items.length
  }
  for (const { enemy, elite, minor } of met) {
    if (minor && nextInt(loot, MINOR.rewardOneIn) !== 0) continue
    const id = enemy as ReadyEnemyId
    kill(id, isElite({ id, elite: elite ?? null }))
  }
  if (altar) {
    for (const id of WAVES) kill(id, false)
    state = gainXp(state, siteXp('altar', POND_LEVELS.sites))
  }
  for (let i = 0; i < bells; i++) state = gainXp(state, siteXp('sideBell', POND_LEVELS.sites))
  for (let i = 0; i < chests; i++) {
    state = gainXp(state, siteXp('chest', POND_LEVELS.sites))
    items += rollDrops(loot, 'chest', POND_LEVELS.chest).length
  }
  return { ...state, items }
}
const SEEDS = Array.from({ length: 500 }, (_, seed) => seed)

test('큰길의 무리만 잡고 곁길과 제단을 지나쳐도 굴림바퀴 앞에서 레벨 3이다', () => {
  const met = membersOf(ON_ROAD)
  const runs = SEEDS.map((seed) => runPond(seed, met, { bells: 1 }).level)
  expect(new Set(runs)).toEqual(new Set([3]))
})

test('못골을 모두 돌면 레벨 4나 5다', () => {
  const all = { bells: countOf('bell'), chests: countOf('chest'), altar: true }
  const runs = SEEDS.map((seed) => runPond(seed, membersOf(Number.POSITIVE_INFINITY), all).level)
  expect(Math.min(...runs)).toBe(4)
  expect(Math.max(...runs)).toBeLessThanOrEqual(5)
})

test('장비는 정예와 상자의 확정 몫에 일반 적의 몫이 더해진다', () => {
  const met = membersOf(ON_ROAD)
  const chests = countOf('chest')
  const runs = SEEDS.map((seed) => runPond(seed, met, { chests }).items)
  const elites = met.filter(({ elite }) => elite).length
  expect(elites).toBeGreaterThanOrEqual(3)
  const sure = elites * POND_DROPS.elite.count + chests * POND_DROPS.chest.count
  expect(Math.min(...runs)).toBeGreaterThanOrEqual(sure)
  // 졸개는 넷에 하나꼴이다
  const whole = met.filter(({ minor, elite }) => !minor && !elite).length
  const few = met.filter(({ minor }) => minor).length / MINOR.rewardOneIn
  const mean = runs.reduce((sum, each) => sum + each, 0) / runs.length
  const rate = POND_DROPS.common.chance / 100
  expect(Math.abs(mean - (sure + (whole + few) * rate))).toBeLessThan(1)
})
