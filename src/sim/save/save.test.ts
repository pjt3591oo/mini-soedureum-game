// 저장 왕복 검사(06의 18.2절 4번).

import { describe, expect, test } from 'vitest'
import { itemLevelMost } from '../../data/echo.ts'
import { SETS } from '../../data/sets.ts'
import { DELVE_GATE_IDS } from '../../shared/delve.ts'
import type { GrowthSave } from '../../shared/growth.ts'
import { DEFAULT_JOB, isJobSkill, JOB_IDS, JOB_SKILLS } from '../../shared/jobs.ts'
import { createRng, nextInt, nextUint32, type RngState } from '../../shared/rng.ts'
import {
  AFFIX_LIMITS,
  BELL_IDS,
  CHEST_IDS,
  ENGRAVING_TIERS,
  FOREMAN_IDS,
  FOREMAN_YARDS,
  POI_IDS,
  RATTLE_IDS,
  SKILL_IDS,
  WAVE_IDS,
} from './catalog.ts'
import { type DecodeResult, decodeSave, encodeSave } from './codec.ts'
import { withEnding } from './ending.ts'
import { EXAMPLE_V1 } from './examples.ts'
import { type Migration, migrate } from './migrate.ts'
import { PROGRESS_STATES, randomSave } from './randomSave.ts'
import { createNewSave, type SaveData } from './schema.ts'
import { decodeTrail, encodeTrail, TRAIL_BYTES } from './trail.ts'

/** 다른 일과 함께 돌면 기본 5초를 넘길 수 있다 */
const SLOW = { timeout: 60_000 }

/** 쓸 때 고친 항목이 있으면 실패한다 */
function textOf(save: SaveData): string {
  const { text, repairs } = encodeSave(save)
  expect(repairs).toEqual([])
  return text
}
function read(text: string) {
  const result = decodeSave(text)
  if (result.status !== 'ok') throw new Error(`읽지 못했다: ${JSON.stringify(result)}`)
  return result
}
/** 왕복한 저장. 고친 항목이 하나라도 있으면 실패한다 */
function roundTrip(save: SaveData): SaveData {
  const { save: loaded, repairs, migratedFrom } = read(textOf(save))
  expect({ repairs, migratedFrom }).toEqual({ repairs: [], migratedFrom: null })
  return loaded
}
/** 저장의 일부를 손으로 바꾼 글 */
function edited(change: (save: Record<string, unknown> & SaveData) => void, seed = 7): string {
  const save = JSON.parse(textOf(randomSave(seed)))
  change(save)
  return JSON.stringify(save)
}

