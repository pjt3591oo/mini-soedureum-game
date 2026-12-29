// 02와 03의 표를 옮긴 값이 문서의 계산 결과와 맞는지 본다.
import { expect, test } from 'vitest'
import { armorOf, armorReduction, enemyDamage, enemyHealth, playerHealth } from './balance.ts'
import { ATTACKS, ENEMIES, READY_ENEMY_IDS } from './enemies.ts'
import { HEAD_IDS, HEADS } from './heads.ts'
import { waveMembers } from './waves.ts'

test('레벨 1의 기준 수치', () => {
  expect(playerHealth(1, 1)).toBe(109)
  expect(armorReduction(armorOf(1), 1)).toBeCloseTo(1 / 6, 12)
  expect(enemyDamage(1)).toBe(13)
  expect(READY_ENEMY_IDS.map((id) => enemyHealth(ENEMIES[id].healthMul, 1))).toEqual([
    // 나방 떼의 생명은 마리 수다. 뒤의 둘은 쇠침꾼과 덩이쇠다
    ...[40, 60, 30, 0, 30, 200],
    // 부싯돌이, 불돋이, 재항아리, 무쇠 수레, 쇳조각 도둑, 작은 바퀴(03의 5.1절)
    ...[10, 36, 104, 240, 160, 120],
    // 지역마다의 스무 종. 진흙뜀이부터 큰메꾼까지, 물밑이부터 기중쇠까지, 그물꾼부터 입거푸집까지다
    ...[28, 36, 28, 34, 68, 60, 40, 24, 44, 120],
    ...[48, 72, 24, 44, 36],
    ...[32, 60, 44, 40, 48],
    // 가라앉은 거리의 다섯
    ...[24, 72, 96, 36, 28],
  ])
})

test('약공격의 주기는 33·24·18틱이고 초당 피해가 모두 25다', () => {
  const cycles = HEAD_IDS.map((id) => HEADS[id].windup + HEADS[id].strike + HEADS[id].recover)
  expect(cycles).toEqual([33, 24, 18])
  HEAD_IDS.forEach((id, i) => {
    expect((HEADS[id].lightMul * 10 * 60) / cycles[i]).toBeCloseTo(25, 12)
  })
})

test('적마다 고르는 비중의 합이 100이고 공격이 고르는 거리에서 닿는다', () => {
  for (const { attacks, radius } of Object.values(ENEMIES)) {
    // 나방 떼는 공격하지 않는다
    if (attacks.length === 0) continue
    for (const { shape, forward, pick } of attacks) {
      // 비율은 지금 거리에서 고를 수 있는 것끼리의 몫이다. 쇠침꾼의 둘은 거리가 겹치지 않는다
      const rivals = attacks.filter(({ pick: { min, max } }) => min <= pick.max && max >= pick.min)
      expect(rivals.reduce((sum, { pick: { weight } }) => sum + weight, 0)).toBe(100)
      const reach = forward + (shape.kind === 'lane' ? shape.length : shape.radius)
      expect(reach + 0.4).toBeGreaterThanOrEqual(pick.max + radius)
    }
  }
  for (const [key, { id }] of Object.entries(ATTACKS)) expect(id).toBe(key)
})

test('무리의 구성은 60·20·20을 반올림한다', () => {
  const count = (size: number, id: string) => waveMembers(size).filter((each) => each === id).length
  const split = (size: number) =>
    ['enemy.shambler', 'enemy.lidbearer', 'enemy.lunger'].map((id) => count(size, id))
  expect([4, 8, 15].map(split)).toEqual([
    [2, 1, 1],
    [4, 2, 2],
    [9, 3, 3],
  ])
})
