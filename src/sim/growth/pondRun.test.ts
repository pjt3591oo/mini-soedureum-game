// 못골 한 번의 성장. 배치에 놓인 무리와 졸개, 제단의 파도, 지점으로 셈한다. 몰아치기의 덤은 넣지 않는다.
import { expect, test } from 'vitest'
import { isElite, MINOR, type ReadyEnemyId } from '../../data/enemies.ts'
import { POND_LEVELS } from '../../data/levels.ts'
import { POND_PACKS } from '../../data/world/pondPacks.ts'
import { VALLEY_LAYOUT } from '../../data/world/valleyLayout.ts'
import { createLootRng, createRng, nextInt } from '../../shared/rng.ts'
import { gainXp, type LevelState } from './level.ts'
import { rewardKill, rollDrops, siteXp } from './loot.ts'

/** 제단의 파도(02의 8.3절): 비틀쇠 10, 뚜껑지기 2, 튐쇠 1 */
const WAVES: readonly ReadyEnemyId[] = [
  ...Array.from({ length: 10 }, () => 'enemy.shambler' as const),
  ...(['enemy.lidbearer', 'enemy.lidbearer', 'enemy.lunger'] as const),
]

/** 손으로 놓은 길 위의 무리. 졸개까지 든다 */
const membersOf = (keep: (id: string) => boolean) => {
  const ids = POND_PACKS.map(({ id }) => id).filter(keep)
  return (VALLEY_LAYOUT.handPacks ?? [])
    .filter(({ id }) => ids.includes(id))
    .flatMap(({ members }) => members)
}

function runPond(seed: number, met: ReturnType<typeof membersOf>, bells: number) {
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
  for (const id of WAVES) kill(id, false)
  for (const site of [
    ...Array.from({ length: bells }, () => 'sideBell' as const),
    'chest',
    'altar',
  ] as const) {
    state = gainXp(state, siteXp(site, POND_LEVELS.sites))
  }
  items += rollDrops(loot, 'chest', POND_LEVELS.chest).length
  return { ...state, items }
}
const SEEDS = Array.from({ length: 2000 }, (_, seed) => seed)

test('길 위의 무리를 다 잡으면 쐐기문에서 레벨 3이다', () => {
  const met = membersOf(() => true)
  const runs = SEEDS.map((seed) => runPond(seed, met, 2))
  expect(new Set(runs.map(({ level }) => level))).toEqual(new Set([3]))
})

test('장비는 확정 7점에 일반 적의 몫이 더해진다', () => {
  const met = membersOf(() => true)
  const runs = SEEDS.map((seed) => runPond(seed, met, 2).items)
  expect(met.filter(({ elite }) => elite)).toHaveLength(1)
  expect(Math.min(...runs)).toBeGreaterThanOrEqual(7)
  // 졸개는 넷에 하나꼴이다
  const whole = met.filter(({ minor, elite }) => !minor && !elite).length + WAVES.length
  const few = met.filter(({ minor }) => minor).length / MINOR.rewardOneIn
  const mean = runs.reduce((sum, each) => sum + each, 0) / runs.length
  expect(Math.abs(mean - (7 + (whole + few) * 0.11))).toBeLessThan(0.3)
})

test('곁길의 무리와 잔교 종을 지나쳐도 쐐기문 앞에서 레벨 3이다', () => {
  // 쐐기문 종은 아직 울리지 않았다
  const met = membersOf((id) => !id.startsWith('pack.pondPath'))
  for (const seed of SEEDS) expect(runPond(seed, met, 1).level, `시드 ${seed}`).toBe(3)
})