describe('왕복', () => {
  test('새 회차', () => {
    const save = createNewSave(20261225)
    expect(roundTrip(save)).toStrictEqual(save)
  })

  test('결과 화면의 셈은 있으면 그대로 오가고, 없는 저장도 읽는다', () => {
    const save = { ...createNewSave(1), tally: { kills: 48, items: 7 } }
    expect(roundTrip(save)).toStrictEqual(save)
    expect(roundTrip(createNewSave(1))).not.toHaveProperty('tally')
  })

  test('회차에 쓰러진 횟수도 있으면 오가고, 없는 저장은 0부터다', () => {
    const save = { ...createNewSave(1), falls: 12 }
    expect(roundTrip(save)).toStrictEqual(save)
    expect(roundTrip(createNewSave(1))).not.toHaveProperty('falls')
  })

  test('터에서 쓰러진 횟수도 있으면 오가고, 없는 저장도 읽는다', () => {
    const save = { ...createNewSave(1), yardFalls: 3 }
    expect(roundTrip(save)).toStrictEqual(save)
    expect(roundTrip(createNewSave(1))).not.toHaveProperty('yardFalls')
  })

  test('다른 도편수에게 쓰러진 횟수와 쐐기의 주인도 있으면 오가고, 없는 저장도 읽는다', () => {
    const save: SaveData = {
      ...randomSave(3, { beaten: ['boss.charMother', 'boss.greatBellows'], wedgesDriven: 1 }),
      ...{ otherFalls: { 'boss.cauldronKeeper': 2 }, wedgeFrom: 'boss.charMother' },
    }
    expect(roundTrip(save)).toStrictEqual(save)
    expect(roundTrip(createNewSave(1))).not.toHaveProperty('otherFalls')
    expect(roundTrip(createNewSave(1))).not.toHaveProperty('wedgeFrom')
  })

  test('진행 상태 15가지', () => {
    const names = PROGRESS_STATES.map(({ beaten, wedgesDriven }) => `${beaten}/${wedgesDriven}`)
    expect(new Set(names).size).toBe(15)
    for (const progress of PROGRESS_STATES) {
      for (let seed = 0; seed < 20; seed++) {
        const save = randomSave(seed, progress)
        expect(save.foremen).toEqual(progress)
        expect(roundTrip(save)).toStrictEqual(save)
      }
    }
  })

  test('무작위 상태 2,000개', SLOW, () => {
    const filled = new Set<string>()
    for (let seed = 0; seed < 2000; seed++) {
      const save = randomSave(seed)
      expect(roundTrip(save)).toStrictEqual(save)
      for (const id of [...save.skills.slots, ...save.engravings, ...save.rattles.worn]) {
        if (id) filled.add(id)
      }
    }
    // 만드는 쪽이 빈 상태만 내면 왕복이 아무것도 보지 못한다
    expect(filled.size).toBe(SKILL_IDS.length + RATTLE_IDS.length + 10)
  })

  test('집합의 순서가 달라도 같은 글이 된다', () => {
    const save = randomSave(3)
    const shuffled: SaveData = {
      ...save,
      skills: { ...save.skills, owned: save.skills.owned.toReversed() },
      world: {
        ...save.world,
        found: [...save.world.found.toReversed(), ...save.world.found],
        deadElites: save.world.deadElites.toReversed(),
        spentSpawns: save.world.spentSpawns.toReversed(),
      },
    }
    expect(save.world.deadElites.length).toBeGreaterThan(1)
    expect(textOf(shuffled)).toBe(textOf(save))
  })

  test('틀이 어긋난 상태는 쓰지 않고 던진다', () => {
    const save = createNewSave(1)
    save.foremen.wedgesDriven = 2
    expect(() => encodeSave(save)).toThrow()
    expect(() => encodeSave({ ...createNewSave(1), level: Number.NaN })).toThrow()
  })

  test('버리거나 바꿔 쓴 항목을 알린다', () => {
    const save = randomSave(7)
    save.scrap = Number.POSITIVE_INFINITY
    save.xp = 12.7
    save.skills.slots = ['skill.none' as never, null, null]
    save.bag[0] = { slot: 'slot.apron', tier: 'silver' as never, itemLevel: 9, affixes: [] }
    expect(encodeSave(save).repairs.sort()).toEqual(['bag.0', 'scrap', 'skills.slots.0', 'xp'])
  })

  test('엔딩은 11번만 바꾸고 최고 등급은 내려가지 않는다', () => {
    const save = createNewSave(1)
    const first = withEnding(save, 6)
    expect(first).toEqual({ ...save, ending: { seen: true, bestBells: 6 } })
    expect(withEnding(first, 2).ending.bestBells).toBe(6)
    expect(withEnding(first, 9).ending.bestBells).toBe(9)
  })
})

describe('목록', () => {
  test('수가 02와 같다', () => {
    expect([POI_IDS, BELL_IDS, CHEST_IDS, WAVE_IDS].map((ids) => new Set(ids).size)).toEqual([
      105, 28, 35, 10,
    ])
    expect(Object.keys(AFFIX_LIMITS)).toHaveLength(10)
    expect(new Set(ENGRAVING_TIERS.flatMap(({ pair }) => pair)).size).toBe(10)
  })
})

describe('자취', () => {
  test('Node의 base64와 같고 2,732자다', () => {
    const rng = createRng(5)
    const bytes = Uint8Array.from({ length: TRAIL_BYTES }, () => nextInt(rng, 256))
    const text = encodeTrail(bytes)
    expect(text).toBe(Buffer.from(bytes).toString('base64'))
    expect(text).toHaveLength(2732)
    expect(decodeTrail(text)).toEqual(bytes)
  })

  test.each([
    ['짧다', (text: string) => text.slice(4)],
    ['모르는 글자', (text: string) => `*${text.slice(1)}`],
    ['채움이 없다', (text: string) => `${text.slice(0, -1)}A`],
    ['쓰지 않는 비트가 켜졌다', (text: string) => `${text.slice(0, -2)}B=`],
  ])('%s: 읽지 않는다', (_, change) => {
    expect(decodeTrail(change(encodeTrail(new Uint8Array(TRAIL_BYTES))))).toBeNull()
  })
})

