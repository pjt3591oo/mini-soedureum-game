import { describe, expect, test } from 'vitest'
import { ENDING_CHORD, SIDE_BELLS } from '../data/bellNotes.ts'
import { cueVariants, SOUND_CUES, variantKey } from '../data/soundCues.ts'
import { WORLD_DEF } from '../data/world/worldDef.ts'
import { createFxRng } from '../shared/rng.ts'
import type { SimEvent } from '../shared/types.ts'
import { createSim } from '../sim/sim.ts'
import type { SimView } from '../sim/view.ts'
import { createSimWorld } from '../sim/world/world.ts'
import { createCueMap, loopLevel } from './cueMap.ts'

const { view } = createSim({ runSeed: 1, world: createSimWorld({ def: WORLD_DEF }) })
const at = { x: view.player.x, z: view.player.z }
const ref = { index: 0, gen: 1 }

const viewWith = (player: Partial<SimView['player']>): SimView =>
  ({ ...view, player: { ...at, health: 100, healthMax: 100, ...player } }) as SimView

const withBells = (bells: readonly string[]): SimView =>
  ({ ...view, run: { bells } }) as unknown as SimView

const hit = (tick: number, more: object = {}): SimEvent => ({
  type: 'hitLanded',
  tick,
  target: ref,
  id: 'enemy.shambler',
  source: 'light',
  step: 0,
  damage: 1,
  critical: false,
  lethal: false,
  facing: 0,
  ...at,
  ...more,
})
const slam = (tick: number, index: number): SimEvent => ({
  type: 'telegraphStarted',
  tick,
  hazard: { index, gen: 1 },
  attack: 'attack.shamblerSlam',
  shape: { kind: 'circle', radius: 1 },
  facing: 0,
  ground: true,
  ticks: 54,
  ...at,
})

/** 돌려받은 배열은 다시 쓰이므로 옮겨 적는다 */
const newMap = (lamps: { x: number; z: number }[] = []) => {
  const map = createCueMap(createFxRng(1), lamps)
  return {
    read(...args: Parameters<typeof map.read>) {
      const { plays, stops } = map.read(...args)
      return { plays: [...plays], stops: [...stops] }
    },
  }
}
const noteOf = (map: ReturnType<typeof newMap>, event: SimEvent) =>
  (map.read([event], view).plays[0].variant as { note: number }).note

/** 못골과 숲에서 새로 나는 사건. 값 없이도 울린다 */
const POND_EVENTS = [
  'gateOpened',
  'bellRung',
  'bellServiceOpened',
  'chestOpened',
  'bagFull',
  'levelUp',
  'skillGained',
  'rattleGained',
  'altarStarted',
  'altarReset',
  'mothKilled',
  'mothTouched',
  'attackCut',
  'bossFightStarted',
  'bossPhase',
  'bossGroggy',
  'bossPlatesRestored',
  'scrapGained',
  'orbTaken',
  'spreeBurst',
  'spreeRaised',
  'ashWindBlown',
  'heatBlownOut',
  'bossSlain',
  'wedgeTaken',
  'wedgeSeated',
  'wedgeDriven',
  'engraved',
  'altarCleared',
  'pitCleared',
  'pondFinished',
  'regionFinished',
  'allWedgesDriven',
]

const NEW_SKILLS = [
  ...['skill.runnerHook', 'skill.echoStake', 'skill.hammerRush', 'skill.pinNail'],
  ...['skill.slagThrow', 'skill.quenchSplash', 'skill.emberCloak', 'skill.addedTemper'],
]

