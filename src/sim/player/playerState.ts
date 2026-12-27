import { DELVE_HARD } from '../../data/delve.ts'
import { JOB_SKILL_DEFS } from '../../data/jobSkills.ts'
import { bandOf, FLASK, ROLL } from '../../data/player.ts'
import { BASE_RULES, type RuleSet } from '../../data/rules.ts'
import type { SkillSlotIndex } from '../../shared/growth.ts'
import type { UniqueId } from '../../shared/growthIds.ts'
import type { HeadId, HeatBand, RattleId, SkillId, TemperKind } from '../../shared/ids.ts'
import type { EntityRef, MoveDir, PlayerIntent, Shape } from '../../shared/types.ts'
import type { GearStats } from '../growth/gear.ts'
import type { BoilData, PlayerData, PlayerMotion, SkillSlotData } from '../view.ts'

/** 한 번도 없던 일의 틱 */
export const LONG_AGO = -100_000

/** 진행 중인 휘두름. 시작할 때 정하고 판정까지 바꾸지 않는다 */
export interface Swing {
  kind: 'light' | 'heavy'
  step: 0 | 1 | 2
  head: HeadId
  facing: number
  /** `motionTick`이 이 값인 틱에 판정한다 */
  hitTick: number
  /** 강공격 규칙(열기, 불고랑, 경직, 방패)을 따른다. 센박 방울의 3타도 true다 */
  heavyRules: boolean
}

/** 진행 중인 스킬 */
export interface Cast {
  skill: SkillId
  slot: SkillSlotIndex
  heated: boolean
  facing: number
  hitTick: number
  /** 달리는 동안의 메몰이(combat/learnedSkills.ts). `back`은 되짚어 달리는 것이다 */
  rush?: { fromX: number; fromZ: number; met: EntityRef[] }
  back?: true
  /** 잇따라 누른 둘째와 셋째(갈래 c). 열기도 재사용도 들지 않는다 */
  turn?: 2 | 3
  /** 이 동작 틱까지 난다. 나는 동안 무적이다(끌려가기) */
  flyTo?: number
  /** 버틴 동안 막은 수(버티고 부르기) */
  held?: number
  /** 틱마다 일하는 고유 스킬(combat/jobSkills)의 셈. 시작한 뒤에 생긴다 */
  work?: CastWork
  /** 맴도는 사슬띠가 이미 늘린 틱 */
  stretched?: number
}

export interface CastWork {
  /** 도는 동안의 길이와 닿는 반경. `view.jobFields`가 읽는다 */
  ticks: number
  radius: number
  fromX: number
  fromZ: number
  /** 이미 맞은 적과 맞은 수 */
  met?: { target: EntityRef; count: number }[]
  /** 다음에 칠 적 */
  next?: EntityRef
  /** 되벼림이 이미 들었다 */
  paid?: true
  /** 끝없는 춤이 더한 수와, 마지막 벼림쇠가 줄인 틱 */
  extra?: number
  cooled?: number
}

/** 박아 둔 되울림 말뚝. 시간은 세계 틱이다 */
export interface StakeState {
  x: number
  z: number
  left: number
  total: number
  heated: boolean
}

/** 접수한 담금. 꽂을 때는 여기 적힌 것만 읽는다(06의 11.4절) */
export interface QuenchPlan {
  target: EntityRef
  heat: number
  perfect: boolean
}

/** 뒤따라 번질 스킬의 고리. 동작이 끝난 뒤에도 이어진다 */
export interface Pulse {
  skill: SkillId
  /** 터질 때까지 남은 틱 */
  left: number
  radius: number
  power: number
  x: number
  z: number
  facing: number
  /** 달구지 않은 고리. 기름에 불을 붙이지 않는다 */
  cold?: true
  /** 원이 아닌 것(남은 날의 띠) */
  shape?: Shape
  /** 맞은 적이 타는 틱 */
  burning?: number
  /** 이름쇠가 낸 것(구덩이 메의 작은 내리침) */
  unique?: UniqueId
  /** 갈래 c의 것. `branchFired`로 알린다 */
  art?: { step: number; count?: number }
  /** 터질 때 내가 선 자리에서 터진다 */
  own?: true
  /** 맞은 적이 굳는 틱 */
  stun?: number
}