describe('버전', () => {
  test('버전 1의 예시 파일을 읽는다. 글까지 그대로여야 형식이 몰래 바뀌지 않는다', () => {
    const { save, repairs } = read(EXAMPLE_V1)
    expect(repairs).toEqual([])
    expect(textOf(save)).toBe(EXAMPLE_V1)
    expect(save).toMatchObject({ version: 1, level: 11, foremen: { wedgesDriven: 2 } })
  })

  test('높은 버전은 다른 항목이 어떻든 newer다', () => {
    expect(decodeSave('{"version":2}')).toEqual({ status: 'newer', version: 2 })
    expect(decodeSave(edited((save) => Object.assign(save, { version: 9 })))).toEqual({
      status: 'newer',
      version: 9,
    })
  })

  test.each(['0', '-1', '1.5', '"1"', 'null', '1e999', '[1]'])(
    '버전 %s은 깨진 것이다',
    (version) => {
      expect(decodeSave(`{"version":${version}}`)).toMatchObject({
        status: 'broken',
        reason: 'version',
      })
    },
  )

  const steps: Record<number, Migration> = {
    1: (old) => ({ ...old, trace: [1] }),
    2: ({ trace, ...old }) => ({ ...old, trace: [...(trace as number[]), 2] }),
  }

  test('사슬은 차례대로 한 단계씩 올리고 받은 자료를 고치지 않는다', () => {
    const old = Object.freeze({ version: 1, level: 3 })
    expect(migrate(old, 1, steps, 3)).toEqual({ version: 3, level: 3, trace: [1, 2] })
    expect(migrate({ version: 2, trace: [] }, 2, steps, 3)).toEqual({ version: 3, trace: [2] })
  })

  test('빠진 단계와 단계 안의 오류는 던진다', () => {
    expect(() => migrate({ version: 1 }, 1, { 2: steps[2] }, 3)).toThrow('버전 1')
    expect(() => migrate({ version: 2 }, 2, steps, 3)).toThrow()
  })
})

