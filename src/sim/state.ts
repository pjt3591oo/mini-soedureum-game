import { playerHealth } from '../data/balance.ts'
import { PLAYER_RADIUS } from '../data/player.ts'
import { createAiRng, createLootRng, type RngState } from '../shared/rng.ts'
import type { DeepReadonly } from '../shared/types.ts'
import type { SparkPop } from './ai/deepFoes.ts'
import { EnemyState } from './ai/enemyState.ts'
import type { ForemanState } from './ai/foremanState.ts'
import type { Flight } from './combat/fling.ts'
import { gateStand } from './delve/offer.ts'
import type { EndingState } from './ending.ts'
import {
  BranchFieldState,
  FieldState,
  FoeFieldState,
  HazardState,
  JobFieldState,
  MothState,
  ProjectileState,
} from './entities.ts'
import { PlayerState } from './player/playerState.ts'
import { OrbState } from './pond/orbs.ts'
import {
  createRunState,
  DropState,
  dressPlayer,
  landProgressOf,
  type RunState,
  returnSpot,
} from './pond/run.ts'
import { Pool } from './pools.ts'
import { createNewSave, type SaveData, unpackRng } from './save/schema.ts'
import { createStreet, streetIn, streetSpot } from './street/state.ts'
import { streetWorld } from './street/world.ts'
import type { WaveData } from './view.ts'
import { placeBody } from './world/collide.ts'
import { createLandState, type LandState, openWorld } from './world/land.ts'
import type { SimWorld } from './world/world.ts'

export { PlayerState }

/** 상태에 쓰는 클래스. `hashState`는 여기 없는 클래스의 객체를 만나면 실패한다 */
export const STATE_CLASSES = [
  PlayerState,
  Pool,
  EnemyState,
  HazardState,
  FieldState,
  ProjectileState,
  DropState,
  MothState,
  OrbState,
  JobFieldState,
  BranchFieldState,
  FoeFieldState,
] as const

/** 풀의 크기(06의 6.3절) */
export const POOL_SIZES = { enemies: 240, hazards: 32, fields: 64, projectiles: 64 } as const

export interface WaveState extends WaveData {
  /** 디버그로 멈췄다 */
  held: boolean
}

/** sim의 상태 전부. 여기 있는 값은 모두 해시에 들어간다 */
export interface SimState {
  tick: number
  playTicks: number
  rng: { loot: RngState; ai: RngState }
  /** 남은 슬로모 틱. 0보다 크면 3틱에 1틱만 세계 틱이다 */
  slowmoLeft: number
  /** 세계 틱의 간격 안에서 이 틱의 순번 */
  slowmoPhase: 0 | 1 | 2
  /** 세계 틱의 간격. 슬로모 중에는 3 */
  worldTickSpan: 1 | 3
  /** 적·투사체·장판 시스템이 이 틱에 도는가 */
  worldTicks: boolean
  player: PlayerState
  enemies: Pool<EnemyState>
  hazards: Pool<HazardState>
  fields: Pool<FieldState>
  projectiles: Pool<ProjectileState>
  /** 쓰러진 부싯돌이가 남긴 터짐(ai/deepFoes.ts). 처음 쓰러질 때 생긴다 */
  pops?: SparkPop[]
  /** 날아가는 몸(combat/fling.ts). 처음 날 때 생긴다 */
  flights?: Flight[]
  /** 나가 있는 공격 토큰의 수 */
  tokens: { melee: number; shoot: number }
  /** 안전 상태. 매 틱 끝에 다시 계산한다 */
  safe: boolean
  /** 전투 방이 아니면 null */
  wave: WaveState | null
  /** 생성한 월드의 문과 둑. 전투 방에는 이 칸이 없어 M1의 기록과 해시가 그대로다 */
  land?: LandState
  /** 회차의 진행과 성장. `land`와 함께 있다 */
  run?: RunState
  /** 나와 있는 도편수. 터에 처음 다가갈 때 생기고, 거두거나 꺾으면 null이다 */
  boss?: ForemanState | null
  /** 그을음나방 128마리. 떼가 처음 깰 때 만든다 */
  moths?: Pool<MothState>
  /** 남아 도는 고유 스킬(combat/jobSkills). 처음 쓸 때 만든다 */
  jobFields?: Pool<JobFieldState>
  /** 갈래 c가 남긴 것(combat/branches.ts). 처음 쓸 때 만든다 */
  branchFields?: Pool<BranchFieldState>
  /** 적이 땅에 남긴 불씨와 불과 그을음(ai/foeFields.ts). 처음 남길 때 만든다 */
  foeFields?: Pool<FoeFieldState>
  /** 그 불에 다시 데기까지의 세계 틱 */
  foeBurn?: number
  /** 종이 백열에 닿은 뒤. 있으면 다른 것은 모두 멈춘다(sim/ending.ts) */
  ending?: EndingState
}

/** `save`를 주면 그 저장에서 잇는다. 회차 시드는 저장의 것이다. 전투 방은 저장을 읽지 않는다 */
export function createState(
  runSeed: number,
  world: SimWorld,
  save: DeepReadonly<SaveData> = createNewSave(runSeed),
): SimState {
  const { land } = world
  const { start } = world.def
  const player = new PlayerState(start.x, start.z, playerHealth(1, 1))
  player.boilWait = world.arena?.firstBoilTicks ?? 0
  const run = land && createRunState(land.layout, save)
  if (run && save.street) {
    const { foremen, echo, street } = save
    run.street = createStreet(POOL_SIZES.enemies, foremen.beaten, echo?.tier ?? 0, street)
  }
  if (land && run) {
    dressPlayer(player, run, save)
    const at = save.delve?.at
    const street = streetIn(run)
    if (street) {
      Object.assign(player, streetSpot(street))
      placeBody(streetWorld(), player, PLAYER_RADIUS)
      player.y = 0
    } else {
      Object.assign(player, at ? gateStand(at) : returnSpot(land.layout, run.lastTouched))
      placeBody(
        openWorld(world, createLandState(land, 0, landProgressOf(save))),
        player,
        PLAYER_RADIUS,
      )
      player.y = land.heightAt(player.x, player.z)
    }
    player.bankDepth = 0
    player.px = player.x
    player.py = player.y
    player.pz = player.z
  }
  return {
    tick: 0,
    playTicks: run ? save.playTicks : 0,
    rng: run
      ? { loot: unpackRng(save.lootRng), ai: createAiRng(save.runSeed, save.playTicks) }
      : { loot: createLootRng(runSeed), ai: createAiRng(runSeed, 0) },
    slowmoLeft: 0,
    slowmoPhase: 0,
    worldTickSpan: 1,
    worldTicks: true,
    player,
    enemies: new Pool(POOL_SIZES.enemies, () => new EnemyState()),
    hazards: new Pool(POOL_SIZES.hazards, () => new HazardState()),
    fields: new Pool(POOL_SIZES.fields, () => new FieldState()),
    projectiles: new Pool(POOL_SIZES.projectiles, () => new ProjectileState()),
    tokens: { melee: 0, shoot: 0 },
    safe: true,
    wave: world.arena ? firstWave(world.arena.firstWaveTicks) : null,
    ...(land && run
      ? { land: createLandState(land, POOL_SIZES.enemies, landProgressOf(save)), run }
      : {}),
  }
}

export const firstWave = (restLeft: number): WaveState => ({
  number: 0,
  size: 'small',
  phase: 'rest',
  left: 0,
  total: 0,
  restLeft,
  held: false,
})
