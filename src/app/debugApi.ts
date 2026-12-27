// 디버그 API(06의 17.1절). 개발 빌드와 검증용 빌드에만 있고 main.tsx가 동적으로 가져온다.
import type { LookReport } from '../render/look/lookReport.ts'
import type { Quality, RenderStats } from '../render/types.ts'
import type { BossId, EliteId, EnemyId, HeatBand, Medium } from '../shared/ids.ts'
import type { Command, DebugCommand, MenuCommand, Vec2 } from '../shared/types.ts'
import { playReplay, type Replay } from '../sim/replay.ts'
import type { BoilData, PlayerMotion, SimView, WaveView, WorldView } from '../sim/view.ts'
import type { PerfRecorder, PerfSamples } from './perf.ts'
import { variantOf } from './scenarios.ts'
import type { Session } from './session.ts'
import type { UrlParams } from './urlParams.ts'

/** JSON으로 바꿀 수 있는 요약 */
export interface DebugSnapshot {
  tick: number
  hash: number
  running: boolean
  /** 주소에서 읽은 값 */
  params: UrlParams
  variant: string
  player: {
    x: number
    z: number
    motion: PlayerMotion
    /** 0~100 */
    heat: number
    band: HeatBand
    boil: BoilData
    lightRadius: number
    health: number
    healthMax: number
    flask: number
    tempers: { kind: string; stage: number }[]
    rolls: number
    facing: number
  }
  /** 전투 방이 아니면 null */
  wave: WaveView | null
  /** 살아 있는 적. 가까운 순 */
  enemies: {
    id: EnemyId | BossId
    x: number
    z: number
    distance: number
    motion: string
    health01: number
    medium: Medium
    executable: boolean
  }[]
  hazards: number
  fields: number
  world: Pick<WorldView, 'sootStage' | 'districts'>
  perf: ReturnType<PerfRecorder['summary']>
  render: RenderStats
}

export interface DebugApi {
  /** 멈춘 상태에서 n틱 진행하고 한 번 그린다. 룩 장면은 시계가 고정돼 다시 그리기만 한다 */
  step(n: number): void
  snapshot(): DebugSnapshot
  /** sim의 뷰 그대로. 실제 입력으로 노는 도구가 화면 대신 읽는다 */
  view(): SimView
  /** 지금 화면의 점(CSS px)이 가리키는 땅 */
  pickGround(x: number, y: number): Vec2
  /** 조작은 다음 틱에, 메뉴 명령과 `debug`는 바로 처리한다 */
  exec(command: Command | MenuCommand | DebugCommand): void
  teleport(x: number, z: number): Promise<void>
  spawn(
    id: EnemyId,
    x: number,
    z: number,
    opts?: { medium?: Medium; elite?: EliteId; level?: number; passive?: boolean },
  ): void
  setQuality(quality: Quality): void
  lookReport(): Promise<LookReport>
  /** 셰이더와 청크 준비가 끝날 때. `__game`은 그 전에 생기므로 그리거나 재기 전에 기다린다 */
  ready(): Promise<void>
  /** 부를 때마다 앞 구간을 닫아 돌려주고 새 구간을 연다 */
  perf(): PerfSamples
  exportReplay(): string
  playReplay(json: string): Promise<number>
}

declare global {
  interface Window {
    __game?: DebugApi
  }
}

/**
 * 디버그 API를 먼저 내주고, 장면은 준비가 끝난 뒤에 돌린다.
 * 준비를 기다렸다가 내주면 검사 도구가 "아직 준비 중"과 "시작하지 못함"을 가를 수 없다.
 * 전투 방은 화면과 입력도 함께 켜야 해서 `begin`을 따로 준다.
 */
export async function openDebugSession(
  session: Session,
  params: UrlParams,
  expose: (api: DebugApi) => void,
  begin: () => void = session.loop.resume,
): Promise<void> {
  expose(createDebugApi(session, params))
  await session.renderer.ready()
  if (params.scenario && !params.paused) begin()
}

