import { expect, test } from 'vitest'
import { BOSS_ATTACKS, BOSSES } from '../../data/bosses.ts'
import { GREAT_BELLOWS } from '../../data/greatBellows.ts'
import type { SimView } from '../../sim/view.ts'
import { type Act, createAct } from './motion.ts'
import { createBellowsCue, FILL, NOZZLE } from './rigs/greatBellows.ts'
import { createPose, createVisual } from './rigs.ts'
import { BONE_INDEX, BONE_STRIDE, BONES, solveSkeleton } from './skeleton.ts'

const visual = createVisual('boss.greatBellows')
const { windupTicks } = BOSS_ATTACKS['attack.coldBlast']
const { blowTicks, stillTicks, pressAt } = GREAT_BELLOWS
const PRESS = BOSS_ATTACKS['attack.bellowsPress']

/** 자세를 풀어 주름이 펴진 정도, 균열의 세기, 주먹의 높이, 주둥이가 보는 쪽을 잰다 */
function read(motion: string, tick: number, ticks: number, more: Partial<Act> = {}) {
  const pose = createPose()
  const bones = new Float32Array(BONES.length * BONE_STRIDE)
  visual.pose({ ...createAct(motion, tick, ticks), ...more }, pose)
  solveSkeleton(visual.frame, pose, bones)
  const at = (bone: (typeof BONES)[number]) => BONE_INDEX[bone] * BONE_STRIDE
  const nozzle = at('head')
  return {
    fill: pose[FILL],
    crack: visual.crack?.(pose) ?? 0,
    fist: (bones[at('handR') + 10] + bones[at('handL') + 10]) / 2,
    aim: Math.atan2(bones[nozzle + 2], bones[nozzle]),
  }
}
const blow = (tick: number, more: Partial<Act> = {}) =>
  read('attack.coldBlast.strike', tick, blowTicks, more)

test('주름은 바람의 앞에서 다 펴지고, 부는 동안 남은 바람만큼 접힌다', () => {
  expect(read('idle', 0, 0).fill).toBeLessThan(0.12)
  expect(read('attack.coldBlast.windup', windupTicks - 2, windupTicks).fill).toBeGreaterThan(0.95)
  const fills = [0, 0.25, 0.5, 0.75, 1].map((done) => blow(done * (blowTicks - 1)).fill)
  expect(fills[0]).toBeGreaterThan(0.95)
  for (let i = 1; i < fills.length; i++) expect(fills[i - 1] - fills[i]).toBeGreaterThan(0.12)
  expect(fills[4]).toBeLessThan(0.12)
})

test('담글 수 있을 때만 균열이 달아 있다', () => {
  expect(blow(20).crack).toBeLessThan(0.05)
  expect(read('idle', 0, 0).crack).toBeGreaterThan(0.7)
  expect(read('groggy', 120, 300).crack).toBeGreaterThan(0.7)
})

test('돌풍의 앞에서 다시 펴진다', () => {
  expect(blow(blowTicks - 10, { gust: 1 }).fill).toBeGreaterThan(0.95)
})

test('바람이 멎은 뒤에는 접힌 채이고, 주름 찍기의 앞에서 통째로 들린다', () => {
  const wait = pressAt - PRESS.windupTicks
  const rest = read('attack.coldBlast.recover', wait / 2, wait)
  expect(rest.fill).toBeLessThan(0.12)
  const raised = read('attack.bellowsPress.windup', PRESS.windupTicks - 6, PRESS.windupTicks)
  const slammed = read('attack.bellowsPress.strike', PRESS.strikeTicks, stillTicks - pressAt)
  expect(raised.fist - slammed.fist).toBeGreaterThan(0.8)
})

test('주둥이는 뷰의 방향을 따라 몸과 따로 돈다', () => {
  const cue = createBellowsCue()
  const act = createAct('idle', 0, 0)
  const facing = Math.PI / 2
  const view = (toward: number, hazards: unknown[] = []) =>
    ({ boss: { bellows: { nozzle: { facing: toward } } }, hazards }) as unknown as SimView
  cue.cue(view(facing + 0.6))
  cue.steer(act, facing, 10, true)
  expect(act.aim).toBeCloseTo(0.6)
  expect(read('idle', 0, 0, { aim: 0.6 }).aim).toBeCloseTo(0.6, 1)
  // 돌풍은 예고가 차는 만큼 들이켜고, 예고가 사라지면 곧 꺼진다
  const gust = { alive: true, attack: 'attack.gust', elapsed: 59, total: 60 }
  cue.cue(view(facing, [gust]))
  cue.steer(act, facing, 11, false)
  expect(act.gust).toBeCloseTo(1)
  cue.cue(view(facing))
  cue.steer(act, facing, 22, false)
  expect(act.gust).toBe(0)
})

test('외피판은 표의 수만큼 있고, 주둥이의 끝은 바람이 나오는 자리다', () => {
  const plates = visual.parts.flatMap(({ plate }) => plate ?? [])
  expect(plates).toEqual(Array.from({ length: BOSSES['boss.greatBellows'].plates }, (_, i) => i))
  expect(Math.abs(NOZZLE.x + NOZZLE.reach - GREAT_BELLOWS.nozzle)).toBeLessThan(0.3)
})