describe('타격음의 음', () => {
  test('적중이 있는 휘두름마다 한 음씩 오르고 끝에서 머문다', () => {
    const map = newMap()
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((n) => noteOf(map, hit(n * 24)))).toEqual([
      0, 1, 2, 3, 4, 5, 5, 5,
    ])
  })

  test('90틱까지는 이어지고 넘으면 첫 음이다', () => {
    const map = newMap()
    expect([100, 190, 281].map((tick) => noteOf(map, hit(tick)))).toEqual([0, 1, 0])
  })

  test('강공격도 같은 줄에 선다', () => {
    const map = newMap()
    noteOf(map, hit(10))
    expect(noteOf(map, hit(60, { source: 'heavy' }))).toBe(1)
  })

  test('음계의 소리는 음높이를 흔들지 않고 나머지는 3% 안에서 흔든다', () => {
    const map = newMap()
    const rates = Array.from({ length: 50 }, (_, i) => {
      const { plays } = map.read([hit(i * 24), { type: 'waveCleared', tick: i, wave: 0 }], view)
      return plays.map(({ rate }) => rate)
    })
    expect(new Set(rates.flat())).toEqual(new Set([1]))
    const hurts = Array.from({ length: 50 }, (_, tick) => {
      const hurt = { type: 'playerHurt', tick, damage: 1, facing: 0, staggered: false, ...at }
      return map.read([hurt as SimEvent], view).plays[0].rate
    })
    expect(Math.min(...hurts)).toBeGreaterThanOrEqual(0.97)
    expect(Math.max(...hurts)).toBeLessThanOrEqual(1.03)
    expect(new Set(hurts).size).toBeGreaterThan(40)
  })
})

describe('겹침', () => {
  test('한 휘두름이 여럿을 때려도 한 번만 울리고 조금 커진다', () => {
    const many = newMap().read([hit(5), hit(5), hit(5, { critical: true })], view).plays
    const [one] = newMap().read([hit(5)], view).plays
    expect(many).toHaveLength(1)
    expect(many[0].gain).toBeGreaterThan(one.gain)
    expect(many[0].variant).toMatchObject({ critical: true })
  })

  test('예고는 저마다 이름이 있어 하나만 취소된다', () => {
    const map = newMap()
    const { plays } = map.read([slam(5, 0), slam(5, 1)], view)
    expect(plays).toHaveLength(2)
    expect(plays[0]).toMatchObject({ world: true, variant: { ticks: 54 } })
    const cancel = { type: 'telegraphCancelled', tick: 9, hazard: { index: 1, gen: 1 }, ...at }
    expect(map.read([cancel as SimEvent], view).stops).toEqual([plays[1].key ?? ''])
  })

  test('막힌 입력을 연타해도 소리는 드물다', () => {
    const denied = (tick: number): SimEvent => ({
      type: 'useDenied',
      tick,
      intent: 'use',
      reason: 'lowHeat',
      blocker: null,
    })
    const map = newMap()
    const heard = Array.from({ length: 30 }, (_, tick) => map.read([denied(tick)], view).plays)
    expect(heard.flat()).toHaveLength(2)
  })
})

test('화면 오른쪽의 소리는 오른쪽에서, 멀면 작게 난다', () => {
  const near = newMap().read([hit(1)], view).plays[0]
  const far = newMap().read([hit(1, { x: at.x + 10, z: at.z + 10 })], view).plays[0]
  expect(near.pan).toBe(0)
  expect(far.pan).toBeGreaterThan(0.5)
  expect(far.gain).toBeLessThan(near.gain * 0.7)
})

test('빗나간 휘두름은 구르면 울리지 않는다', () => {
  const swing = { type: 'swingStarted', tick: 1, kind: 'light', step: 0, head: 'head.broad' }
  const map = newMap()
  const { plays } = map.read([{ ...swing, facing: 0, hitTicks: 14, ...at } as SimEvent], view)
  expect(plays[0].delay).toBeCloseTo(14 / 60 - 0.09)
  const roll = { type: 'rolled', tick: 3, facing: 0, chargesLeft: 1, ...at } as SimEvent
  expect(map.read([roll], view).stops).toEqual([plays[0].key])
})