/** 이름쇠의 뒤따르는 타격과 셈(combat/uniqueWork.ts). 시간은 플레이어 틱이다 */
export interface UniqueWork {
  /** `target`이 있으면 거울 끌날의 그림자, 없으면 실금이 터질 자리다 */
  follow: {
    left: number
    x: number
    z: number
    facing: number
    power: number
    target?: EntityRef
  }[]
  /** 이어질 담금. `more`는 남은 수다 */
  links: { left: number; more: number; x: number; z: number; radius: number; power: number }[]
  /** 쇳조각 먹는 앞치마의 셈 */
  kills?: number
  /** 종을 인 두건이 마지막으로 본 몰아치기의 단 */
  step?: number
  /** 이번 온 불 벼림에서 이미 늘린 틱 */
  forgeMore?: number
  /** 타오르는 화덕이 다음 불길까지 센 처치 */
  forgeKills?: number
  /** 깊은 허파로 쓴 스킬 */
  deep?: SkillId[]
  /** 벌의 것(combat/setWork.ts) */
  sets?: SetWork
}

/** 벌의 효과가 저마다 쉬는 시간 */
export type SetWait = 'again' | 'kindle' | 'sparks' | 'guard' | 'ring' | 'renew'
export interface SetWork {
  wait: Partial<Record<SetWait, number>>
  /** 죽은 자리. 다음 틱에 옮아 붙거나 이어 묶거나 날이 튄다 */
  queue: { kind: 'ember' | 'pass' | 'shard'; x: number; z: number }[]
  /** 끓는 웅덩이 */
  pools: { left: number; x: number; z: number }[]
  /** 담금이 남긴 식힌 힘 */
  charges?: number
  /** 빈 사슬. `more`는 남은 수다 */
  ghost?: { more: number; left: number }
  /** 베어 지나온 길과, 다시 벨 차례를 기다리는 길 */
  paths: SetPath[]
  cuts: SetPath[]
  /** 불똥을 튀길 처치의 수 */
  kills?: number
  /** 맞은 적에게서 한 번 더 튈 불똥 */
  bounces: { left: number; x: number; z: number; target: EntityRef }[]
  /** 크게 맞았다 */
  guard?: true
}
interface SetPath {
  left: number
  x: number
  z: number
  facing: number
  length: number
}

export interface Temper {
  kind: TemperKind
  stage: 1 | 2 | 3
  left: number
  total: number
  left01: number
  /** 묵은 숫돌. 있으면 시간이 아니라 남은 맞은 수로 닳는다 */
  hits?: number
}

export interface SkillSlot extends SkillSlotData {
  id: SkillId | null
}

/** 뷰가 이 객체를 그대로 비춘다. 저장하지 않고 계산하는 값은 게터로 둔다 */
export class PlayerState implements PlayerData {
  readonly id = 'player'
  alive = true
  gen = 0
  x: number
  y = 0
  z: number
  facing = 0
  px: number
  py = 0
  pz: number
  pfacing = 0

  // ── 입력 ──
  /** 이동 의도. 다음 `move` 명령까지 이어진다 */
  moveDir: MoveDir = 0
  /** 조준점(m). 첫 `aim` 명령 전에는 null */
  aim: { x: number; z: number } | null = null
  lightHeld = false
  heavyHeld = false
  /** 선입력 칸. `left`는 이 틱을 포함해 남은 틱이다 */
  buffer: { intent: PlayerIntent; slot: SkillSlotIndex; left: number } | null = null

