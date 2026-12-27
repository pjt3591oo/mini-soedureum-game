// 06의 18.3절. 무작위 명령 10,000틱을 시드마다 돌리며 매 틱 불변식을 보고, 기록을 재생해 해시를 견준다.
import { describe, expect, test } from 'vitest'
import { HEAD_IDS } from '../data/heads.ts'
import { WORLD_DEF } from '../data/world/worldDef.ts'
import { HASH_INTERVAL_TICKS } from '../shared/constants.ts'
import { createRng, nextFloat, nextInt } from '../shared/rng.ts'
import type { Command, DeepReadonly, MoveDir } from '../shared/types.ts'
import { createArenaWorld } from './arena/world.ts'
import { createInvariants } from './invariants.ts'
import { READY_RATTLES } from './player/build.ts'
import { createRecordedSim, playReplay } from './replay.ts'
import type { SimState } from './state.ts'
import { createSimWorld, type SimWorld } from './world/world.ts'

const TICKS = 10_000

/** 진짜 놀이에 가깝게 섞은 무작위 명령. 적 쪽을 자주 겨눠 때리고 담그는 일이 실제로 일어난다 */
function randomRun(world: SimWorld, seed: number) {
  let state: DeepReadonly<SimState> | null = null
  const recorded = createRecordedSim({
    ...{ build: 'test', runSeed: seed, world },
    trace: (each) => {
      state = each
    },
  })
  const { sim } = recorded
  const { player, enemies } = sim.view
  const script = createRng(1_000 + seed)
  const invariants = createInvariants(world)
  const broken: string[] = []
  const hashes: number[] = []
  const seen = new Map<string, number>()

  const aim = (): Command => {
    const living = enemies.filter(({ alive }) => alive)
    const at = living.length > 0 ? living[nextInt(script, living.length)] : player
    const spread = () => Math.round((nextFloat(script) - 0.5) * 128)
    return {
      type: 'aim',
      x: Math.round(at.x * 32) + spread(),
      z: Math.round(at.z * 32) + spread(),
    }
  }
  const pick = (): Command => {
    switch (nextInt(script, 14)) {
      case 0:
      case 1:
        return { type: 'light', down: nextInt(script, 3) > 0 }
      case 2:
        return { type: 'heavy', phase: 'press' }
      case 3:
        return { type: 'heavy', phase: 'release' }
      case 4:
        return { type: 'roll' }
      case 5:
        return { type: 'use' }
      case 6:
        return nextInt(script, 4) === 0 ? { type: 'flask' } : { type: 'heavyCancel' }
      case 7:
        return { type: 'skill', slot: nextInt(script, 3) as 0 | 1 | 2 }
      case 8:
      case 9:
        return { type: 'move', dir: nextInt(script, 9) as MoveDir }
      default:
        return aim()
    }
  }

  sim.applyPaused([{ type: 'chooseHead', head: HEAD_IDS[seed % HEAD_IDS.length] }])
  // 네 회차에 하나는 방울 없이 돈다
  const rattle = [null, ...READY_RATTLES][seed % 4]
  sim.applyPaused([{ type: 'wearRattle', ring: 0, rattle }])
  for (let tick = 0; tick < TICKS; tick++) {
    if (player.motion === 'dead' && nextInt(script, 60) === 0) sim.applyPaused([{ type: 'revive' }])
    // 무작위 손으로는 끓음에 거의 닿지 않아 이따금 끓기 직전까지 올린다
    if (tick % 1_500 === 1_499 && player.heat < 980)
      sim.applyPaused([{ type: 'debug', op: 'heat', value: 980 }])
    sim.step(tick % 5 === 0 ? [pick(), pick()] : [])
    const events = sim.drainEvents()
    for (const { type } of events) seen.set(type, (seen.get(type) ?? 0) + 1)
    if (state) broken.push(...invariants(state, events))
    if ((tick + 1) % HASH_INTERVAL_TICKS === 0) hashes.push(sim.hash())
  }
  return { replay: recorded.exportReplay(), broken, hashes, finalHash: sim.hash(), seen }
}

