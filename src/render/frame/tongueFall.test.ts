import { expect, test } from 'vitest'
import { createAct } from '../actors/motion.ts'
import { createTongueCue, isTongueInside, TONGUE_DROP } from '../actors/rigs/bellTongue.ts'
import type { RenderView } from '../types.ts'
import { createTongueFall, FALL } from './tongueFall.ts'

const hang = { x: 512, z: 466 }
const viewAt = (tick: number, tongue: object, z = hang.z, gen = 1) =>
  ({
    time: { tick, worldTickAge: 0, worldTickSpan: 1 },
    enemies: [{ alive: true, gen, id: 'boss.bellTongue', x: 512, z, motion: 'idle' }],
    boss: {
      phase: 0,
      tongue: { stage: 'still', stage01: 0, hang, out: z - hang.z, hidden: false, ...tongue },
    },
    ending: null,
  }) as unknown as RenderView

test('1막이 끝나면 그 자리에 누웠다가 끌려가고, 다 들어가면 sim의 뷰로 돌아온다', () => {
  const fall = createTongueFall()
  const first = viewAt(0, {}, 490)
  expect(fall.stand(first)).toBe(first)
  // sim의 몸은 90틱 만에 아가리에 닿아 멈춘다
  const at = (tick: number) =>
    fall.stand(viewAt(tick, { stage: tick < 90 ? 'withdraw' : 'still', hidden: true }))
  const spots = []
  for (let tick = 1; tick <= FALL.lie + FALL.drag; tick++) {
    const { enemies, boss } = at(tick)
    expect(enemies[0].motion).toBe(TONGUE_DROP)
    expect(isTongueInside(boss?.tongue)).toBe(false)
    spots.push(enemies[0].z)
  }
  expect(spots[FALL.lie - 1]).toBe(490)
  expect(spots.at(-1)).toBeLessThan(hang.z + 1)
  spots.reduce((last, z) => {
    expect(z).toBeLessThanOrEqual(last)
    return z
  })
  const after = viewAt(FALL.lie + FALL.drag + 1, { hidden: true })
  expect(fall.stand(after)).toBe(after)
})

test('2막부터 다시 하는 싸움에는 장면이 없고, 추가 나오면 바로 비킨다', () => {
  const again = createTongueFall()
  const inside = viewAt(5, { hidden: true })
  expect(again.stand(inside)).toBe(inside)

  const fall = createTongueFall()
  fall.stand(viewAt(0, {}, 490))
  expect(fall.stand(viewAt(1, { stage: 'withdraw', hidden: true })).enemies[0].motion).toBe(
    TONGUE_DROP,
  )
  const swing = viewAt(2, { stage: 'windup', hidden: true })
  expect(fall.stand(swing)).toBe(swing)
})

test('싸움이 다시 열리기 전에도 숨은 혀는 종 안에 있다', () => {
  const cue = createTongueCue({ x: 512, z: 460 })
  const act = createAct()
  const enemy = { alive: true, id: 'boss.bellTongue', hidden: true }
  cue.cue({ boss: null, enemies: [enemy] })
  cue.steer(act, hang.x, hang.z, 0, 0, true)
  expect(act.hoist).toBe(1)
  cue.cue({ boss: null, enemies: [{ ...enemy, hidden: false }] })
  cue.steer(act, hang.x, hang.z, 0, 0, true)
  expect(act.hoist).toBe(0)
})