  // ── 동작 ──
  motion: PlayerMotion = 'idle'
  motionTick = 0
  motionTicks = 0
  /** 남은 히트스톱. 넣을 때는 `max(현재, 새 값)`으로 한다(06의 4.2절) */
  freezeTicks = 0
  frozen = false
  /** 동작이 몸을 옮기는 양(m/틱). 걷기를 덮고 적의 몸을 지나간다 */
  glide = { x: 0, z: 0, left: 0 }
  swing: Swing | null = null
  cast: Cast | null = null
  quench: QuenchPlan | null = null
  pulses: Pulse[] = []
  /** 다음 약공격의 타수와, 그것이 이어지는 남은 틱 */
  combo: { next: 0 | 1 | 2; left: number } = { next: 0, left: 0 }
  /** 이번 구르기에서 완벽 회피가 이미 났다 */
  dodged = false
  /** 구르기가 끝난 뒤 시작할 경직(헛김) */
  staggerLater = 0
  /** 맞아서 경직된 뒤 다시 경직될 수 있기까지. `STEADY_TICKS`부터 위는 경직된 동안이라 다치지도 않는다 */
  steadyLeft = 0

  // ── 몸 ──
  level = 1
  itemLevel = 1
  health: number
  healthMax: number
  heat = 0
  /** 감쇠의 나머지(06의 11.3절) */
  heatDebt = 0
  boil: BoilData = { state: 'none', left01: 0 }
  boilLeft = 0
  /** 이번 회차의 첫 끓음 창이 흐르기 전에 기다릴 틱. 첫 창이 닫히면 0이다 */
  boilWait = 0
  /** 끓음 창이 마지막으로 `held`에 들어온 틱. 감쇠의 유예를 여기서 새로 센다 */
  boilHeldAt = LONG_AGO
  /** 마지막으로 직접 때린 틱과 맞은 틱. 감쇠의 유예와 안전 상태가 읽는다 */
  hitAt = LONG_AGO
  hurtAt = LONG_AGO
  rollCharges: number = ROLL.charges
  rollRecharge = 0
  flask: { charges: number; max: number } = { charges: FLASK.charges, max: FLASK.charges }
  flaskLock = 0
  tempers: Temper[] = []
  skills: SkillSlot[] = [
    { id: 'skill.ringIron', cooldownLeft: 0, cooldownTicks: 0 },
    { id: 'skill.bellowsBreath', cooldownLeft: 0, cooldownTicks: 0 },
    { id: null, cooldownLeft: 0, cooldownTicks: 0 },
  ]

  // ── 빌드 ──
  head: HeadId = 'head.pick'
  /** 고리 셋. 바꾼 뒤에는 `wearRattle`(player/build.ts)이 규칙 값을 다시 만든다 */
  rings: (RattleId | null)[] = [null, null, null]
  wornRattles: RattleId[] = []
  rules: RuleSet = { ...BASE_RULES }

  // ── 뷰에만 쓰는 값. 매 틱의 끝에 전투 쪽이 고친다 ──
  quenchTarget: EntityRef | null = null
  wedgeInHand = false

  /** 닫힌 그을음 둑의 안쪽으로 들어온 깊이(m). 7단계가 적는다. 생성한 월드에만 있는 칸이다(`SimState.land`) */
  declare bankDepth?: number
  /** 레벨과 장비가 정하는 수치. 회차가 있는 월드에만 있다. 없으면 레벨 1의 맨몸이다 */
  declare gear?: GearStats
  /** 금 가거나 젖은 적, 불타는 적에게 더 주는 피해. `gear`와 함께 다시 센다 */
  declare edge?: { marked: number; burning: number }
  /** 고른 숨이 줄인 구르기의 충전 틱. 없으면 `ROLL.rechargeTicks`다 */
  declare rollTicks?: number
  /** 등잔 기름이 넓힌 빛(m) */
  declare lampMore?: number
  declare stake?: StakeState
  /** 되짚기. 이 틱 안에 다시 누르면 되돌아 달린다 */
  declare rushBack?: { left: number; facing: number; length: number }
  /** 이 틱 안에 다시 누르면 잇는다(갈래 c) */
  declare again?: { skill: SkillId; left: number; total: number; turn: 2 | 3; heated: boolean }
  /** 묶인 적 가운데 이 틱에 가장 크게 다친 하나(얽힌 그물) */
  declare tangle?: { target: EntityRef; amount: number }
  /** 쌍메아리. 뒤따라 다시 맞을 적 */
  declare echoes?: { left: number; facing: number; targets: EntityRef[] }[]
  /** 마지막으로 직접 때린 적과 그 틱. 회차에만 있다 */
  declare lastFoe?: { target: EntityRef; tick: number }
  /** 이번 끓음 창의 길이. 회차에만 있다. 없으면 `rules.boilTicks`다 */
  declare boilTotal?: number

