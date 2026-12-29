// 새 적과 두 보스와 굴의 소리(02의 15.2절). 무엇이 어느 큐로 우는지와, 그 파형이 미리 만들어지는지를 본다.
import { expect, test } from 'vitest'
import { playVariants, SOUND_CUES, variantKey, WEIGHT_KINDS } from '../data/soundCues.ts'
import { createRng } from '../shared/rng.ts'
import type { SimEvent } from '../shared/types.ts'
import type { SimView } from '../sim/view.ts'
import { createCueMap } from './cueMap.ts'
import { delveSounds } from './delveSounds.ts'
import { renderCue } from './synth/cues.ts'
import { downmix } from './synth/dsp.ts'

const at = { x: 0, z: 0, tick: 10, facing: 0 }
const event = (type: string, more: object = {}) => ({ type, ...at, ...more }) as unknown as SimEvent
const strike = (attack: string, more: object = {}) =>
  event('attackStruck', { attack, ground: true, shape: { kind: 'circle', radius: 7 }, ...more })
const view = { player: { x: 0, z: 0, band: 'black', head: 'head.broad' } } as unknown as SimView

const EVENTS: readonly SimEvent[] = [
  event('sparkPopped', { radius: 2.6, chain: 1, hits: 2 }),
  event('urnBroken', { piece: 'enemy.sparker', pieces: [] }),
  event('cartCrashed', { ticks: 150 }),
  event('cartRammed'),
  event('bossOpened', { boss: 'boss.anvilBack', ticks: 146 }),
  event('bossOpened', { boss: 'boss.millWheel', ticks: 240 }),
  event('wheelBounced', { left: 2 }),
  event('bossShed', { boss: 'boss.millWheel', piece: 'enemy.wheelet', count: 2 }),
  strike('attack.anvilRing', { inner: 3.4 }),
  strike('delve.meltLine', { shape: { kind: 'lane', length: 20, width: 2 } }),
  strike('delve.ember'),
  ...[
    ...['mudStomp', 'gaffThrust', 'houndBite', 'logToss', 'crabSweep', 'spewCone', 'frostRing'],
    ...['lurkSweep', 'rootSlam', 'leechBite', 'hookDrop'],
    ...['netThrow', 'hornCharge', 'stiltStab', 'moldSnap'],
    ...['kiteSwoop', 'guardThrust', 'sledgeFirst', 'sledgeSecond'],
  ].map((each) => strike(`attack.${each}`)),
  strike('foe.slagPuddle'),
  ...['attack.logToss', 'attack.netThrow'].map((attack) =>
    event('logThrown', { attack, toX: 5, toZ: 5, ticks: 34 }),
  ),
  event('projectileFired', { attack: 'attack.ballRoll' }),
  ...['event.thief', 'event.siege', 'event.surge'].map((each) =>
    event('fieldEventStarted', { event: each, ticks: 600 }),
  ),
  event('fieldEventWave', { event: 'event.siege', wave: 1, count: 8 }),
  event('fieldEventEnded', { event: 'event.surge', outcome: 'won', grade: 3, kills: 90 }),
  event('fieldEventEnded', { event: 'event.siege', outcome: 'lost', grade: 0, kills: 4 }),
  event('thiefSpilled', { scrap: 4 }),
  event('cartStruck', { health01: 0.5 }),
  event('delveEntered', { gate: 'gate', depth: 1 }),
  event('delveLeft'),
  event('delveRoomStarted', { room: 0, last: true }),
  event('delveRoomCleared', { room: 0, left: 2 }),
  event('delveDoorOpened', { door: 'a' }),
  event('delveDoorShut', { door: 'a' }),
  event('delveWon', { fast: true, ticks: 900 }),
  event('delveChestOpened', { extra: false }),
]

test('새 사건이 모두 소리를 내고, 그 파형은 미리 만들어 둔 것이다', () => {
  const made = new Set(playVariants('head.broad', 'job.quencher').map(variantKey))
  for (const each of EVENTS) {
    const { plays } = createCueMap(createRng(1)).read([each], view)
    expect(plays.length, each.type).toBeGreaterThan(0)
    for (const { variant } of plays) expect(made.has(variantKey(variant)), each.type).toBe(true)
  }
})

test('이어진 터짐은 갈수록 낮고 크며 여섯에서 멎는다', () => {
  const pops = [1, 3, 7, 20].map(
    (chain) => delveSounds(event('sparkPopped', { radius: 2.6, chain, hits: 1 }))?.[0],
  )
  const rates = pops.map((each) => each?.rate ?? 1)
  expect(rates[1]).toBeLessThan(rates[0])
  expect(rates[2]).toBeLessThan(rates[1])
  expect(rates[3]).toBe(rates[2])
})

test('한 틱의 터짐 둘은 한 소리로 합쳐지고, 뒤이은 사건이 있는 판정은 따로 울지 않는다', () => {
  const pop = event('sparkPopped', { radius: 2.6, chain: 1, hits: 0 })
  expect(createCueMap(createRng(1)).read([pop, pop], view).plays).toHaveLength(1)
  for (const attack of ['attack.sparkerBurst', 'attack.anvilLeap']) {
    expect(createCueMap(createRng(1)).read([strike(attack)], view).plays).toHaveLength(0)
  }
})

test('무거운 파형은 100 Hz 아래에 힘이 있다', () => {
  for (const kind of WEIGHT_KINDS) {
    const clip = renderCue({ cue: 'cue.heavyLanding', kind })
    const wave = downmix(clip)
    // 한 극 거르개로 어림한 낮은 데의 몫
    const share = 1 - Math.exp((-2 * Math.PI * 100) / clip.rate)
    let [low, all, held] = [0, 0, 0]
    for (const value of wave) {
      held += share * (value - held)
      low += held * held
      all += value * value
    }
    expect(low / all, kind).toBeGreaterThan(0.2)
  }
  expect(SOUND_CUES['cue.heavyLanding'].takes).toBe(3)
})