test('울리는 변주는 모두 미리 만드는 목록에 있다', () => {
  const ready = new Set(cueVariants(view.player.head).map(variantKey))
  const events = [
    ...['black', 'red', 'yellow'].map((from, i) => ({
      type: 'heatBandChanged',
      from,
      to: ['red', 'yellow', 'white'][i],
    })),
    ...['use', 'flask', 'roll'].map((intent, i) => ({
      type: 'useDenied',
      intent,
      reason: ['locked', 'empty', 'empty'][i],
    })),
    ...['water', 'oil', 'ash'].flatMap((medium) => [
      { type: 'enemyDied', medium },
      ...[1, 2, 3].map((stage) => ({
        ...{ type: 'quenched', stage, medium, perfect: false },
        ...{ platesBroken: stage, target: ref },
      })),
      { type: 'quenched', stage: 3, medium, perfect: true, executed: true },
    ]),
    { type: 'ashWindRising', ticks: 60 },
    ...[36, 48, 54, 60, 66].map((ticks) => ({
      type: 'telegraphStarted',
      ground: true,
      ticks,
      hazard: ref,
      attack: 'attack.lidSlam',
      shape: { kind: 'lane' },
    })),
    ...['attack.lungerDash', 'attack.lidSlam'].map((attack) => ({
      type: 'attackStruck',
      ground: true,
      attack,
    })),
    { type: 'skillUsed', heated: true },
    ...[1, 2, 3].map(() => ({ type: 'skillStruck', skill: 'skill.ringIron' })),
    ...['bellowsBreath', 'sparkCast'].map((name) => ({
      ...{ type: 'skillStruck', skill: `skill.${name}` },
    })),
    ...[false, true].map((staggered) => ({ type: 'playerHurt', staggered })),
    ...['light', 'heavy'].map((kind) => ({ type: 'swingStarted', kind, hitTicks: 9 })),
    ...['light', 'heavy'].map((source) => ({ type: 'hitLanded', source, critical: true })),
    ...['hitBlocked', 'shieldBroken', 'boilOpened', 'perfectDodge', 'playerDied', 'rolled'].map(
      (type) => ({ type }),
    ),
    ...['fizzle', 'cooled'].map((reason) => ({ type: 'boilEnded', reason })),
    ...['flaskUsed', 'flaskCharged', 'waveStarted', 'waveCleared'].map((type) => ({ type })),
    ...[1, 3].flatMap((heat) =>
      [false, true].map((heavy) => ({
        type: 'gateStruck',
        gate: 'gate.cold',
        heat,
        heavy,
        facing: 0,
      })),
    ),
    ...['water', 'oil', 'ash'].map((medium) => ({ type: 'vatUsed', medium })),
    ...['blackIron', 'redCopper', 'brass', 'quenchSteel', 'named'].flatMap((tier) => [
      { type: 'lootDropped', tier },
      { type: 'lootTaken', drop: null, item: { tier } },
      { type: 'lootTaken', drop: ref, item: { tier } },
    ]),
    { type: 'parried', heated: false },
    { type: 'parried', heated: true },
    { type: 'coldBlastStarted', ticks: 480 },
    { type: 'pendulumSwung', ticks: 60 },
    { type: 'shotReady', x: at.x + 30, z: at.z },
    ...[2, 1, 0].map((left) => ({ type: 'bellPlateFilled', left })),
    ...['bellPlateCooled', 'bellWaveCalled', 'skillLearned', 'skillRanked'].map((type) => ({
      type,
    })),
    ...['itemReforged', 'tierRaised', 'uniqueFired'].map((type) => ({ type })),
    ...['empty', 'cooldown', 'locked'].map((reason) => ({ type: 'goodDenied', reason })),
    ...[
      ...['good.salve', 'good.emberLump', 'good.scaleOil', 'good.coldCloth'],
      ...['good.whetstone', 'good.washAsh', 'good.lampOil', 'good.returnCord'],
    ].map((good) => ({ type: 'goodUsed', good })),
    ...[false, true].flatMap((heated) =>
      NEW_SKILLS.flatMap((skill) => [
        { type: 'skillUsed', skill, heated },
        { type: 'skillStruck', skill },
        { type: 'skillStruck', skill },
      ]),
    ),
    ...['telegraphStarted', 'attackStruck'].map((type) => ({
      ...{ type, attack: 'attack.chainPull', ground: true, ticks: 48 },
      ...{ hazard: ref, shape: { kind: 'lane' } },
    })),
    ...[true, false].map((on) => ({ type: 'gearWorn', on })),
    ...SIDE_BELLS.map(({ poi }) => ({ type: 'bellRung', bell: poi })),
    { type: 'travelled', bell: 'poi.gateBell' },
    ...['ailment.soaked', 'boon.salve'].map((id) => ({ type: 'effectStarted', id })),
    { type: 'foeMarked', id: 'mark.cracked' },
    ...[0, 1, 2].map((index) => ({ type: 'wedgeDriven', index })),
    ...['quench', 'quenching', 'strike', 'striking', 'cracking', 'done'].map((step) => ({
      type: 'endingStep',
      step,
    })),
    ...POND_EVENTS.map((type) => ({ type })),
  ]
  const { plays } = newMap([{ x: at.x + 6, z: at.z }]).read(
    events.map((event, i) => ({ ...at, ...event, tick: 100 * i })) as unknown as SimEvent[],
    withBells(SIDE_BELLS.map(({ poi }) => poi)),
  )
  const heard = plays.map(({ variant }) => variantKey(variant))
  expect(heard.filter((key) => !ready.has(key))).toEqual([])
  const cues = new Set(plays.map(({ variant }) => variant.cue as string))
  // 단추의 소리는 화면이 바로 낸다(audio.tap)
  const once = Object.entries(SOUND_CUES).filter(([, { loop, bus }]) => !loop && bus !== 'ui')
  expect(once.map(([cue]) => cue).filter((cue) => !cues.has(cue))).toEqual([])
})

