// 화면 하나를 조립해 돌린다. sim(또는 고정 장면), render, 루프, 성능 기록을 잇는다.
import {
  ARENA_BELL,
  ARENA_CHUNKS,
  ARENA_DISTRICT,
  ARENA_GROUND,
  ARENA_STRUCTURES,
} from '../data/world/arena.ts'
import { createRenderer } from '../render/index.ts'
import type { Renderer, RenderSettings, RenderView, RenderWorld } from '../render/types.ts'
import { CAMERA_DISTANCE } from '../shared/camera.ts'
import type { HeadId, RattleId } from '../shared/ids.ts'
import type { Command, SimEvent, Vec2 } from '../shared/types.ts'
import { type ArenaOptions, createArenaWorld } from '../sim/arena/world.ts'
import { createRecordedSim, type Replay } from '../sim/replay.ts'
import type { SaveData } from '../sim/save/schema.ts'
import type { Sim } from '../sim/sim.ts'
import { drawChecked } from './drawGuard.ts'
import { createLoop, type Loop } from './loop.ts'
import { createPerfRecorder, type PerfRecorder } from './perf.ts'
import { pickGround } from './pickGround.ts'

/** 무엇을 돌리고 어떤 설정으로 그릴지 */
export interface Stage {
  world: RenderWorld
  settings: RenderSettings
  sim: Sim & { readonly view: RenderView }
  /** 고정 장면은 명령을 받지 않아 기록이 없다 */
  recording: { exportReplay(): Replay } | null
  /** 지금의 회차를 저장할 모양으로 낸다. 회차가 없는 방에는 없다 */
  exportSave?(): SaveData
}

export interface Session {
  stage: Stage
  renderer: Renderer
  loop: Loop
  perf: PerfRecorder
  /** 다음 틱에 넣을 명령을 쌓는다 */
  queue(command: Command): void
  /** 마지막으로 그린 화면의 점(CSS px)이 가리키는 땅. 플레이어의 발과 같은 높이다 */
  pickGround(screenX: number, screenY: number): Vec2
  /** 카메라가 앞서갈 커서의 자리(CSS px) */
  setCursor(screenX: number, screenY: number): void
}

/** 사람이 하는 게임에서만 붙이는 것. 고정 장면은 쓰지 않는다 */
export interface SessionHooks {
  input: { collect(): void; takeForTick(): readonly Command[] }
  /** 그리기 전에 프레임마다 한 번 */
  present(view: RenderView, events: readonly SimEvent[]): void
  /** 창이 250 ms 넘게 멈춰 있었다 */
  onFrameGap(): void
}

export interface ArenaStageOptions extends ArenaOptions {
  head?: HeadId
  rattle?: RattleId | null
}

/** 전투 방(06의 17.3절 arena). 파도는 sim이 진행한다 */
export function createArenaStage(
  runSeed: number,
  quality: RenderSettings['quality'],
  { head, rattle, ...options }: ArenaStageOptions = {},
): Stage {
  const world: RenderWorld = {
    ...createArenaWorld(options),
    ground: ARENA_GROUND,
    districts: [{ id: ARENA_DISTRICT, bell: ARENA_BELL, chunks: ARENA_CHUNKS }],
    structures: ARENA_STRUCTURES,
  }
  const stage = createPlayStage(runSeed, quality, world)
  // 명령으로 골라야 기록에 남아 그대로 재생된다
  if (head) stage.sim.applyPaused([{ type: 'chooseHead', head }])
  if (rattle) stage.sim.applyPaused([{ type: 'wearRattle', ring: 0, rattle }])
  return stage
}

/** 남기는 기록의 길이. 앞이 잘리면 처음부터 재생할 수 없어 한 번 앉아 노는 시간보다 길게 둔다. 1시간 */
const RECORD_TICKS = 216_000