describe('고치기', () => {
  test.each<[string, (save: SaveData & Record<string, unknown>) => void, string[]]>([
    ['레벨이 넘친다', (s) => Object.assign(s, { level: 99 }), ['level']],
    ['쇳조각이 음수다', (s) => Object.assign(s, { scrap: -5 }), ['scrap']],
    ['없는 스킬', (s) => s.skills.owned.push('skill.none' as never), ['skills.owned']],
    ['없는 방울', (s) => s.rattles.owned.push(3 as never), ['rattles.owned']],
    ['번호 밖의 생성점', (s) => s.world.deadElites.push(16384), ['world.deadElites']],
    ['없는 파도', (s) => s.world.spentSpawns.push('wave.none:0:0'), ['world.spentSpawns']],
    ['깨진 자취', (s) => Object.assign(s, { trail: 'x' }), ['trail']],
    ['멈춘 난수', (s) => Object.assign(s, { lootRng: [0, 0, 0, 0] }), ['lootRng']],
    ['없는 힌트', (s) => s.tutorial.seen.push('hint.none'), ['tutorial.seen']],
  ])('%s: 그 항목만 고친다', (_, change, repairs) => {
    const result = read(edited(change))
    expect(result.repairs).toEqual(repairs)
    const [group] = repairs[0].split('.')
    const { [group]: _changed, ...rest } = result.save as unknown as Record<string, unknown>
    const { [group]: _original, ...same } = randomSave(7) as unknown as Record<string, unknown>
    expect(rest).toEqual(same)
  })

  test('없는 장비는 가방에서 버리고, 장착한 것이면 시작 장비로 바꾼다', () => {
    const { save, repairs } = read(
      edited((s) => {
        s.bag[4] = { slot: 'slot.ring', tier: 'brass', itemLevel: 3, affixes: [] } as never
        s.equipped['slot.apron'].slot = 'slot.head'
      }),
    )
    expect(repairs.toSorted()).toEqual(['bag.4', 'equipped.slot.apron'])
    expect(save.bag[4]).toBeNull()
    expect(save.equipped['slot.apron']).toEqual(createNewSave(0).equipped['slot.apron'])
  })

  test('없는 접사는 버리고 등급을 남은 수에 맞춘다', () => {
    const item = {
      slot: 'slot.head',
      head: 'head.twin',
      tier: 'brass',
      itemLevel: 40,
      affixes: [
        { id: 'affix.armor', value: 5 },
        { id: 'affix.crit', value: 900 },
      ],
    }
    const { save } = read(edited((s) => Object.assign(s.bag, { 0: item })))
    expect(save.bag[0]).toEqual({
      slot: 'slot.head',
      head: 'head.twin',
      tier: 'redCopper',
      itemLevel: 12,
      affixes: [{ id: 'affix.crit', value: 8 }],
    })
  })

  test('마친 곳이 있으면 식은 쇠문은 열렸고, 꺾지 않은 도편수의 터는 마친 곳이 아니다', () => {
    const base = createNewSave(1)
    const world = { ...base.world, done: ['poi.charMotherYard', 'poi.sluiceBell'] }
    const { save, repairs } = read(JSON.stringify({ ...base, world }))
    expect(save.world.done).toEqual(['poi.sluiceBell'])
    expect(save.world.coldGateOpen).toBe(true)
    expect(repairs).toEqual(['world.done', 'world.found', 'world.coldGateOpen'])
  })

  test('갖지 않은 것, 없는 고리, 모자란 레벨의 칸은 비운다', () => {
    const base = createNewSave(1)
    const { save } = read(
      JSON.stringify({
        ...base,
        level: 4,
        skills: { owned: ['skill.ringIron'], slots: ['skill.ringIron', 'skill.ringIron', 'x'] },
        engravings: ['engraving.deepQuench', 'engraving.deepQuench', null, null, null],
        rattles: {
          owned: ['rattle.downbeat', 'rattle.firstCry'],
          worn: ['rattle.downbeat', 'rattle.firstCry', null],
        },
        bells: { rung: ['poi.gateBell'], lastTouched: 'poi.ashBell' },
      }),
    )
    expect(save.skills.slots).toEqual(['skill.ringIron', null, null])
    expect(save.engravings).toEqual([null, null, null, null, null])
    expect(save.rattles.worn).toEqual(['rattle.downbeat', null, null])
    expect(save.bells.lastTouched).toBeNull()
    // 울린 곁종은 발견했고 끝낸 곳이며 끓음을 연다
    expect(save.world).toMatchObject({ found: ['poi.gateBell'], done: ['poi.gateBell'] })
    expect(save.tutorial.boilUnlocked).toBe(true)
  })

  test.each<[string, (save: SaveData & Record<string, unknown>) => void]>([
    [
      '박은 쐐기가 꺾은 도편수보다 많다',
      (s) => Object.assign(s.foremen, { beaten: [], wedgesDriven: 1 }),
    ],
    [
      '쐐기를 둘 들었다',
      (s) =>
        Object.assign(s.foremen, {
          beaten: ['boss.charMother', 'boss.greatBellows'],
          wedgesDriven: 0,
        }),
    ],
    ['쐐기가 정수가 아니다', (s) => Object.assign(s.foremen, { wedgesDriven: 0.5 })],
  ])('%s: 깨진 것으로 본다', (_, change) => {
    expect(decodeSave(edited(change))).toMatchObject({ status: 'broken', reason: 'shape' })
  })
})

// ── 깨진 입력 ──

const NASTY: readonly unknown[] = [
  ...[null, true, false, 0, -1, 0.5, 7, 1e300, Number.MAX_SAFE_INTEGER, 2 ** 32],
  ...['', 'x', '__proto__', 'constructor', 'poi.none', '한글', 'a'.repeat(3000)],
  ...[[], [null], [[]], [{}], new Array(100).fill(null), {}, { length: 3 }, { toString: 1 }],
]

type Node = Record<string | number, unknown>
/** 자료 안의 모든 자리: 담은 객체와 키 */
function placesIn(root: Node): [Node, string][] {
  return Object.keys(root).flatMap((key) => {
    const child = root[key]
    const inside = typeof child === 'object' && child !== null ? placesIn(child as Node) : []
    return [[root, key] as [Node, string], ...inside]
  })
}