test('끓음은 남은 시간이 줄수록 크고 빨라지고, 멈춘 창에서는 그친다', () => {
  const boil = (state: 'running' | 'held', left01: number) =>
    loopLevel('cue.boilTighten', viewWith({ boil: { state, left01 } }))
  const [early, late] = [boil('running', 0.9), boil('running', 0.1)]
  expect(late?.gain).toBeGreaterThan((early?.gain ?? 0) * 1.8)
  expect(late?.rate).toBeGreaterThan((early?.rate ?? 0) * 1.4)
  expect(boil('held', 0.5)).toBeNull()
})

test('맥박은 생명이 4분의 1 아래일 때만 뛰고 죽으면 멎는다', () => {
  const pulse = (health: number) => loopLevel('cue.lowHealth', viewWith({ health }))
  expect([100, 25, 0].map(pulse)).toEqual([null, null, null])
  expect(pulse(24)).not.toBeNull()
})

test('못골과 숲의 사건은 저마다 울리고, 쇠문을 때린 음도 연타로 오른다', () => {
  const silent = POND_EVENTS.filter((type) => {
    const event = { type, tick: 10, ...at } as unknown as SimEvent
    return newMap().read([event], view).plays.length === 0
  })
  expect(silent).toEqual([])
  const map = newMap()
  const strike = (tick: number) =>
    ({ type: 'gateStruck', tick, heat: 2, heavy: false, facing: 0, ...at }) as unknown as SimEvent
  expect([24, 48, 72].map((tick) => noteOf(map, strike(tick)))).toEqual([0, 1, 2])
})

test('두 지역의 새 사건도 이미 있는 변주로 울린다', () => {
  const made = new Set(cueVariants('head.pick').map(variantKey))
  const types = [
    ...['parried', 'fizzleBurst', 'oilLit', 'projectileFired'],
    ...['coldBlastStarted', 'coolDrainStarted', 'anvilStruck'],
  ]
  for (const type of types) {
    const event = { type, tick: 0, heated: true, ...at } as unknown as SimEvent
    const { plays } = newMap().read([event], view)
    expect(plays.length, type).toBeGreaterThan(0)
    expect(
      plays.every(({ variant }) => made.has(variantKey(variant))),
      type,
    ).toBe(true)
  }
})