/** sim이 도는 장면의 기본 설정. `world`는 sim과 render가 함께 읽는다 */
export function createPlayStage(
  runSeed: number,
  quality: RenderSettings['quality'],
  world: RenderWorld,
  save?: SaveData,
): Stage {
  const recorded = createRecordedSim({
    ...{ build: import.meta.env.MODE, runSeed, world, save },
    maxTicks: RECORD_TICKS,
  })
  return {
    world,
    settings: {
      quality,
      gamma: 1,
      readable: false,
      cameraDistance: CAMERA_DISTANCE,
      shake: 1,
      cursorLead: true,
      hitFlash: 1,
      slowmoLook: true,
      dynamicResolution: true,
      fixedBuffer: null,
    },
    sim: recorded.sim,
    recording: recorded,
    ...(recorded.sim.view.run && { exportSave: recorded.sim.exportSave }),
  }
}

/** 멈춘 루프로 시작한다. 부르는 쪽이 `loop.resume`으로 돌린다 */
export function startSession(
  canvas: HTMLCanvasElement,
  stage: Stage,
  hooks?: SessionHooks,
): Session {
  const { sim } = stage
  const renderer = createRenderer(canvas, stage.world, stage.settings)
  const perf = createPerfRecorder()
  const nothing: readonly Command[] = []
  let queued: Command[] = []
  let firstDraw = true
  const camera = { x: 0, z: 0 }

  const loop = createLoop({
    sim: {
      view: sim.view,
      step(commands) {
        const start = performance.now()
        sim.step(commands)
        perf.simStep(performance.now() - start)
      },
      applyPaused: sim.applyPaused,
      drainEvents: sim.drainEvents,
    },
    input: {
      collect() {
        hooks?.input.collect()
      },
      takeForTick() {
        const typed = hooks?.input.takeForTick() ?? nothing
        if (queued.length === 0) return typed
        const commands = [...queued, ...typed]
        queued = []
        return commands
      },
    },
    takeMenuCommands: () => [],
    consume(view, events) {
      renderer.consume(events)
      hooks?.present(view, events)
    },
    draw(view, alpha) {
      const { x, z, px, pz } = view.player
      camera.x = px + (x - px) * alpha
      camera.z = pz + (z - pz) * alpha
      // 도는 동안에는 해시를 구하는 시간이 성능 측정에 섞이므로 첫 프레임과 멈춘 프레임만 본다
      if (
        (import.meta.env.DEV || import.meta.env.MODE === 'verify') &&
        (firstDraw || !loop.running)
      ) {
        firstDraw = false
        drawChecked(sim.hash, () => renderer.draw(view, alpha))
        return
      }
      renderer.draw(view, alpha)
    },
    isHeld: () => renderer.waiting ?? false,
    onFrameGap() {
      // 고정 장면은 재는 중이라 멈추지 않는다. 벌어진 간격은 perf에 그대로 남는다(06의 4.3절)
      if (hooks) hooks.onFrameGap()
      else if (stage.recording) loop.pause()
    },
  })

  const resize = () => {
    renderer.resize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio)
  }
  resize()
  window.addEventListener('resize', resize)

  let last: number | null = null
  const onFrame = (now: number) => {
    const start = performance.now()
    loop.frame(now)
    if (last !== null) perf.frame(now - last, performance.now() - start)
    last = now
    // 프레임이 예외로 끝나면 다시 걸지 않는다. 같은 오류를 매 프레임 되풀이하지 않는다
    requestAnimationFrame(onFrame)
  }
  requestAnimationFrame(onFrame)

  return {
    stage,
    renderer,
    loop,
    perf,
    queue(command) {
      queued.push(command)
    },
    pickGround(x, y) {
      // 커서 선행으로 카메라가 플레이어에게서 비켜 있으면 render가 본 땅이 기준이다
      const { x: focusX, z: focusZ } = renderer.focus ?? camera
      const pose = { x: focusX, z: focusZ, distance: stage.settings.cameraDistance }
      return pickGround(pose, x, y, canvas.clientWidth, canvas.clientHeight)
    },
    setCursor(x, y) {
      renderer.setCursor?.((2 * x) / canvas.clientWidth - 1, (2 * y) / canvas.clientHeight - 1)
    },
  }
}