/** 검사 코드와 따로 적은 조건. 읽은 저장은 늘 이것을 지킨다 */
function problemsOf(save: SaveData): string[] {
  const rules: Record<string, boolean> = {
    키:
      Object.keys(save)
        .filter(
          (key) =>
            ![
              'growth',
              'trade',
              'job',
              'echo',
              'delve',
              'street',
              'gifts',
              'goals',
              'quests',
            ].includes(key),
        )
        .join() === Object.keys(createNewSave(0)).join(),
    수: [save.playTicks, save.xp, save.scrap, save.runSeed, ...save.lootRng].every(
      (value) => Number.isSafeInteger(value) && value >= 0 && !Object.is(value, -0),
    ),
    레벨: Number.isInteger(save.level) && save.level >= 1 && save.level <= 12,
    칸:
      save.bag.length === 24 &&
      (save.growth?.stash.length ?? 48) === 48 &&
      (save.growth?.quick.length ?? 4) === 4 &&
      save.skills.slots.length === 3 &&
      save.engravings.length === 5 &&
      save.rattles.worn.length === 3,
    장비: [
      ...[...save.bag, ...Object.values(save.equipped)],
      ...[...(save.growth?.stash ?? []), ...Object.values(save.growth?.worn ?? {})],
    ].every(
      (item) =>
        item === null ||
        ((item.tier === 'named'
          ? 3
          : ['blackIron', 'redCopper', 'brass', 'quenchSteel'].indexOf(item.tier)) ===
          item.affixes.length &&
          (item.tier === 'named') === (item.unique !== undefined) &&
          (!item.set ||
            (item.tier === 'quenchSteel' && SETS[item.set].slots.includes(item.slot))) &&
          (item.slot === 'slot.head') === (item.head !== undefined) &&
          item.affixes.every(({ value }) => Number.isInteger(value) && value > 0 && value <= 45)),
    ),
    직업:
      save.job !== ('job.quencher' as never) &&
      (save.job === undefined || JOB_IDS.includes(save.job)) &&
      save.skills.owned.every(
        (id) => !isJobSkill(id) || JOB_SKILLS[save.job ?? DEFAULT_JOB].some((own) => own === id),
      ),
    부위: Object.entries(save.equipped).every(([slot, item]) => item.slot === slot),
    '스킬 칸': save.skills.slots.every((id) => id === null || save.skills.owned.includes(id)),
    '방울 칸': save.rattles.worn.every((id) => id === null || save.rattles.owned.includes(id)),
    진행: [0, 1].includes(save.foremen.beaten.length - save.foremen.wedgesDriven),
    곳: [...save.world.found, ...save.world.done, ...save.world.chests, ...save.bells.rung].every(
      (id) => POI_IDS.includes(id),
    ),
    되울림:
      !save.echo ||
      (save.ending.seen &&
        save.foremen.wedgesDriven === 3 &&
        save.echo.tier >= 1 &&
        save.echo.tier <= save.echo.open &&
        save.echo.open <= 10),
    굴:
      !save.delve ||
      (save.delve.won >= 0 &&
        save.delve.won <= save.delve.entered &&
        (save.delve.at === undefined || DELVE_GATE_IDS.includes(save.delve.at))),
    덤: save.gifts === undefined || (save.gifts >= 1 && save.gifts <= 5),
    '장비 레벨': [...save.bag, ...Object.values(save.equipped)].every(
      (item) =>
        !item || (item.itemLevel >= 1 && item.itemLevel <= itemLevelMost(save.echo?.open ?? 0)),
    ),
    자취: decodeTrail(save.trail) !== null,
    쇠문: save.world.coldGateOpen || save.world.done.length + save.world.chests.length === 0,
    터: FOREMAN_IDS.every(
      (id) => save.foremen.beaten.includes(id) === save.world.done.includes(FOREMAN_YARDS[id]),
    ),
  }
  return Object.keys(rules).filter((name) => !rules[name])
}

/** 던지지 않고, 읽었다면 온전하고, 다시 쓰고 읽어도 더 고칠 것이 없다 */
function checkUntrusted(text: string): DecodeResult['status'] {
  const result = decodeSave(text)
  if (result.status === 'broken' && result.reason === 'unexpected') {
    throw new Error(`검사 코드가 넘어졌다: ${result.detail}`)
  }
  if (result.status === 'ok') {
    const problems = problemsOf(result.save)
    if (problems.length > 0) throw new Error(`어긋난 저장이 나왔다: ${problems}`)
    const again = read(textOf(result.save))
    if (again.repairs.length > 0) throw new Error(`한 번에 다 고치지 못했다: ${again.repairs}`)
    expect(again.save).toEqual(result.save)
  }
  return result.status
}

