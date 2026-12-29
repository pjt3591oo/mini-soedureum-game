import { expect, test } from 'vitest'
import { OLD_RINGER, RINGER_ATTACKS } from '../data/oldRinger.ts'
import { playVariants, variantKey } from '../data/soundCues.ts'
import { BLESSING_IDS } from '../shared/goals.ts'
import { JOB_IDS } from '../shared/jobs.ts'
import { createRng } from '../shared/rng.ts'
import type { SimEvent } from '../shared/types.ts'
import { tollTicks } from '../sim/ai/ringerBeat.ts'
import type { SimView } from '../sim/view.ts'
import { createCueMap } from './cueMap.ts'
import { delveSounds } from './delveSounds.ts'
import { createSoundscape, placeOf } from './soundscape.ts'
import { BLESSING_SOUNDS } from './taskSounds.ts'

const view = {
  player: { x: 0, z: 0, head: 'head.broad', band: 'black', motion: 'idle' },
  run: { job: 'job.quencher' },
} as unknown as SimView
const at = { tick: 10, x: 1, z: 1 }
const made = JOB_IDS.map((job) => new Set(playVariants('head.broad', job).map(variantKey)))

const EVENTS: readonly object[] = [
  ...['ratNip', 'sootBrush', 'lampSweep', 'handGrab', 'handSlam', 'sweepDrop', 'sheetWrap'].map(
    (name) => ({
      ...{ type: 'attackStruck', attack: `attack.${name}`, ground: true },
    }),
  ),
  ...['bellSwing', 'bellCast', 'bellFall', 'tollRing'].map((name) => ({
    ...{ type: 'attackStruck', attack: `attack.${name}`, ground: true, inner: 4.5 },
  })),
  ...[
    'lampBroken',
    'handRisen',
    'handSunk',
    'sweepLoosed',
    'ringerBellReady',
    'ringerBellFell',
  ].map((type) => ({ type, ticks: 10 })),
  { type: 'tollStarted', order: [0, 1], gap: 40, ticks: 62 },
  ...[0, 1, 2].map((index) => ({ type: 'ringerBellStruck', index, rang: true })),
  { type: 'ringerBellStruck', index: 0, rang: false },
  ...['bossOpened', 'bossShed'].map((type) => ({ type, boss: 'boss.oldRinger' })),
  ...['streetOpened', 'streetLeft', 'boardOpened', 'questTaken', 'questDropped', 'questReady'].map(
    (type) => ({ type }),
  ),
  { type: 'streetEntered', first: true },
  ...[
    'questPaid',
    'boardRedrawn',
    'ticketsGained',
    'ticketsSpent',
    'bountyStood',
    'bountySlain',
  ].map((type) => ({ type })),
  ...['questItemDropped', 'questItemTaken', 'favorTaken', 'favorReady', 'favorDone'].map(
    (type) => ({ type }),
  ),
  ...['helpGained', 'goalsFilled', 'recordSet', 'blessingTaken'].map((type) => ({ type })),
  { type: 'goalDone', last: true, title: 'title.chain' },
  { type: 'floorEntered', floor: 10, boss: true },
  { type: 'floorCleared', floor: 5, chest: true },
  { type: 'delveWon', floor: 5 },
]

test('거리와 의뢰와 공적의 소리는 모두 어느 직업이든 이미 만들어 둔 파형이다', () => {
  for (const each of EVENTS) {
    const sounds = delveSounds({ ...at, ...each } as unknown as SimEvent)
    expect(sounds?.length, JSON.stringify(each)).toBeGreaterThan(0)
    for (const { variant } of sounds ?? []) {
      for (const set of made) expect(set.has(variantKey(variant)), variantKey(variant)).toBe(true)
    }
  }
  for (const id of BLESSING_IDS) {
    for (const { variant } of BLESSING_SOUNDS[id]?.sounds ?? []) {
      for (const set of made) expect(set.has(variantKey(variant)), id).toBe(true)
    }
  }
})

test('박자 고리는 첫 박의 예고만 울리고, 박마다 다음 박의 예고가 걸려 그 끝이 다음 판정이다', () => {
  for (const { order, gap } of OLD_RINGER.tolls) {
    const map = createCueMap(createRng(1))
    const ground = { attack: 'attack.tollRing', ground: true, x: 3, z: 0 }
    const read = (tick: number, ...events: object[]) =>
      map
        .read(events.map((each) => ({ tick, ...each })) as unknown as SimEvent[], view)
        .plays.filter(({ variant }) => variant.cue === 'cue.telegraph')
    const opening = read(
      0,
      ...order.map((_, beat) => ({
        ...{ type: 'telegraphStarted', ...ground, ticks: tollTicks(beat, gap) },
        ...{ hazard: { index: beat, gen: 1 }, shape: { kind: 'circle', radius: 4 } },
      })),
      { type: 'tollStarted', order: [...order], gap, ticks: 62, x: 3, z: 0 },
    )
    expect(opening).toHaveLength(1)
    /** 소리가 끝나는 틱 */
    const endOf = (tick: number, [call]: ReturnType<typeof read>) =>
      call?.variant.cue === 'cue.telegraph' ? tick + call.variant.ticks / call.rate : null
    let next = endOf(0, opening)
    for (const beat of order.keys()) {
      const tick = tollTicks(beat, gap)
      expect(next, `${gap} ${beat}`).toBeCloseTo(tick, 5)
      next = endOf(tick, read(tick, { type: 'attackStruck', ...ground, inner: 0 }))
    }
    expect(next).toBeNull()
  }
})

test('박자가 끊기면 걸어 둔 다음 박의 예고도 멎는다', () => {
  const map = createCueMap(createRng(1))
  const read = (tick: number, ...events: object[]) =>
    map.read(events.map((each) => ({ tick, x: 0, z: 0, ...each })) as unknown as SimEvent[], view)
  const attack = 'attack.tollRing'
  read(0, { type: 'tollStarted', order: [2, 1, 0], gap: 34, ticks: 62 })
  const { plays } = read(62, { type: 'attackStruck', attack, ground: true })
  const key = plays.find(({ variant }) => variant.cue === 'cue.telegraph')?.key
  const cut = read(70, { type: 'telegraphCancelled', attack, hazard: { index: 1, gen: 1 } })
  expect(cut.stops).toContain(key)
  const after = read(80, { type: 'attackStruck', attack, ground: true }).plays
  expect(after.filter(({ variant }) => variant.cue === 'cue.telegraph')).toEqual([])
  expect(RINGER_ATTACKS[attack].windupTicks).toBe(62)
})

test('거리의 바탕 소리는 이미 만든 파형 둘을 빌린다', () => {
  const street = {
    player: { x: 0, z: 0, health: 1, healthMax: 1, boil: { state: 'none' } },
    run: { street: {}, bells: [], wedgesDriven: 0 },
    world: { sootStage: 3, windZones: [] },
    ...{ moths: [], fields: [], boss: null, ending: null },
  } as unknown as SimView
  expect(placeOf(street)).toBe('region.sunkenStreet')
  const calls = createSoundscape()
    .read(street)
    .filter(({ variant }) => variant.cue === 'cue.ambience')
  expect(calls).toHaveLength(2)
  for (const { variant } of calls) expect(made[0].has(variantKey(variant))).toBe(true)
})
