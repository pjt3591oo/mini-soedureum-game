import { ARENA_DISTRICT } from '../data/world/arena.ts'
import { hashState } from '../shared/hash.ts'
import type { Command, DeepReadonly, MenuCommand, SimEvent } from '../shared/types.ts'
import { anvilsOf } from './ai/bellowsYard.ts'
import { platesOf } from './ai/bellPlates.ts'
import { tickEffects } from './combat/effects.ts'
import { resolveFlask } from './combat/flask.ts'
import { resolveQuench } from './combat/quench.ts'
import { tickTempers } from './combat/tempers.ts'
import { createContext } from './context.ts'
import { tickEnding } from './ending.ts'
import type { BranchFieldState, FoeFieldState, JobFieldState, MothState } from './entities.ts'
import { exportRun } from './pond/run.ts'
import {
  createBossView,
  createEndingView,
  createFacilitiesView,
  createRunView,
} from './pond/view.ts'
import type { SaveData } from './save/schema.ts'
import { createState, type SimState, STATE_CLASSES } from './state.ts'
import { actPlayer } from './systems/actPlayer.ts'
import { advanceClocks } from './systems/advanceClocks.ts'
import { applyCommands } from './systems/applyCommands.ts'
import { finishTick } from './systems/finishTick.ts'
import { moveAll } from './systems/moveAll.ts'
import { resolveEnemyHits } from './systems/resolveEnemyHits.ts'
import { resolvePlayerHits } from './systems/resolvePlayerHits.ts'
import { settleDeaths } from './systems/settleDeaths.ts'
import { thinkEnemies } from './systems/thinkEnemies.ts'
import { tickFieldsAndStatus } from './systems/tickFieldsAndStatus.ts'
import { updateFlowField } from './systems/updateFlowField.ts'
import { updateHeat } from './systems/updateHeat.ts'
import { updatePacks } from './systems/updatePacks.ts'
import { updateWorld } from './systems/updateWorld.ts'
import type { SimView, TransformData } from './view.ts'
import type { SimWorld } from './world/world.ts'

export interface SimOptions {
  runSeed: number
  world: SimWorld
  /** 이을 저장. 땅이 있는 월드만 읽는다. 있으면 `runSeed` 대신 저장의 시드를 쓴다 */
  save?: DeepReadonly<SaveData>
  /** 틱이 끝날 때마다 상태를 보여 준다. 불변식을 보는 시험과 봇만 쓴다 */
  trace?: (state: DeepReadonly<SimState>) => void
}

export interface Sim {
  /** 읽기 전용. 같은 객체가 계속 최신 상태를 비춘다 */
  readonly view: SimView
  /** 1틱 진행한다 */
  step(commands: readonly Command[]): void
  /** 틱을 올리지 않고 메뉴 명령만 처리한다 */
  applyPaused(commands: readonly MenuCommand[]): void
  /** 마지막 호출 뒤에 쌓인 이벤트. 배열은 다음 호출 때 다시 쓰므로 보관하지 않는다 */
  drainEvents(): readonly SimEvent[]
  /** 상태 전체의 32비트 해시. 아직 꺼내지 않은 이벤트는 상태가 아니라 섞지 않는다 */
  hash(): number
}

export interface SavingSim extends Sim {
  /** 지금을 저장으로 옮긴 새 객체. 상태를 바꾸지 않는다. 회차가 없는 전투 방이면 던진다 */
  exportSave(): SaveData
}