describe('깨진 입력', () => {
  const tally = (counts: Record<string, number>, status: string) => {
    counts[status] = (counts[status] ?? 0) + 1
  }

  test.each(['', ' ', 'null', '3', '"x"', '[]', '{}', '{"version":1}', '\u0000', '['.repeat(1e5)])(
    '%#번 글은 깨진 것이다',
    (text) => {
      expect(checkUntrusted(text)).toBe('broken')
    },
  )

  test('필수 항목은 하나만 없어도 깨진 것이다', () => {
    const text = textOf(createNewSave(1))
    const groups = Object.entries(JSON.parse(text)).filter(
      ([, value]) => typeof value === 'object' && !Array.isArray(value),
    )
    const paths = [
      ...Object.keys(JSON.parse(text)).map((key) => [key]),
      ...groups.flatMap(([group, value]) => Object.keys(value as Node).map((key) => [group, key])),
    ]
    expect(paths.length).toBeGreaterThan(30)
    for (const path of paths) {
      const root = JSON.parse(text)
      delete (path.length > 1 ? root[path[0]] : root)[path[path.length - 1]]
      expect([path, checkUntrusted(JSON.stringify(root))]).toEqual([path, 'broken'])
    }
  })

  test('−0은 0으로 읽는다', () => {
    const text = textOf(createNewSave(1)).replaceAll(':0,', ':-0,')
    expect(text).toContain('"scrap":-0')
    expect(checkUntrusted(text)).toBe('ok')
  })

  test('어디서 잘려도 깨진 것이다', () => {
    const text = textOf(randomSave(11))
    for (let end = 0; end < text.length; end++) {
      if (decodeSave(text.slice(0, end)).status !== 'broken') throw new Error(`${end}자에서 읽혔다`)
    }
  })

  test('모든 자리에 이상한 값을 하나씩 넣거나 그 자리를 없앤다', SLOW, () => {
    const counts: Record<string, number> = {}
    const text = textOf(randomSave(7))
    const total = placesIn(JSON.parse(text)).length
    expect(total).toBeGreaterThan(100)
    for (let at = 0; at < total; at++) {
      for (const value of [undefined, ...NASTY]) {
        const root = JSON.parse(text)
        const [holder, key] = placesIn(root)[at]
        // undefined는 JSON에서 객체의 항목이면 사라지고 배열이면 null이 된다
        holder[key] = value
        tally(counts, checkUntrusted(JSON.stringify(root)))
      }
    }
    expect(counts.ok).toBeGreaterThan(500)
    expect(counts.broken).toBeGreaterThan(500)
  })

  test('여러 자리를 한꺼번에 망가뜨린다', SLOW, () => {
    const counts: Record<string, number> = {}
    for (let seed = 0; seed < 1500; seed++) {
      const rng = createRng(seed)
      const root = JSON.parse(textOf(randomSave(seed)))
      for (let i = 1 + nextInt(rng, 6); i > 0; i--) {
        const places = placesIn(root)
        const [holder, key] = places[nextInt(rng, places.length)]
        const [other, otherKey] = places[nextInt(rng, places.length)]
        // 절반은 다른 자리의 값을 옮겨 와 종류는 맞고 뜻이 틀린 값을 만든다
        holder[key] = structuredClone(
          nextInt(rng, 2) === 0 ? NASTY[nextInt(rng, NASTY.length)] : other[otherKey],
        )
      }
      tally(counts, checkUntrusted(JSON.stringify(root)))
    }
    expect(counts.ok).toBeGreaterThan(100)
    expect(counts.broken).toBeGreaterThan(100)
  })

  test('글자를 바꾸고 지우고 끼워 넣는다', SLOW, () => {
    const garble = (text: string, rng: RngState) => {
      const at = nextInt(rng, text.length)
      const cut = nextInt(rng, 3)
      const chars = '{}[]",:0123456789-.eE\\ntrufalse\u0000한'
      return text.slice(0, at) + chars[nextInt(rng, chars.length)] + text.slice(at + cut)
    }
    // 자취가 글의 대부분이라 짧게 줄여 다른 항목이 자주 맞게 한다
    const text = textOf(randomSave(7)).replace(/"trail":"[^"]*"/, '"trail":""')
    for (let seed = 0; seed < 5000; seed++) {
      const rng = createRng(nextUint32(createRng(seed)))
      let broken = text
      for (let i = 1 + nextInt(rng, 3); i > 0; i--) broken = garble(broken, rng)
      checkUntrusted(broken)
    }
  })

  test('원형을 더럽히지 않는다', () => {
    checkUntrusted(edited(() => {}).replace('{', '{"__proto__":{"level":3,"dirty":1},'))
    expect(({} as Record<string, unknown>).dirty).toBeUndefined()
    // 원형에서 온 값은 있는 것으로 치지 않는다
    expect(checkUntrusted('{"version":1,"__proto__":{"level":3}}')).toBe('broken')
  })
})

// ── 넓힌 성장(spec/growth.md의 9.2절) ──

