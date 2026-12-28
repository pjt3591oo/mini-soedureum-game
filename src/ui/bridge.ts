// signals 브리지(06의 13.1절). UI가 아는 sim은 여기서 만든 시그널뿐이다.
// 원시값만, 화면에 보이는 해상도로 양자화해 쓴다. 같은 값은 다시 그리게 하지 않는다.
import { batch, signal } from '@preact/signals'
import { BASE_RULES } from '../data/rules.ts'
import { CAMERA_DISTANCE, CAMERA_FOV, CAMERA_PITCH } from '../shared/camera.ts'
import { TICKS_PER_SEC } from '../shared/constants.ts'
import type { HeatBand, SkillId } from '../shared/ids.ts'
import { toRadians } from '../shared/math.ts'
import type { SimEvent } from '../shared/types.ts'
import type { SimView } from '../sim/view.ts'
import { createFoeTrack } from './foeTrack.ts'
import { createHints, type HintId } from './hints.ts'

/** 넷째는 첫째 쐐기를 박은 뒤에 열린다 */
const SLOTS = [0, 1, 2, 3] as const
export type PromptKind = 'none' | 'quench' | 'execute' | 'perfect'

const seconds = (ticks: number) => Math.ceil(ticks / TICKS_PER_SEC)
/** 0.1초 단위. 끝나기 직전에 0으로 보이지 않게 올린다 */
const tenths = (ticks: number) => Math.ceil((ticks * 10) / TICKS_PER_SEC) / 10