  /** 칸에서 내렸지만 재사용이 남은 스킬. 다 돌면 빠지고, 하나도 없으면 칸도 없다 */
  declare benched?: SkillSlot[]
  /** 빛이 좁은 굴에 있다(data/delve.ts의 narrowLight) */
  declare dimmed?: true
  /** 발밑이 열기를 식히는 까닭(combat/cold.ts). 처음 밟을 때 생긴다 */
  declare drain?: 'windZone' | 'coldBlast' | 'elite' | 'soot' | null
  /** 마지막에 쓴 스킬이 더 줄 수 있는 처치 열기(온전한 처치의 수). 스킬을 처음 쓸 때 생긴다 */
  declare killsLeft?: number
  /** 보조 옵션을 켰다. 끄면 칸이 없다 */
  declare assist?: true
  /** 마지막으로 받아친 틱과, 지금 날고 있는 불똥에 맞은 적. 그 스킬을 처음 쓸 때 생긴다 */
  declare parriedAt?: number
  declare sparkMarks?: { target: EntityRef; count: number }[]
  /** 이번에 뿌린 끌날에 맞은 적. `back`은 돌아오는 날이다 */
  declare bladeMarks?: { target: EntityRef; count: number; back: boolean }[]
  /** 온 불 벼림이 모든 피해에 더하는 몫 */
  declare forged?: number
  /** 옛 이름패가 모든 피해에 더하는 몫 */
  declare bold?: number
  declare uniqueWork?: UniqueWork

  constructor(x: number, z: number, healthMax = 109) {
    this.x = x
    this.z = z
    this.px = x
    this.pz = z
    this.health = healthMax
    this.healthMax = healthMax
  }

  get band(): HeatBand {
    return bandOf(this.heat)
  }

  get quenchRadius(): number {
    return 2 + this.heat / 250 + this.rules.explosionRadiusAdd
  }

  get lightRadius(): number {
    return (
      (6 + 0.005 * this.heat) *
        (this.bankDepth ? 0.5 : 1) *
        (this.dimmed ? DELVE_HARD.narrowLight.mul : 1) +
      (this.lampMore ?? 0)
    )
  }

  get charge01(): number {
    return this.motion === 'charge' ? this.motionTick / this.motionTicks : 0
  }

  get heatedReady(): boolean {
    return this.heat >= this.rules.heatedFrom
  }

  get roll(): { charges: number; max: number; next01: number } {
    const next01 =
      this.rollRecharge > 0 ? 1 - this.rollRecharge / (this.rollTicks ?? ROLL.rechargeTicks) : 1
    return { charges: this.rollCharges, max: ROLL.charges, next01 }
  }

  get invulnerable(): boolean {
    if (this.motion === 'roll') return this.motionTick <= ROLL.invulnerableTicks
    return this.motion === 'quench' || this.isFlitting
  }

  /** 뛰거나 지나거나 옮겨 다니는 고유 스킬의 가운데 구간. 내내 무적이다 */
  private get isFlitting(): boolean {
    const { cast, motion, motionTick } = this
    if (motion !== 'skill' || !cast) return false
    const { skill, hitTick, flyTo } = cast
    if (flyTo) return motionTick > hitTick && motionTick <= flyTo
    if (skill !== 'skill.leapSlam' && skill !== 'skill.edgeDash' && skill !== 'skill.edgeFlurry')
      return false
    return motionTick > JOB_SKILL_DEFS[skill].windup && motionTick <= hitTick
  }

  /** 사슬을 돌리고 있다. 걸을 수 있고 구르면 끊긴다 */
  get isWhirling(): boolean {
    return this.motion === 'skill' && this.cast?.skill === 'skill.chainWhirl'
  }
}