export function createSim({ runSeed, world, save, trace }: SimOptions): SavingSim {
  const state = createState(runSeed, world, save)
  const view = createView(state, world)
  let pending: SimEvent[] = []
  let drained: SimEvent[] = []
  const ctx = createContext(state, world, (event) => pending.push(event))

  return {
    view,
    step(commands) {
      // 순서는 06의 6.4절
      copyPrevious(state.player)
      if (state.ending) {
        // 시간이 멈췄다. 모두 제자리에 그려지게 직전 값만 맞춘다
        for (const enemy of state.enemies.items) if (enemy.alive) copyPrevious(enemy)
        for (const moth of state.moths?.items ?? []) if (moth.alive) copyPrevious(moth)
        for (const shot of state.projectiles.items) if (shot.alive) copyPrevious(shot)
        tickEnding(ctx, state.ending, commands)
        trace?.(state)
        return
      }
      applyCommands(ctx, commands)
      advanceClocks(state)
      tickTempers(ctx)
      tickEffects(ctx)
      const { worldTicks } = state
      // 슬로모 중에는 화면이 세계 틱 사이를 이어 그리므로, 적의 직전 값은 세계 틱에만 옮긴다(06의 16.2절)
      if (worldTicks) {
        for (const enemy of state.enemies.items) if (enemy.alive) copyPrevious(enemy)
        for (const moth of state.moths?.items ?? []) if (moth.alive) copyPrevious(moth)
        for (const shot of state.projectiles.items) if (shot.alive) copyPrevious(shot)
      }
      ctx.bodies.rebuild()
      updatePacks(ctx)
      updateFlowField(ctx)
      if (worldTicks) thinkEnemies(ctx)
      actPlayer(ctx)
      moveAll(ctx)
      resolvePlayerHits(ctx)
      resolveQuench(ctx)
      resolveFlask(ctx)
      if (worldTicks) {
        resolveEnemyHits(ctx)
        tickFieldsAndStatus(ctx)
      }
      updateHeat(ctx)
      settleDeaths(ctx)
      updateWorld(ctx)
      finishTick(ctx)
      trace?.(state)
    },
    applyPaused(commands) {
      applyCommands(ctx, commands)
    },
    drainEvents() {
      const events = pending
      pending = drained
      pending.length = 0
      drained = events
      return events
    },
    hash: () => hashState(state, STATE_CLASSES),
    exportSave: () => exportRun(state),
  }
}

function copyPrevious(body: TransformData): void {
  body.px = body.x
  body.py = body.y
  body.pz = body.z
  body.pfacing = body.facing
}

const NO_MOTHS: MothState[] = []
const NO_JOB_FIELDS: JobFieldState[] = []
const NO_BRANCH_FIELDS: BranchFieldState[] = []
const NO_FOE_FIELDS: FoeFieldState[] = []

/** 한 번만 만든다 */
function createView(state: SimState, world: SimWorld): SimView {
  const { land } = world
  const boss = createBossView(state)
  const ending = createEndingView(state)
  return {
    time: {
      get tick() {
        return state.tick
      },
      get worldTickAge() {
        return state.slowmoPhase
      },
      get worldTickSpan() {
        return state.worldTickSpan
      },
    },
    player: state.player,
    enemies: state.enemies.items,
    // 떼가 처음 깰 때 생긴다
    get moths() {
      return state.moths?.items ?? NO_MOTHS
    },
    hazards: state.hazards.items,
    fields: state.fields.items,
    projectiles: state.projectiles.items,
    get jobFields() {
      return state.jobFields?.items ?? NO_JOB_FIELDS
    },
    get branchFields() {
      return state.branchFields?.items ?? NO_BRANCH_FIELDS
    },
    get foeFields() {
      return state.foeFields?.items ?? NO_FOE_FIELDS
    },
    drops: state.run?.drops.items ?? [],
    orbs: state.run?.orbs.items ?? [],
    world: {
      get sootStage() {
        return state.land?.sootStage ?? 3
      },
      banks: state.land?.banks ?? {
        'bank.charWood': false,
        'bank.slagFlat': false,
        'bank.coldRidge': false,
        'bank.courtyard': false,
      },
      // 전투 방의 곁종은 규칙으로만 울려 있다. 그림은 그을음 3단의 어둠을 그대로 쓴다
      districts: state.run?.districts ?? (state.wave ? { [ARENA_DISTRICT]: null } : {}),
      gates: state.land?.gates ?? {},
      windZones: land?.layout.windZones ?? [],
      ...(state.run && {
        facilities: createFacilitiesView(
          state,
          state.run,
          chestsOf(land),
          anvilsOf(land?.layout).length,
          platesOf(land?.layout).length,
          land?.layout.heatables.filter(({ kind }) => kind === 'wedge').length,
        ),
      }),
    },
    run: state.run ? createRunView(state, state.run, world) : null,
    get boss() {
      return state.boss?.fighting ? boss : null
    },
    get ending() {
      return state.ending ? ending : null
    },
    // 되살아나면 새 객체로 바뀌므로 볼 때마다 찾는다
    get wave() {
      return state.wave
    },
  }
}

const chestsOf = (land: SimWorld['land']) =>
  (land?.layout.usables ?? []).filter(({ kind }) => kind === 'chest').map(({ poi }) => poi)