/** `hints`에 배열을 주면 그 안내는 이미 아는 것이라 띄우지 않는다 */
export function createBridge({ hints: withHints }: { hints: boolean | readonly string[] }) {
  const hud = {
    health: signal(0),
    healthMax: signal(1),
    /** 0~100, 0.5 단위 */
    heat: signal(0),
    band: signal<HeatBand>('black'),
    /** 끓음의 남은 초. 끓지 않으면 null */
    boilLeft: signal<number | null>(null),
    boilHeld: signal(false),
    /** 끓음 창의 길이(초). 바뀌지 않는다 */
    boilSeconds: BASE_RULES.boilTicks / TICKS_PER_SEC,
    flask: signal(0),
    flaskMax: signal(0),
    roll: signal(0),
    rollMax: signal(0),
    /** 다음 한 번이 차오른 비율. 5% 단위 */
    rollNext: signal(1),
    prompt: signal<PromptKind>('none'),
    /** `종류:단계:남은 초`. 뜨임이 여럿이면 쉼표로 잇는다 */
    tempers: signal(''),
    /** 뜨임이 이어지는 길이(초). 바뀌지 않는다 */
    temperSeconds: BASE_RULES.temperTicks / TICKS_PER_SEC,
    skills: SLOTS.map(() => ({
      id: signal<SkillId | null>(null),
      left: signal(0),
      /** 재사용이 남은 비율. 5% 단위 */
      left01: signal(0),
    })),
    heatedReady: signal(false),
    /** 1부터 세는 판이나 제단의 파도. 둘 다 아니면 0 */
    wave: signal(0),
    /** 제단의 파도 수. 전투 방의 판이면 0 */
    waveOf: signal(0),
    waveLeft: signal(0),
    /** 다음 판까지 남은 초. 싸우는 중이면 null */
    waveRest: signal<number | null>(null),
    kills: signal(0),
    hint: signal<HintId | null>(null),
    /** 할 수 없는 것을 누를 때마다 1 오른다. 계기의 깜박임을 다시 돌린다 */
    lowHeat: signal(0),
    flaskEmpty: signal(0),
    /** 맞을 때마다 1 오른다 */
    hurt: signal(0),
    /** 마지막으로 때린 쪽이 화면의 어느 가장자리인가. 화면 가운데가 (50, 50)인 백분율이다 */
    hurtFrom: { x: signal(50), y: signal(50) },
    /** 화면 밖의 가까운 적. `가로%:세로%:각도`를 쉼표로 잇는다 */
    offscreen: signal(''),
    /** 방금 때린 적. `적|칸`이고 없으면 빈 문자열이다. `readAimed`로 푼다 */
    aimed: signal(''),
    /** 그 적의 생명. 1% 단위 */
    aimedHealth: signal(0),
  }
  const track = createFoeTrack()
  const hints = withHints ? createHints(withHints === true ? [] : withHints) : null

  /** 프레임마다 한 번 부른다. `aspect`는 화면의 가로 ÷ 세로다 */
  const publish = (
    view: SimView,
    events: readonly SimEvent[],
    aspect: number,
    distance?: number,
    /** 길잡이 빛이 떠 있다 */
    guided = false,
  ) => {
    const { player } = view
    const altar = view.run?.altar
    const wave = view.wave ?? (altar ? { ...altar, number: altar.stage } : null)
    batch(() => {
      hud.health.value = Math.ceil(player.health)
      hud.healthMax.value = Math.ceil(player.healthMax)
      hud.heat.value = Math.floor(player.heat / 5) / 2
      hud.band.value = player.band
      const { state, left01 } = player.boil
      hud.boilLeft.value = state === 'none' ? null : tenths(left01 * BASE_RULES.boilTicks)
      hud.boilHeld.value = state === 'held'
      hud.flask.value = player.flask.charges
      hud.flaskMax.value = player.flask.max
      hud.roll.value = player.roll.charges
      hud.rollMax.value = player.roll.max
      hud.rollNext.value = Math.floor(player.roll.next01 * 20) / 20
      hud.prompt.value = promptOf(view)
      hud.tempers.value = player.tempers
        .map(
          ({ kind, stage, left01 }) =>
            `${kind}:${stage}:${seconds(left01 * BASE_RULES.temperTicks)}`,
        )
        .join(',')
      hud.skills.forEach((slot, i) => {
        const skill = player.skills[i]
        slot.id.value = skill?.id ?? null
        slot.left.value = skill ? tenths(skill.cooldownLeft) : 0
        const share = skill?.cooldownTicks ? skill.cooldownLeft / skill.cooldownTicks : 0
        slot.left01.value = Math.ceil(share * 20) / 20
      })
      hud.heatedReady.value = player.heatedReady
      hud.offscreen.value = offscreenOf(view, aspect, distance)
      const foe = track(view, events)
      hud.aimed.value = foe ? `${foe.id}|${foe.index}` : ''
      if (foe) hud.aimedHealth.value = foe.health01
      hud.wave.value = wave ? wave.number + 1 : 0
      hud.waveOf.value = altar?.stages ?? 0
      hud.waveLeft.value = wave?.left ?? 0
      hud.waveRest.value = wave?.phase === 'rest' ? seconds(wave.restLeft) : null
      for (const event of events) {
        if (event.type === 'enemyDied') hud.kills.value += 1
        else if (event.type === 'revived') hud.kills.value = 0
        else if (event.type === 'playerHurt') {
          const { x, y } = screenEdge(event.facing + Math.PI)
          hud.hurt.value += 1
          hud.hurtFrom.x.value = x
          hud.hurtFrom.y.value = y
        } else if (event.type === 'useDenied') {
          if (event.reason === 'lowHeat') hud.lowHeat.value += 1
          if (event.reason === 'empty') hud.flaskEmpty.value += 1
        }
      }
      if (hints) hud.hint.value = hints.update(view, events, guided)
    })
  }
  return {
    hud,
    publish,
    /** 다시 띄우지 않을 안내. 회차와 함께 저장한다 */
    knownHints: () => hints?.known() ?? [],
    /** 사건으로는 알 수 없는 것을 해 보았다 */
    learnHint: (id: HintId) => hints?.learn(id),
  }
}
export type Bridge = ReturnType<typeof createBridge>
export type Hud = Bridge['hud']

export function readAimed(packed: string): { id: string; index: number } | null {
  if (packed === '') return null
  const [id, index] = packed.split('|')
  return { id, index: Number(index) }
}