const isMenuCommand = (command: Command): command is MenuCommand =>
  [
    ...['debug', 'revive', 'chooseHead', 'wearRattle', 'equip', 'salvage', 'equipSkill'],
    ...['takeRattle', 'setAssist', 'spendAttribute', 'spendSuggested', 'resetAttributes'],
    ...['rankSkill', 'chooseBranch', 'rankPassive', 'resetSkills', 'unequipSkill', 'engrave'],
    ...['unequip', 'moveItem', 'lockItem', 'sortBag', 'salvageMany', 'reforge', 'raiseTier'],
    ...['craftGood', 'setQuick', 'useGood', 'travel', 'placeMark', 'removeMark'],
    ...['setAutoSalvage', 'setLootFilter', 'salvageTiers'],
    ...['takeQuest', 'dropQuest', 'claimQuest', 'redrawBoard', 'spendTickets', 'takeFavor'],
    ...['finishFavor', 'wearTitle', 'wearGlow', 'enterEndless', 'takeBlessing'],
  ].includes(command.type)

function createDebugApi(session: Session, params: UrlParams): DebugApi {
  const { stage, renderer, loop, perf, queue } = session
  const { sim } = stage

  const requireSim = () => {
    if (!stage.recording) throw new Error(`${params.scenario} 장면은 고정 뷰라 명령을 받지 않는다`)
    return stage.recording
  }
  const exec: DebugApi['exec'] = (command) => {
    requireSim()
    // 틱을 올리지 않는 명령이라 도는 중에도 두 틱 사이에 넣을 수 있다
    if (isMenuCommand(command)) sim.applyPaused([command])
    else queue(command)
  }

  return {
    step(n) {
      if (!Number.isInteger(n) || n < 1) throw new Error(`step에는 1 이상의 정수를 준다(${n})`)
      loop.advance(n)
    },
    snapshot() {
      const { time, player, enemies, hazards, fields, world, wave } = sim.view
      const alive = (list: readonly { readonly alive: boolean }[]) =>
        list.filter((each) => each.alive).length
      return {
        tick: time.tick,
        hash: sim.hash(),
        running: loop.running,
        params,
        variant: variantOf(params),
        player: {
          x: player.x,
          z: player.z,
          motion: player.motion,
          heat: player.heat / 10,
          band: player.band,
          boil: { ...player.boil },
          lightRadius: player.lightRadius,
          health: player.health,
          healthMax: player.healthMax,
          flask: player.flask.charges,
          tempers: player.tempers.map(({ kind, stage }) => ({ kind, stage })),
          rolls: player.roll.charges,
          facing: player.facing,
        },
        wave: wave && { ...wave },
        enemies: enemies
          .filter((enemy) => enemy.alive)
          .map(({ id, x, z, motion, health01, medium, executable }) => ({
            id,
            x,
            z,
            distance: Math.hypot(x - player.x, z - player.z),
            motion,
            health01,
            medium,
            executable,
          }))
          .sort((a, b) => a.distance - b.distance),
        hazards: alive(hazards),
        fields: alive(fields),
        world: { sootStage: world.sootStage, districts: { ...world.districts } },
        perf: perf.summary(),
        render: renderer.stats(),
      }
    },
    view: () => sim.view,
    pickGround: session.pickGround,
    exec,
    async teleport(x, z) {
      exec({ type: 'debug', op: 'teleport', x, z })
      await renderer.ready()
    },
    spawn(enemy, x, z, opts = {}) {
      exec({ type: 'debug', op: 'spawn', enemy, x, z, ...opts })
    },
    setQuality(quality) {
      void renderer.setQuality(quality)
    },
    async lookReport() {
      const before = sim.hash()
      const report = await renderer.lookReport(variantOf(params))
      // 도는 장면은 재는 동안 틱이 흘러 해시가 저절로 바뀐다
      if (!loop.running && sim.hash() !== before) {
        throw new Error('render의 lookReport가 sim 상태를 고쳤다')
      }
      return report
    },
    ready: () => renderer.ready(),
    perf: () => perf.take(),
    exportReplay: () => JSON.stringify(requireSim().exportReplay()),
    async playReplay(json) {
      return playReplay(JSON.parse(json) as Replay, stage.world).finalHash
    },
  }
}