const arena = createArenaWorld()

describe('무작위 명령 10,000틱', () => {
  const seen = new Set<string>()

  test.each([1, 2, 3, 4, 5, 6, 7, 8])(
    '시드 %i: 불변식이 서고, 재생한 해시가 구간마다 같다',
    (seed) => {
      const run = randomRun(arena, seed)
      expect(run.broken).toEqual([])
      const again = playReplay(JSON.parse(JSON.stringify(run.replay)), arena)
      expect(again.intervalHashes).toEqual(run.hashes)
      expect(again.finalHash).toBe(run.finalHash)
      for (const type of run.seen.keys()) seen.add(type)
    },
    20_000,
  )

  test('볼 일이 실제로 일어났다', () => {
    for (const type of [
      ...['hitLanded', 'enemyDied', 'waveCleared', 'shieldBroken', 'skillStruck', 'fieldStarted'],
      ...['quenched', 'boilOpened', 'boilEnded', 'temperGained', 'flaskUsed'],
      ...['playerHurt', 'playerDied', 'revived', 'telegraphCancelled'],
    ]) {
      expect(seen).toContain(type)
    }
  })

  test('곁종을 울리기 전의 월드에서는 열기가 990을 넘지 않는다', () => {
    const run = randomRun(createSimWorld({ def: WORLD_DEF }), 1)
    expect(run.broken).toEqual([])
    expect(run.seen.has('boilOpened')).toBe(false)
  })
})

describe('검사기는 어긋난 상태를 잡는다', () => {
  /** 판이 한창인 상태를 베껴 고친다 */
  const spoil = (change: (state: SimState) => void): string[] => {
    let state: SimState | null = null
    const recorded = createRecordedSim({
      ...{ build: 'test', runSeed: 1, world: arena },
      trace: (each) => {
        state = each as SimState
      },
    })
    const { sim } = recorded
    while (!sim.view.hazards.some(({ alive }) => alive)) sim.step([])
    if (!state) throw new Error('상태를 받지 못했다')
    const check = createInvariants(arena)
    expect(check(state, [])).toEqual([])
    change(state)
    return check(state, [])
  }

  test.each<[string, string, (state: SimState) => void]>([
    ['토큰이 샜다', 'melee 토큰', (s) => (s.tokens.melee += 1)],
    ['NaN', '플레이어의 x', (s) => (s.player.x = Number.NaN)],
    ['적의 NaN', '적의 자리', (s) => (s.enemies.items[0].z = Number.NaN)],
    ['소수 열기', '열기가 0.5', (s) => (s.player.heat = 0.5)],
    ['주인이 사라진 예고', '주인 없는 예고', (s) => (s.hazards.items[0].owner = null)],
    ['짧은 예고', '예고가', (s) => (s.hazards.items[0].total = 20)],
    ['벽 속의 플레이어', '묻혔다', (s) => (s.player.x = arena.colliders[0].x)],
  ])('%s', (_, text, change) => {
    const found = spoil((state) => {
      change(state)
      if (text === '묻혔다') state.player.z = arena.colliders[0].z
    })
    expect(found.join('\n')).toContain(text)
  })

  test('까닭 없이 사라진 열기', () => {
    const check = createInvariants(arena)
    let state: SimState | null = null
    const { sim } = createRecordedSim({
      ...{ build: 'test', runSeed: 1, world: arena },
      trace: (each) => {
        state = each as SimState
      },
    })
    sim.applyPaused([{ type: 'debug', op: 'heat', value: 600 }])
    sim.step([])
    if (!state) throw new Error('상태를 받지 못했다')
    expect(check(state, [])).toEqual([])
    ;(state as SimState).player.heat = 100
    expect(check(state, [])[0]).toContain('까닭 없이')
  })
})