describe('종', () => {
  const done = { type: 'endingStep', tick: 1, step: 'done', x: at.x + 200, z: at.z }
  const chordOf = (rung: readonly string[]) => {
    const { plays } = newMap().read([done as unknown as SimEvent], withBells(rung))
    return plays.map(({ variant, delay, gain }) => ({ ...variant, delay, gain }))
  }
  const { start, together } = ENDING_CHORD

  test('엔딩의 화음은 울린 종이 낮은 것부터 답하고 끝에 함께 운다', () => {
    const plays = chordOf(['poi.leewardBell', 'poi.gateBell', 'poi.ashBell'])
    const answers = plays.filter(({ delay }) => delay < together)
    expect(answers.map((each) => 'bell' in each && each.bell)).toEqual([0, 4, 8])
    const delays = answers.map(({ delay }) => delay)
    expect(delays).toEqual([...delays].sort((a, b) => a - b))
    expect(Math.min(...delays)).toBeGreaterThan(start)
    const last = plays.filter(({ delay }) => delay === together)
    expect(last.map(({ cue }) => cue).sort()).toEqual([
      'cue.greatBellCry',
      ...['cue.sideBellRing', 'cue.sideBellRing', 'cue.sideBellRing'],
    ])
  })

  test('하나도 울리지 않았으면 먼동종만 남고, 많을수록 두껍다', () => {
    expect(chordOf([]).map(({ cue }) => cue)).toEqual(['cue.greatBellCry'])
    const poi = SIDE_BELLS.map((each) => each.poi)
    const loudness = [1, 3, 9].map((count) =>
      chordOf(poi.slice(0, count))
        .filter(({ cue, delay }) => cue === 'cue.sideBellRing' && delay === together)
        .reduce((sum, { gain }) => sum + gain, 0),
    )
    expect(loudness).toEqual([...loudness].sort((a, b) => a - b))
  })

  test('울린 종 둘레의 등은 가까운 것부터 켜진다', () => {
    const lamps = [30, 6, 100, 18].map((far) => ({ x: at.x + far, z: at.z }))
    const rung = { type: 'bellRung', tick: 1, bell: 'poi.sluiceBell', district: null, ...at }
    const { plays } = newMap(lamps).read([rung as SimEvent], view)
    const lit = plays.filter(({ variant }) => variant.cue === 'cue.lampLight')
    expect(lit.map(({ delay }) => delay)).toEqual([0.5, 1.5, 2.5])
  })
})

test('찬바람은 멎는 순간 끊긴다', () => {
  const map = newMap()
  const blow = { type: 'coldBlastStarted', tick: 1, facing: 0, ticks: 480, ...at } as SimEvent
  const [wind] = map.read([blow], view).plays
  expect(wind).toMatchObject({ world: true, variant: { kind: 'coldBlow' } })
  const still = { type: 'coldBlastEnded', tick: 481, ticks: 240, ...at } as SimEvent
  expect(map.read([still], view).stops).toEqual([wind.key])
})

test('예고는 표에 없는 길이라도 맞는 때에 끝난다', () => {
  const odd = { ...slam(1, 0), ticks: 57 } as SimEvent
  const [{ variant, rate }] = newMap().read([odd], view).plays
  if (variant.cue !== 'cue.telegraph') throw new Error('예고가 아니다')
  expect(variant.ticks / rate).toBeCloseTo(57)
})

test('사격 준비는 화면 밖에서만 울리고, 멀어도 들린다', () => {
  const aim = (dx: number, dz: number) => {
    const ready = { type: 'shotReady', tick: 1, x: at.x + dx, z: at.z + dz }
    return newMap().read([ready as unknown as SimEvent], view).plays
  }
  expect(aim(4, 4)).toEqual([])
  const [right] = aim(20, 20)
  expect(right.pan).toBeGreaterThan(0.6)
  expect(right.gain).toBeGreaterThan(0.5)
})