describe('넓힌 성장의 저장', () => {
  const base = () => ({ ...randomSave(1, { beaten: ['boss.charMother'], wedgesDriven: 1 }) })
  const empty = (): GrowthSave => ({
    attributes: {
      ...{ 'attribute.might': 0, 'attribute.grit': 0, 'attribute.deft': 0 },
      ...{ 'attribute.ember': 0, 'attribute.quenching': 0 },
    },
    ...{ ranks: {}, branches: {}, passives: {}, worn: {}, goods: {} },
    ...{ stash: new Array(48).fill(null), quick: [null, null, null, null], slot3: null, marks: [] },
  })
  /** 레벨 5, 쐐기 하나. 스킬 둘을 가졌다 */
  const withGrowth = (growth: Record<string, unknown>, rest: Record<string, unknown> = {}) => {
    const { growth: _, ...save } = base()
    return read(
      JSON.stringify({
        ...{ ...save, level: 5, xp: 0, engravings: [null, null, null, null, null] },
        skills: {
          owned: ['skill.anvilStance', 'skill.ringIron'],
          slots: ['skill.ringIron', null, null],
        },
        ...rest,
        growth: { ...empty(), ...growth },
      }),
    )
  }
  const belt = { slot: 'slot.belt', tier: 'blackIron', itemLevel: 3, affixes: [] }

  test('모두 처음 값이면 칸을 쓰지 않고, 옛 16칸 저장은 고침 없이 24칸이 된다', () => {
    const save = createNewSave(1)
    expect(JSON.parse(textOf(save)).bag).toHaveLength(16)
    expect(read(textOf(save)).save.bag).toHaveLength(24)
    expect(withGrowth({}).save).not.toHaveProperty('growth')
    expect(textOf({ ...save, growth: empty() })).toBe(textOf(save))
  })

  test('무작위 저장에 새 것이 고루 들어 있다', () => {
    const seen = new Set<string>()
    for (let seed = 0; seed < 300; seed++) {
      const { growth, bag } = randomSave(seed)
      for (const item of [...bag, ...(growth?.stash ?? []), ...Object.values(growth?.worn ?? {})]) {
        if (item) seen.add(item.tier).add(item.slot)
      }
      for (const [key, value] of Object.entries(growth ?? {})) {
        if (value && Object.values(value).some((each) => each)) seen.add(key)
      }
      if (growth?.slot3) seen.add('slot3')
    }
    for (const id of ['named', 'quenchSteel', 'slot.nameTag', 'attributes', 'ranks', 'branches']) {
      expect(seen).toContain(id)
    }
    for (const id of ['worn', 'stash', 'goods', 'quick', 'slot3', 'marks'])
      expect(seen).toContain(id)
  })

  test('객체가 아니면 성장만 버린다', () => {
    const { growth: _, ...save } = base()
    for (const growth of [null, 3, 'x', []]) {
      const result = read(JSON.stringify({ ...save, growth }))
      expect(result.repairs).toEqual(['growth'])
      expect(result.save).toEqual(save)
    }
  })

  test('능력치의 합이 레벨이 준 것보다 많으면 모두 돌려준다', () => {
    // 레벨 5는 12점이고 하나에 9점까지다
    const fits = { ...empty().attributes, 'attribute.might': 9, 'attribute.grit': 3 }
    expect(withGrowth({ attributes: fits }).save.growth?.attributes).toEqual(fits)
    const over = { ...fits, 'attribute.grit': 4 }
    const result = withGrowth({ attributes: over })
    expect(result.save).not.toHaveProperty('growth')
    expect(result.repairs).toContain('growth.attributes')
    const tall = { ...empty().attributes, 'attribute.might': 10 }
    expect(withGrowth({ attributes: tall }).save.growth?.attributes['attribute.might']).toBe(9)
  })

  test('스킬 점수를 넘으면 단계와 갈래와 지속 효과를 비우고 배운 스킬도 거둔다', () => {
    // 레벨 5와 쐐기 하나면 5점이다. 제단의 스킬은 1단계가 거저고, 배운 스킬은 1단계부터 한 점씩 든다
    const learned = {
      skills: {
        owned: ['skill.hammerRush', 'skill.ringIron'],
        slots: ['skill.hammerRush', 'skill.ringIron', null],
      },
    }
    const ranks = { 'skill.hammerRush': 3, 'skill.ringIron': 3 }
    const fits = withGrowth({ ranks, branches: { 'skill.ringIron': 'b' } }, learned)
    expect(fits.repairs).toEqual([])
    expect(fits.save.growth).toMatchObject({ ranks, branches: { 'skill.ringIron': 'b' } })
    const over = withGrowth(
      { ranks, branches: { 'skill.ringIron': 'b' }, passives: { 'passive.callus': 1 } },
      learned,
    )
    expect(over.save).not.toHaveProperty('growth')
    expect(over.save.skills).toEqual({
      ...{ owned: ['skill.ringIron'], slots: [null, 'skill.ringIron', null] },
    })
    // 레벨 5에는 3단계까지다. 배우는 레벨이 모자란 스킬은 갖지 않은 것이다
    const tall = withGrowth({ ranks: { 'skill.ringIron': 9 } })
    expect(tall.save.growth?.ranks).toEqual({ 'skill.ringIron': 3 })
    const early = withGrowth({}, { skills: { ...learned.skills, owned: ['skill.emberCloak'] } })
    expect(early.save.skills.owned).toEqual([])
  })

  test('갖지 않은 스킬의 단계, 2단계가 안 된 갈래, 겹친 빠른 칸을 버린다', () => {
    const { save, repairs } = withGrowth({
      ranks: { 'skill.sparkCast': 2 },
      branches: { 'skill.ringIron': 'a' },
      quick: ['good.salve', 'good.salve', 'good.none', null],
    })
    expect(save.growth?.ranks).toEqual({})
    expect(save.growth?.branches).toEqual({})
    expect(save.growth?.quick).toEqual(['good.salve', null, null, null])
    expect(repairs).toContain('growth.branches.skill.ringIron')
  })

  test('2단계의 갈래 셋은 그대로 열린다', () => {
    for (const branch of ['a', 'b', 'c']) {
      const it = withGrowth({
        ranks: { 'skill.ringIron': 2 },
        branches: { 'skill.ringIron': branch },
      })
      expect(it.repairs).toEqual([])
      expect(it.save.growth?.branches).toEqual({ 'skill.ringIron': branch })
    }
  })

  test('넷째 칸은 쐐기를 박은 뒤에 가진 것만, 앞의 셋과 겹치지 않게 든다', () => {
    expect(withGrowth({ slot3: 'skill.anvilStance' }).save.growth?.slot3).toBe('skill.anvilStance')
    expect(withGrowth({ slot3: 'skill.ringIron' }).save).not.toHaveProperty('growth')
    const none = { foremen: { beaten: [], wedgesDriven: 0 } }
    const early = withGrowth({ slot3: 'skill.anvilStance' }, none)
    expect(early.save).not.toHaveProperty('growth')
  })

  test('물건은 상한까지, 표식은 24개까지, 새 부위는 제 자리에만', () => {
    const { save } = withGrowth({
      goods: { 'good.salve': 99, 'good.returnCord': 99, 'material.ironScale': 5000, x: 1 },
      marks: [...new Array(30).fill({ kind: 'star', x: 5, z: 6 }), { kind: 'none', x: 1, z: 1 }],
      worn: { 'slot.belt': belt, 'slot.hood': belt },
    })
    // 일곱 주머니를 벗은 뒤에도 남는 몫과 잡화상의 보탬(둘)까지다
    expect(save.growth?.goods).toEqual({
      ...{ 'good.salve': 9, 'good.returnCord': 6, 'material.ironScale': 999 },
    })
    expect(save.growth?.marks).toHaveLength(24)
    expect(save.growth?.worn).toEqual({ 'slot.belt': belt })
  })

  test('이름쇠는 부위와 계열이 맞아야 하고, 아니면 담금강이 된다', () => {
    const affixes = [
      { id: 'affix.damage', value: 4 },
      { id: 'affix.crit', value: 3 },
      { id: 'affix.attackSpeed', value: 3 },
    ]
    const named = {
      ...{ slot: 'slot.head', head: 'head.broad', tier: 'named', itemLevel: 5, affixes },
      ...{ unique: 'unique.ninthStroke', locked: true },
    }
    const stash = (item: unknown) => [item, ...new Array(47).fill(null)]
    expect(withGrowth({ stash: stash(named) }).save.growth?.stash[0]).toEqual(named)
    const wrong = withGrowth({ stash: stash({ ...named, head: 'head.pick' }) }).save.growth
      ?.stash[0]
    expect(wrong).toMatchObject({ tier: 'quenchSteel', locked: true })
    expect(wrong).not.toHaveProperty('unique')
  })
})