/** 월드의 방향이 화면의 어느 가장자리인가. 카메라는 돌지 않고 북동쪽이 화면 위다 */
export function screenEdge(facing: number): { x: number; y: number } {
  const right = Math.cos(facing) + Math.sin(facing)
  const up = Math.cos(facing) - Math.sin(facing)
  const reach = 50 / Math.max(Math.abs(right), Math.abs(up))
  return { x: Math.round(50 + right * reach), y: Math.round(50 - up * reach) }
}

/** 카메라(04의 4.1절). 숫자는 shared/camera.ts에 있다 */
export const CAMERA = {
  distance: CAMERA_DISTANCE as number,
  pitch: toRadians(CAMERA_PITCH),
  slope: Math.tan(toRadians(CAMERA_FOV / 2)),
}
/** 커서 쪽으로 밀리는 화면과 몸의 두께만큼 넘어가야 밖으로 친다 */
const OUTSIDE = 1.08
const MAX_ARROWS = 3
/** 표식이 놓이는 자리. 화면 가운데에서 가장자리까지의 비율이다 */
const INSET = { x: 0.95, y: 0.92 }

/** 플레이어에서 (dx, dz) 떨어진 적이 화면 밖이면 가장자리의 자리와 가리킬 각도(°)를 준다 */
export function edgeMark(dx: number, dz: number, aspect: number, distance = CAMERA.distance) {
  const right = (dx + dz) * Math.SQRT1_2
  const up = (dx - dz) * Math.SQRT1_2
  const depth = distance + up * Math.cos(CAMERA.pitch)
  // 카메라 뒤로 넘어간 적은 화면 아래에 있다
  const reach = CAMERA.slope * Math.max(depth, 1)
  const x = right / reach / aspect
  const y = 0 - (up * Math.sin(CAMERA.pitch)) / reach
  if (Math.max(Math.abs(x), Math.abs(y)) <= OUTSIDE) return null
  const share = Math.min(INSET.x / Math.abs(x), INSET.y / Math.abs(y))
  return {
    x: Math.round(50 + 50 * x * share),
    y: Math.round(50 + 50 * y * share),
    angle: Math.round((Math.atan2(y, x * aspect) * 180) / Math.PI / 5) * 5,
  }
}

/** 월드에서는 아직 깨지 않은 먼 무리까지 가리키지 않는다(m) */
const WORLD_SIGHT = 20

/** 도편수의 계기가 위 가운데를 차지하는 동안 화살표가 올라갈 수 있는 끝(세로 %) */
const UNDER_GAUGE = 17

/** 아래 가운데의 조작부. 이 너비 안에서는 가장자리의 표식이 그 위로 올라선다(%) */
const DECK = { half: 34, top: 80 }
export const overDeck = (x: number, y: number): number =>
  Math.abs(x - 50) < DECK.half ? Math.min(y, DECK.top) : y

function offscreenOf(
  { player, enemies, run, boss }: SimView,
  aspect: number,
  distance?: number,
): string {
  const marks: { far: number; text: string }[] = []
  for (const { alive, x, z } of enemies) {
    const mark = alive ? edgeMark(x - player.x, z - player.z, aspect, distance) : null
    if (!mark) continue
    const far = Math.hypot(x - player.x, z - player.z)
    if (run && far > WORLD_SIGHT) continue
    const y = overDeck(mark.x, boss ? Math.max(mark.y, UNDER_GAUGE) : mark.y)
    marks.push({ far, text: `${mark.x}:${y}:${mark.angle}` })
  }
  marks.sort((a, b) => a.far - b.far)
  return marks
    .slice(0, MAX_ARROWS)
    .map(({ text }) => text)
    .join(',')
}

function promptOf({ player, enemies }: SimView): PromptKind {
  if (!player.quenchTarget || player.motion === 'dead' || player.motion === 'quench') return 'none'
  if (player.boil.state !== 'none') return 'perfect'
  return enemies[player.quenchTarget.index]?.executable ? 'execute' : 'quench'
}