describe('저마다의 소리', () => {
  const keysOf = (events: object[], more: Partial<SimView['player']> = {}) => {
    const full = events.map((event) => ({ tick: 1, ...at, ...event })) as unknown as SimEvent[]
    return newMap()
      .read(full, viewWith(more))
      .plays.map(({ variant }) => variantKey(variant))
  }

  test('새 스킬 여덟과 달군 형이 모두 다르다', () => {
    const each = NEW_SKILLS.flatMap((skill) =>
      [false, true].flatMap((heated) =>
        keysOf([
          { type: 'skillUsed', skill, heated },
          { type: 'skillStruck', skill },
        ]),
      ),
    )
    expect(each).toHaveLength(16)
    expect(new Set(each).size).toBe(16)
  })

  test('말뚝은 박을 때와 되울릴 때가 다르다', () => {
    const skill = 'skill.echoStake'
    const map = newMap()
    const read = (tick: number, ...events: object[]) =>
      map
        .read(events.map((each) => ({ ...at, tick, ...each })) as unknown as SimEvent[], view)
        .plays.map(({ variant }) => ('skill' in variant ? variant.skill : null))
    const struck = { type: 'skillStruck', skill }
    expect(read(1, { type: 'skillUsed', skill, heated: false }, struck)).toEqual(['stake'])
    expect([read(30, struck), read(60, struck)]).toEqual([['stakeRing'], ['stakeRing']])
  })

  test('물건 여덟이 모두 다르다', () => {
    const goods = [
      ...['good.salve', 'good.emberLump', 'good.scaleOil', 'good.coldCloth'],
      ...['good.whetstone', 'good.washAsh', 'good.lampOil', 'good.returnCord'],
    ]
    expect(new Set(goods.flatMap((good) => keysOf([{ type: 'goodUsed', good }]))).size).toBe(8)
  })

  test('제단과 지역을 마친 가락은 같은 틱의 다른 소리에 묻히지 않고, 셋째 쐐기는 긴 것만 울린다', () => {
    const altar = keysOf([
      { type: 'waveCleared', wave: 2 },
      { type: 'altarCleared', altar: 'poi.westPassAltar' },
      { type: 'skillGained', skill: 'skill.runnerHook' },
    ])
    expect(altar).toEqual(expect.arrayContaining(['cue.levelUp/altar', 'cue.levelUp/skill']))
    const driven = { type: 'wedgeDriven', index: 2 }
    const finished = { type: 'regionFinished', boss: 'boss.charMother', index: 2 }
    expect(keysOf([driven, finished])).toContain('cue.sideBellRing/region')
    const last = keysOf([driven, finished, { type: 'allWedgesDriven' }])
    expect(last).toContain('cue.sideBellRing/wedges')
    expect(last).not.toContain('cue.sideBellRing/region')
  })

  test('끄는 정예는 예고부터 사슬이 풀리고, 끊기면 함께 그친다', () => {
    const map = newMap()
    const pull = { ...slam(1, 0), attack: 'attack.chainPull', ticks: 48 } as SimEvent
    const { plays } = map.read([pull], view)
    expect(plays.map(({ variant }) => variant.cue)).toEqual(['cue.chainPull', 'cue.telegraph'])
    const cut = { ...pull, type: 'telegraphCancelled' } as unknown as SimEvent
    expect(map.read([cut], view).stops.sort()).toEqual(plays.map(({ key }) => key).sort())
  })

  test('걸치기와 새기기는 받아들여졌을 때 울리고, 막히면 막힌 소리다', () => {
    expect(keysOf([{ type: 'gearWorn', on: true }])).toEqual(['cue.uiTap/wear'])
    expect(keysOf([{ type: 'engraved' }])).toEqual(['cue.levelUp/engraving'])
    const refused = { type: 'commandRejected', command: 'equip', reason: 'foe' }
    expect(keysOf([refused])).toEqual(['cue.denied/locked'])
    expect(keysOf([{ ...refused, command: 'skill' }])).toEqual([])
  })
})
