// 사건을 큐와 변주로 바꾼다(06의 15.2절). 소리를 내지 않으므로 Node에서 검사할 수 있다.

import { bellOf, chordTimes, ENDING_CHORD } from '../data/bellNotes.ts'
import { isBossAttack } from '../data/bosses.ts'
import { FLURRY } from '../data/jobSkills.ts'
import { RINGER_ATTACKS } from '../data/oldRinger.ts'
import {
  BLOW_TAKES,
  type CueId,
  type CueVariant,
  type FlaskKind,
  HIT_NOTES,
  JOB_SWINGS,
  type JobSkillKind,
  jobBlowCue,
  LAMP_STEPS,
  LIGHT_TAKES,
  lightHit,
  NOTE_RESET_TICKS,
  RING_COUNT,
  SOUND_CUES,
  skillCue,
  strikeJobOf,
  telegraphOf,
} from '../data/soundCues.ts'
import { SPREE } from '../data/spree.ts'
import { TICKS_PER_SEC } from '../shared/constants.ts'
import type { UniqueId } from '../shared/growthIds.ts'
import type { HeatBand, SkillId } from '../shared/ids.ts'
import { DEFAULT_JOB, isJobSkill, type JobSkillId } from '../shared/jobs.ts'
import { nextFloat, nextInt, type RngState } from '../shared/rng.ts'
import type { EntityRef, SimEvent, Vec2 } from '../shared/types.ts'
import type { SimView } from '../sim/view.ts'
import {
  type BorrowedSound,
  BRANCH_GAPS,
  branchSounds,
  QUIET,
  SET_DROP,
  SET_GAP,
  setSound,
} from './branchSounds.ts'
import { createBreakReader } from './breakSounds.ts'
import { delveSounds } from './delveSounds.ts'
import { BLESSING_SOUNDS } from './taskSounds.ts'

export interface CueCall {
  variant: CueVariant
  /** 1이 큐의 원래 크기 */
  gain: number
  /** 재생 속도. 음높이도 함께 바뀐다 */
  rate: number
  /** 왼쪽 −1, 오른쪽 1 */
  pan: number
  /** 이만큼 늦게 시작한다(초) */
  delay: number
  /** 나중에 멈출 때 부르는 이름 */
  key: string | null
  /** 적의 시간을 따른다. 슬로모에서 함께 느려진다 */
  world: boolean
}

export interface CueBatch {
  plays: readonly CueCall[]
  /** 멈출 소리의 이름. `plays`보다 먼저 처리한다 */
  stops: readonly string[]
}

export interface CueMap {
  /** 한 프레임의 사건을 바꾼다. 돌려준 배열은 다음 호출에 다시 쓴다 */
  read(events: readonly SimEvent[], view: SimView): CueBatch
}

const BAND_ORDER: Record<HeatBand, number> = { black: 0, red: 1, yellow: 2, white: 3 }
/** 화면의 좌우 끝까지의 거리(m)와 그때 치우치는 양 */
const PAN = { reach: 16, most: 0.7 }
/** 이 거리(m)에서 세기가 절반이 된다 */
const HALF_GAIN_DISTANCE = 16
/** 휘두르는 소리의 가장 센 때가 판정에 맞도록 먼저 시작하는 초 */
const SWOOSH_LEAD = 0.09
/** 안 된다는 소리는 연타해도 이보다 자주 내지 않는다 */
const DENIED_GAP_TICKS = 15
/** 적중 하나에 겹친 같은 소리마다 커지는 양과 그 상한 */
const MERGE = { gain: 0.08, most: 1.3 }

/** 떨어지는 장비의 울림이 많은 쪽이 이긴다(04의 14.4절 고리) */
const LOOT_RANK = {
  blackIron: 0,
  redCopper: 1,
  brass: 2,
  quenchSteel: 3,
  silver: 4,
  named: 5,
} as const

const SWING = 'swing'
/** 차오르는 재바람 */
const WIND = 'ashWind'
/** 큰풀무의 찬바람. 멎는 순간 끊긴다(02의 10.3절) */
const BLAST = 'coldBlast'
const BLAST_SECONDS = 8
/** 나방은 떼로 죽고, 종판은 여럿이 함께 식힌다. 이보다 자주 내지 않는다 */
const MOTH_GAP_TICKS = 8
const COOL_GAP_TICKS = 20
/** 떼에서 떨어진 것은 잇달아 주워진다. 같은 줍는 소리는 이보다 자주 내지 않는다 */
const PICK_GAP_TICKS = 5
/** 몰아치기의 단마다 올리는 음. 온음계의 바탕, 둘째, 넷째, 다섯째다 */
const SPREE_RATES = [1, 1.122, 1.335, 1.498]
/** 겹치며 다시 걸리는 해로운 상태와 금 간 표식 */
const EFFECT_GAP_TICKS = 40
/** 급한 소리는 멀어도 이만큼은 들린다 */
const FAR_GAIN = 0.6

/** 점등 파동(04의 6절). 종에서 이 거리 안의 가까운 등부터 켜진다. m와 m/s다 */
const LAMPS = { reach: 60, speed: 12, most: 6 }

/** 카메라(04의 4.1절)로 어림한 화면의 끝. 가로는 16:9다. 가장자리 표식(ui/bridge.ts)과 같은 셈이다 */
const SIGHT = { distance: 28, pitch: (52 * Math.PI) / 180, slope: Math.tan(Math.PI / 12) }

/** 스킬마다 터질 때의 소리. 울림쇠와 말뚝은 때에 따라 달라 아래에서 고른다 */
const SKILL_SOUNDS: Partial<Record<SkillId, (heated: boolean) => [CueVariant, number]>> = {
  'skill.bellowsBreath': (heated) => [{ cue: 'cue.airBurst', heated }, 1],
  'skill.sparkCast': (heated) => [{ cue: 'cue.sparkSpray', heated }, 1],
  'skill.runnerHook': (heated) => [{ cue: 'cue.chainPull', kind: heated ? 'hookHot' : 'hook' }, 1],
  'skill.hammerRush': (heated) => [skillCue('rush', heated), 1],
  'skill.pinNail': (heated) => [skillCue('nail', heated), 1],
  'skill.slagThrow': (heated) => [skillCue('slag', heated), 1],
  'skill.quenchSplash': (heated) => [skillCue('splash', heated), 1.5],
  'skill.emberCloak': (heated) => [skillCue('cloak', heated), 0.9],
  'skill.addedTemper': (heated) => [skillCue('temper', heated), 0.9],
}

interface JobSound {
  /** 쓴 뒤 처음 터질 때. 없으면 소리가 없다 */
  first?: JobSkillKind
  /** 그 뒤로 터질 때 */
  next?: JobSkillKind
  /** 뒤따르는 소리의 크기와, 이보다 자주 내지 않는 틱. 겹쳐 커지지 않게 한다 */
  gain?: number
  gap?: number
}
const JOB_SOUNDS: Readonly<Record<JobSkillId, JobSound>> = {
  'skill.leapSlam': { first: 'slam', next: 'slamAgain' },
  'skill.steamBurst': { first: 'steam' },
  'skill.fullForge': { first: 'forge', next: 'shock', gain: 0.6, gap: 12 },
  // 쏠 때는 `projectileFired`가 낸다
  'skill.fireball': { first: 'fireBurst', next: 'fireBurst', gain: 0.75, gap: 5 },
  'skill.fireWall': { first: 'wall' },
  'skill.emberRain': { first: 'rain', next: 'drop', gain: 0.8, gap: 8 },
  'skill.chainWhirl': { first: 'whirl', next: 'whirl', gain: 0.85, gap: 11 },
  'skill.weightPull': { first: 'haul', next: 'crash' },
  'skill.ironBind': { first: 'net', next: 'crash' },
  'skill.edgeDash': { first: 'dash', next: 'dash', gain: 0.8 },
  'skill.bladeFan': { first: 'fan' },
  'skill.edgeFlurry': { first: 'cut', next: 'cut', gain: 0.85, gap: 4 },
}
/** 뒤따르는 원 가운데 열두 번 벼림을 끝내는 것의 반경 */
const LAST_CUT = FLURRY.last.radius
/** 불덩이 셋은 한 번에 떠난다. 끌날은 뿌리는 소리가 대신한다 */
const SHOT_GAP_TICKS = 5

interface UniqueSound {
  variant: CueVariant
  gain?: number
  rate?: number
  delay?: number
  /** 이보다 자주 내지 않는 틱 */
  gap?: number
}
/**
 * 싸움을 바꾸는 이름쇠가 들었을 때. 옛 이름쇠 열셋은 여기에 없고 한 소리를 함께 쓴다.
 * 자주 듣는 것일수록 작고 틈이 길다. 때린 소리와 스킬의 소리가 늘 앞에 선다
 */
const UNIQUE_SOUNDS: Readonly<Partial<Record<UniqueId, UniqueSound>>> = {
  'unique.craterHead': { variant: skillCue('slamAgain', false), gain: 0.75, rate: 1.08 },
  'unique.lingeringSteam': { variant: skillCue('steam', false), gain: 0.3, rate: 0.85 },
  'unique.chainQuench': { variant: skillCue('leap', false) },
  'unique.endlessForge': { variant: skillCue('feed', false), gain: 0.6, rate: 0.85, gap: 14 },
  'unique.anvilSeal': { variant: skillCue('anvil', false) },
  'unique.threeMouths': { variant: { cue: 'cue.swoosh', kind: 'jetHeavy' }, gain: 0.6, gap: 8 },
  'unique.splitCoal': { variant: skillCue('drop', false), gain: 0.7, delay: 0.06, gap: 6 },
  'unique.walkingWall': { variant: skillCue('march', false), delay: 0.25 },
  'unique.rainFollower': { variant: skillCue('rain', false), gain: 0.6, rate: 0.8, delay: 0.3 },
  'unique.deepLung': { variant: skillCue('lung', false) },
  'unique.twinWeights': { variant: { cue: 'cue.swoosh', kind: 'chainHeavy' }, gain: 0.8, gap: 8 },
  'unique.roamingChain': { variant: skillCue('feed', false), gain: 0.5, rate: 0.75, gap: 14 },
  'unique.gatheredForce': { variant: skillCue('force', false) },
  'unique.nailedNet': { variant: skillCue('nails', false), gain: 0.6, gap: 20 },
  'unique.ironStep': { variant: skillCue('stomp', false), gain: 0.9 },
  'unique.mirrorEdge': { variant: skillCue('shade', false), gain: 0.8, gap: 5 },
  'unique.thinCrack': { variant: skillCue('shatter', false), gain: 0.85, gap: 6 },
  'unique.splitReturn': { variant: skillCue('fan', false), gain: 0.45, rate: 1.1, gap: 14 },
  'unique.lastForge': { variant: skillCue('feed', false), gain: 0.5, rate: 1.15, gap: 12 },
  'unique.nightSoles': { variant: skillCue('night', false), delay: 0.12 },
  'unique.bellHood': { variant: skillCue('bellToll', false) },
  'unique.scrapEater': { variant: skillCue('feed', false), gap: 14 },
  'unique.oldName': { variant: skillCue('name', false), delay: 0.2 },
  'unique.fourthRing': { variant: skillCue('fourth', false), gain: 0.85, delay: 0.05 },
}

/** 물건마다 쓸 때의 소리. 귀환 끈은 줄이 당겨지고, 이어 `travelled`의 바람이 분다 */
const GOOD_SOUNDS: Readonly<Record<Extract<SimEvent, { type: 'goodUsed' }>['good'], FlaskKind>> = {
  'good.salve': 'salve',
  'good.emberLump': 'ember',
  'good.scaleOil': 'oil',
  'good.coldCloth': 'cloth',
  'good.whetstone': 'whetstone',
  'good.washAsh': 'ash',
  'good.lampOil': 'lamp',
  'good.returnCord': 'cord',
}
/** 화면의 단추로 하다가 막히면 소리로도 알리는 명령 */
const DENIED_COMMANDS: readonly string[] = [
  ...['equip', 'unequip', 'engrave', 'wearRattle', 'reforge', 'raiseTier'],
  ...['buyGear', 'buyGood', 'buyBundle', 'sellItems', 'buyBack'],
]
/** 옛 종지기의 다음 박. 첫 박의 예고음은 고리의 이름으로 울린다 */
const BEAT = 'toll'
const FIRST_BEAT = RINGER_ATTACKS['attack.tollRing'].windupTicks
/** 지역을 마친 가락. 쐐기 셋을 다 박았으면 더 긴 것이 갈음한다 */
const REGION = 'region'
const hazardKey = ({ index, gen }: EntityRef) => `hazard/${index}/${gen}`

/** `lamps`는 가로등의 자리다. 없으면 점등의 소리가 없다 */
export function createCueMap(rng: RngState, lamps: readonly Readonly<Vec2>[] = []): CueMap {
  const plays: CueCall[] = []
  const stops: string[] = []
  /** 이번 프레임에서 같은 틱의 같은 큐를 찾는다 */
  const merged = new Map<string, CueCall>()
  /** 이어진 적중의 수. 3연타의 번호와는 다르다 */
  let streak = 0
  let hitTick = Number.NEGATIVE_INFINITY
  let deniedTick = Number.NEGATIVE_INFINITY
  let mothTick = Number.NEGATIVE_INFINITY
  let coolTick = Number.NEGATIVE_INFINITY
  let ailTick = Number.NEGATIVE_INFINITY
  let markTick = Number.NEGATIVE_INFINITY
  const pickTicks = { gear: -PICK_GAP_TICKS, scrap: -PICK_GAP_TICKS, orb: -PICK_GAP_TICKS }
  let ring = 0
  let heated = false
  /** 마지막에 쓴 고유 스킬이 터진 수와 마지막으로 소리를 낸 틱 */
  const cast = { skill: null as SkillId | null, count: 0, tick: Number.NEGATIVE_INFINITY }
  let shotTick = Number.NEGATIVE_INFINITY
  let icicleTick = Number.NEGATIVE_INFINITY
  /** 이름쇠마다 마지막으로 소리를 낸 틱 */
  const uniqueTicks = new Map<UniqueId, number>()
  /** 셋째 갈래와 벌마다 마지막으로 소리를 낸 틱 */
  const borrowedTicks = new Map<string, number>()
  /** 말뚝을 박는 중이다. 다음 것은 울림이 아니라 박는 소리다 */
  let isPlanting = false

  /** 옛 종지기의 박자. 남은 박과 박 사이의 틱 */
  const toll = { left: 0, gap: 0 }

  const readBreaks = createBreakReader()

  const stop = (key: string) => {
    stops.push(key)
    // 같은 프레임에 시작한 것은 아예 울리지 않는다
    const at = plays.findIndex((call) => call.key === key)
    if (at >= 0) plays.splice(at, 1)
  }

  return {
    read(events, view) {
      plays.length = 0
      stops.length = 0
      merged.clear()
      const { player } = view
      const blow = strikeJobOf(view.run?.job ?? DEFAULT_JOB)

      const play = (
        event: SimEvent,
        variant: CueVariant,
        {
          gain = 1,
          rate = 1,
          delay = 0,
          key = null,
          world = false,
          least = 0,
        }: Partial<CueCall> & { least?: number } = {},
      ) => {
        const id = `${variant.cue}/${event.tick}`
        const same = key === null ? merged.get(id) : undefined
        const place = placeOf(event, player)
        if (same) {
          same.gain = Math.min(same.gain + MERGE.gain, MERGE.most)
          // 겹친 것 가운데 하나라도 더 센 변주면 그쪽을 울린다
          if (isStronger(variant, same.variant)) same.variant = variant
          return
        }
        // 예고는 끝나는 때가 곧 맞는 때라 빠르기를 흔들지 않는다
        const tuned = SOUND_CUES[variant.cue].tuned || variant.cue === 'cue.telegraph'
        const call: CueCall = {
          variant,
          gain: gain * Math.max(place.gain, least) * (0.9 + 0.2 * nextFloat(rng)),
          rate: rate * (tuned ? 1 : 0.97 + 0.06 * nextFloat(rng)),
          pan: place.pan,
          delay,
          key,
          world,
        }
        if (key === null) merged.set(id, call)
        plays.push(call)
      }

      const pick = (event: SimEvent, kind: keyof typeof pickTicks, delay = 0) => {
        // 같은 틱의 것은 합쳐진다. 틱이 되감기면 새로 센다
        const since = event.tick - pickTicks[kind]
        if (since > 0 && since < PICK_GAP_TICKS) return
        pickTicks[kind] = event.tick
        play(event, { cue: 'cue.pickup', kind }, { delay })
      }
      /** 빌린 소리를 낸다. 스킬의 소리와 합쳐지지 않게 이름을 단다. 같은 틱의 것과 틈 안의 것은 건너뛴다 */
      const borrow = (
        event: SimEvent,
        name: string,
        gap: number,
        sounds: readonly BorrowedSound[],
      ) => {
        const since = event.tick - (borrowedTicks.get(name) ?? Number.NEGATIVE_INFINITY)
        if (sounds.length === 0 || (since >= 0 && since < gap)) return
        borrowedTicks.set(name, event.tick)
        for (const [i, { variant, ...more }] of sounds.entries()) {
          play(event, variant, { ...more, key: `${name}/${event.tick}/${i}` })
        }
      }
      /** 때린 소리. 직업과 열색이 정한다 */
      const land = (event: SimEvent, heavy: boolean, note: number, critical: boolean) => {
        const { band, head } = player
        if (blow) {
          const tone = critical && !heavy ? 'critical' : BAND_ORDER[band] > 1 ? 'hot' : 'cold'
          const take = heavy || tone === 'critical' ? 0 : nextInt(rng, BLOW_TAKES)
          play(event, jobBlowCue(heavy, blow, note, tone, take))
        } else if (heavy) play(event, { cue: 'cue.heavyHit', note, band })
        else {
          const take = critical ? 0 : nextInt(rng, LIGHT_TAKES)
          play(event, lightHit(note, band, head, critical, take))
        }
      }
      /** 고유 스킬이 터졌다. 여러 번 터지는 것은 처음과 나중의 소리가 다르고 틈을 둔다 */
      const strikeJob = (event: Extract<SimEvent, { type: 'skillStruck' }>, skill: JobSkillId) => {
        const { first, next, gain = 1, gap = 0 } = JOB_SOUNDS[skill]
        const isFirst = cast.skill === skill && cast.count === 0
        if (cast.skill === skill) cast.count += 1
        const { shape } = event
        const isLast =
          skill === 'skill.edgeFlurry' &&
          !isFirst &&
          shape.kind === 'circle' &&
          shape.radius === LAST_CUT
        const kind = isLast ? 'lastCut' : isFirst ? first : next
        if (!kind) return
        const since = event.tick - cast.tick
        if (!isFirst && !isLast && since > 0 && since < gap) return
        cast.tick = event.tick
        const isHot = cast.skill === skill && heated
        play(event, skillCue(kind, isHot), { gain: isFirst || isLast ? 1 : gain })
      }
      /** 쇠문, 모루, 쐐기, 종판. 적을 때린 것과 같은 음이고 연타마다 한 음씩 오른다 */
      const strike = (event: SimEvent, heavy: boolean) => {
        const { tick } = event
        if (tick !== hitTick) {
          streak = tick - hitTick > NOTE_RESET_TICKS ? 0 : streak + 1
          hitTick = tick
        }
        const note = Math.min(streak, HIT_NOTES.length - 1)
        land(event, heavy, note, false)
      }
      /** 울린 종 둘레의 등이 가까운 것부터 켜진다 */
      const lightLamps = (event: Extract<SimEvent, { type: 'bellRung' }>) => {
        const near = lamps
          .map((lamp) => ({ ...lamp, far: Math.hypot(lamp.x - event.x, lamp.z - event.z) }))
          .filter(({ far }) => far < LAMPS.reach)
          .sort((a, b) => a.far - b.far)
        for (const [i, { x, z, far }] of near.slice(0, LAMPS.most).entries()) {
          const step = Math.min(i, LAMP_STEPS - 1)
          const more = { delay: far / LAMPS.speed, key: `lamp/${event.tick}/${i}` }
          play({ ...event, x, z }, { cue: 'cue.lampLight', step }, more)
        }
      }
      /** 도면에서 울린 곁종들이 낮은 것부터 화답하고, 끝에 먼동종과 함께 운다. 하나도 없으면 먼동종만 남는다 */
      const answerBells = (event: SimEvent) => {
        const answers = chordTimes(view.run?.bells ?? [])
        const { together } = ENDING_CHORD
        // 같은 음은 한 번만 운다. 여러 음이 겹쳐도 한 종보다 조금 큰 데서 그친다
        const chord = new Set(answers.map(({ bell }) => bell))
        const share = 1.2 / Math.sqrt(Math.max(chord.size, 1))
        const alone = { least: 1 }
        const cry: CueVariant = { cue: 'cue.greatBellCry', wedges: 'ending' }
        play(event, cry, { ...alone, delay: together, gain: 0.8, key: 'chord' })
        for (const { poi, bell, at } of answers) {
          const ring: CueVariant = { cue: 'cue.sideBellRing', bell }
          play(event, ring, { ...alone, delay: at, gain: 0.7, key: `answer/${poi}` })
        }
        for (const bell of chord) {
          const ring: CueVariant = { cue: 'cue.sideBellRing', bell }
          play(event, ring, { ...alone, delay: together, gain: share, key: `chord/${bell}` })
        }
      }

      // 부서지고 떨어지는 소리는 이미 틱마다 모은 것이라 다시 합치지 않는다
      for (const [i, { event, variant, ...more }] of readBreaks(events).entries()) {
        play(event, variant, { ...more, key: `break/${event.tick}/${i}` })
      }
      for (const event of events) {
        const { tick } = event
        const foes = delveSounds(event)
        if (event.type === 'tollStarted') {
          toll.left = event.order.length - 1
          toll.gap = event.gap
        }
        if (foes) {
          for (const { variant, ...more } of foes) play(event, variant, more)
          if (event.type === 'attackStruck' && event.attack === 'attack.tollRing') {
            // 한 박이 울리는 때에 다음 박의 예고를 건다. 끝나는 때가 곧 다음 박이고, 슬로모에서도 어긋나지 않는다
            if (toll.left > 0) {
              const { variant, rate } = telegraphOf(toll.gap, 'circle', true)
              play(event, variant, { key: BEAT, rate, world: true, least: FAR_GAIN })
            }
            toll.left -= 1
          }
          continue
        }
        switch (event.type) {
          case 'swingStarted': {
            const { kind, hitTicks } = event
            const delay = Math.max(0, hitTicks / TICKS_PER_SEC - SWOOSH_LEAD)
            const own = blow ? JOB_SWINGS[blow][kind === 'heavy' ? 1 : 0] : kind
            play(event, { cue: 'cue.swoosh', kind: own }, { delay, key: SWING })
            break
          }
          case 'hitLanded': {
            const { source, critical } = event
            if (source !== 'light' && source !== 'heavy') break
            if (tick !== hitTick) {
              streak = tick - hitTick > NOTE_RESET_TICKS ? 0 : streak + 1
              hitTick = tick
            }
            const note = Math.min(streak, HIT_NOTES.length - 1)
            land(event, source === 'heavy', note, critical)
            break
          }
          case 'hitBlocked':
            play(event, { cue: 'cue.shieldBlock', broken: false })
            break
          case 'shieldBroken':
            play(event, { cue: 'cue.shieldBlock', broken: true })
            break
          case 'skillUsed':
            stop(SWING)
            ring = 0
            heated = event.heated
            isPlanting = event.skill === 'skill.echoStake'
            cast.skill = event.skill
            cast.count = 0
            cast.tick = Number.NEGATIVE_INFINITY
            break
          case 'skillStruck':
            if (isJobSkill(event.skill)) strikeJob(event, event.skill)
            else if (event.skill === 'skill.ringIron') {
              play(event, { cue: 'cue.ringPulse', ring: Math.min(ring, RING_COUNT - 1) })
              ring += 1
            } else if (event.skill === 'skill.echoStake') {
              const kind = isPlanting ? 'stake' : 'stakeRing'
              const isHot = isPlanting ? heated : (player.stake?.heated ?? false)
              isPlanting = false
              // 때릴 때마다 울리므로 타격음 뒤로 물린다
              const more = kind === 'stake' ? {} : { gain: 0.55, delay: 0.05 }
              play(event, skillCue(kind, isHot), more)
            } else {
              const made = SKILL_SOUNDS[event.skill]?.(heated)
              if (made) play(event, made[0], { gain: made[1] })
            }
            break
          case 'branchFired': {
            const { skill, step } = event
            // 이어지는 줄은 새 말뚝이 박히는 소리 뒤에 운다
            borrow(event, `${skill}/${+(step > 0)}`, BRANCH_GAPS[skill] ?? 1, branchSounds(event))
            break
          }
          case 'setFired':
            borrow(event, `${event.set}/${event.pieces}`, SET_GAP, [setSound(event)])
            break
          case 'blessingFired': {
            const own = BLESSING_SOUNDS[event.blessing]
            if (own) borrow(event, event.blessing, own.gap, own.sounds)
            break
          }
          case 'setCompleted':
            play(event, { cue: 'cue.levelUp', kind: 'raise' }, { delay: 0.1 })
            break
          case 'parried':
            play(event, { cue: 'cue.anvilParry', heated: event.heated === true })
            break
          case 'fizzleBurst':
            play(event, { cue: 'cue.airBurst', heated: true })
            break
          case 'oilLit':
            play(event, { cue: 'cue.airBurst', heated: true }, { gain: 0.45 })
            break
          case 'projectileFired':
            if (event.attack === 'skill.bladeFan') break
            if (event.attack === 'skill.fireball') {
              const since = tick - shotTick
              if (since > 0 && since < SHOT_GAP_TICKS) break
              shotTick = tick
              play(event, skillCue('fireball', heated))
              break
            }
            if (event.attack === 'attack.icicleFan') {
              // 세 줄기가 한 틱에 떠난다. 얼음이 부러지는 소리 하나로 낸다
              if (tick === icicleTick) break
              icicleTick = tick
              const snap = { cue: 'cue.shieldBlock', broken: true } as const
              play(event, snap, { rate: 1.2, gain: 0.4, world: true })
              break
            }
            if (event.attack === 'attack.ballRoll') {
              // 찌끼 덩이가 땅을 누르고 구른다
              const roll = { cue: 'cue.heavyLanding', kind: 'bounce' } as const
              play(event, roll, { rate: 0.6, gain: 0.7, world: true })
              play(
                event,
                { cue: 'cue.heavyLanding', kind: 'ram' },
                { rate: 0.6, gain: 0.6, world: true },
              )
              break
            }
            play(event, { cue: 'cue.swoosh', kind: 'light' }, { gain: 0.6, world: true })
            break
          case 'shotReady':
            if (isOutOfSight(event, player)) {
              play(event, { cue: 'cue.offscreenAim' }, { least: FAR_GAIN, world: true })
            }
            break
          case 'coldBlastStarted': {
            const rate = event.ticks > 0 ? (BLAST_SECONDS * TICKS_PER_SEC) / event.ticks : 1
            const wind = { key: BLAST, rate, least: FAR_GAIN, world: true }
            play(event, { cue: 'cue.bellowsWind', kind: 'coldBlow' }, wind)
            break
          }
          case 'coldBlastEnded':
            stop(BLAST)
            break
          case 'coolDrainStarted':
            play(event, { cue: 'cue.fizzle' }, { gain: 0.3 })
            break
          case 'heatBandChanged': {
            const { from, to } = event
            if (to !== 'black' && BAND_ORDER[to] > BAND_ORDER[from]) {
              play(event, { cue: 'cue.heatBandUp', band: to })
            }
            break
          }
          case 'boilOpened':
            play(event, { cue: 'cue.boilStart' })
            break
          case 'boilEnded':
            // 담금은 제 소리가 있고, 죽음은 아래에서 낸다
            if (event.reason === 'quench' || event.reason === 'death') break
            play(event, { cue: 'cue.fizzle' }, { gain: event.reason === 'fizzle' ? 1 : 0.5 })
            break
          case 'quenchStarted':
          case 'flaskUsed':
            stop(SWING)
            if (event.type === 'flaskUsed') play(event, { cue: 'cue.flask', kind: 'use' })
            break
          case 'flaskCharged':
            play(event, { cue: 'cue.flask', kind: 'charge' })
            break
          case 'quenched': {
            const { stage, medium, perfect, executed, platesBroken, target } = event
            play(event, { cue: 'cue.quench', stage: perfect ? 3 : stage, medium, perfect })
            if (platesBroken > 0) {
              const foe = view.enemies[target.index]
              const last = !foe?.alive || foe.gen !== target.gen || foe.plates === 0
              const plates = Math.min(platesBroken, 3) as 1 | 2 | 3
              play(event, { cue: 'cue.plateBreak', plates, last }, { delay: 0.06 })
            }
            if (executed) play(event, { cue: 'cue.execute' })
            break
          }
          case 'useDenied':
            if (tick - deniedTick < DENIED_GAP_TICKS) break
            deniedTick = tick
            if (event.reason === 'locked') play(event, { cue: 'cue.denied', reason: 'locked' })
            else {
              const empty = event.intent === 'flask'
              play(event, { cue: 'cue.denied', reason: empty ? 'empty' : 'low' })
            }
            break
          case 'rolled':
            stop(SWING)
            play(event, { cue: 'cue.swoosh', kind: 'roll' })
            break
          case 'perfectDodge':
            play(event, { cue: 'cue.perfectDodge' })
            break
          case 'playerHurt':
            if (event.staggered) stop(SWING)
            play(event, { cue: 'cue.playerHurt', heavy: event.staggered })
            break
          case 'playerDied':
            // 종메가 식는다
            play(event, { cue: 'cue.fizzle' })
            break
          case 'telegraphStarted':
            if (event.attack === 'attack.chainPull') {
              // 끄는 정예가 사슬을 푼다. 예고음 밑에 깔린다
              const more = { gain: 0.45, rate: 0.8, key: `chain/${hazardKey(event.hazard)}` }
              play(event, { cue: 'cue.chainPull', kind: 'drag' }, { ...more, world: true })
            }
            // 박자 고리는 예고가 한꺼번에 뜬다. 첫 박만 여기서 울린다
            if (event.attack === 'attack.tollRing' && event.ticks > FIRST_BEAT) break
            if (event.ground) {
              const { ticks, hazard, attack, shape } = event
              const { variant, rate } = telegraphOf(ticks, shape.kind, isBossAttack(attack))
              play(event, variant, { key: hazardKey(hazard), rate, world: true })
            }
            break
          case 'telegraphCancelled':
            stop(hazardKey(event.hazard))
            if (event.attack === 'attack.tollRing') {
              stop(BEAT)
              toll.left = 0
            }
            if (event.attack === 'attack.chainPull') stop(`chain/${hazardKey(event.hazard)}`)
            break
          case 'attackStruck':
            if (event.attack === 'attack.gust') {
              play(event, { cue: 'cue.airBurst', heated: false }, { least: FAR_GAIN })
            } else if (event.attack === 'attack.chainPull') {
              play(event, { cue: 'cue.chainPull', kind: 'drag' })
            } else if (event.ground) {
              const size = event.attack === 'attack.lungerDash' ? 'small' : 'large'
              play(event, { cue: 'cue.heavyLanding', size })
            }
            break
          case 'gateStruck':
          case 'anvilStruck':
          case 'wedgeStruck':
          case 'bellPlateStruck':
            strike(event, event.heavy)
            break
          case 'bellPlateFilled':
            // 채운 종판이 늘수록 낮고 크게 운다
            play(event, { cue: 'cue.ringPulse', ring: Math.min(Math.max(2 - event.left, 0), 2) })
            break
          case 'bellPlateCooled':
            if (tick - coolTick < COOL_GAP_TICKS) break
            coolTick = tick
            play(event, { cue: 'cue.fizzle' }, { gain: 0.45, least: 0.4 })
            break
          case 'bellWaveCalled':
            play(event, { cue: 'cue.waveCall', kind: 'start' }, { least: FAR_GAIN })
            break
          case 'pendulumSwung': {
            const rate = event.ticks > 0 ? 60 / event.ticks : 1
            const swing = { rate, least: FAR_GAIN, world: true }
            play(event, { cue: 'cue.chainPull', kind: 'pendulum' }, swing)
            break
          }
          case 'endingStep':
            switch (event.step) {
              case 'quench':
                // 종이 백열에 닿아 시간이 멈춘다
                for (const key of [WIND, BLAST]) stop(key)
                play(event, { cue: 'cue.ringPulse', ring: 2 }, { least: 1 })
                break
              case 'quenching': {
                const steam: CueVariant = {
                  ...{ cue: 'cue.quench', stage: 3, medium: 'water', perfect: false },
                }
                play(event, steam, { least: 1 })
                play(event, { cue: 'cue.fizzle' }, { delay: 1.2, gain: 0.6, least: 1 })
                break
              }
              case 'striking':
                play(event, { cue: 'cue.swoosh', kind: 'heavy' }, { delay: 1.25, least: 1 })
                break
              case 'cracking':
                play(event, { cue: 'cue.heavyHit', note: 0, band: 'black' }, { least: 1 })
                play(event, { cue: 'cue.execute' }, { delay: 0.5, least: 1 })
                play(
                  event,
                  { cue: 'cue.plateBreak', plates: 3, last: true },
                  { delay: 1.6, least: 1 },
                )
                play(
                  event,
                  { cue: 'cue.heavyLanding', size: 'large' },
                  { delay: 2.6, gain: 0.8, least: 1 },
                )
                break
              case 'done':
                answerBells(event)
                break
            }
            break
          case 'gateOpened':
            play(event, { cue: 'cue.shieldBlock', broken: true })
            play(event, { cue: 'cue.heavyLanding', size: 'large' }, { delay: 0.25 })
            break
          case 'bellRung':
            play(event, { cue: 'cue.sideBellRing', bell: bellOf(event.bell) })
            lightLamps(event)
            break
          case 'travelled': {
            // 바람에 실려 가고, 닿은 곁종이 낮게 답한다
            play(event, { cue: 'cue.bellowsWind', kind: 'travel' }, { gain: 0.8, least: 1 })
            const ring: CueVariant = { cue: 'cue.sideBellRing', bell: bellOf(event.bell) }
            play(event, ring, { gain: 0.45, delay: 0.6, least: 1 })
            break
          }
          case 'mothKilled':
          case 'mothTouched': {
            if (tick - mothTick < MOTH_GAP_TICKS) break
            mothTick = tick
            if (event.type === 'mothTouched') {
              play(event, { cue: 'cue.fizzle' }, { gain: 0.25 })
            } else play(event, { cue: 'cue.sloughFall', medium: 'ash' }, { gain: 0.35 })
            break
          }
          case 'attackCut':
            play(event, { cue: 'cue.airBurst', heated: false }, { gain: 0.6 })
            break
          case 'bossFightStarted':
            play(event, { cue: 'cue.waveCall', kind: 'start' })
            break
          case 'bossPhase':
            play(event, { cue: 'cue.waveCall', kind: 'start' })
            play(event, { cue: 'cue.heavyLanding', size: 'large' }, { delay: 0.2 })
            break
          case 'bossReset':
            stop(WIND)
            stop(BLAST)
            break
          case 'bossGroggy':
            // 마지막 장이 갈라지는 소리는 담금이 낸다
            stop(WIND)
            stop(BLAST)
            play(event, { cue: 'cue.heavyLanding', size: 'large' }, { delay: 0.3 })
            break
          case 'bossPlatesRestored':
            play(event, { cue: 'cue.shieldBlock', broken: false }, { gain: 0.8 })
            break
          case 'ashWindRising':
            // 소리가 끊기는 때가 바람이 부는 때다. 파형은 60틱이다
            play(
              event,
              { cue: 'cue.bellowsWind', kind: 'ashRise' },
              { key: WIND, rate: 60 / event.ticks, least: FAR_GAIN, world: true },
            )
            break
          case 'ashWindBlown':
            stop(WIND)
            play(event, { cue: 'cue.bellowsWind', kind: 'ashBlow' }, { least: FAR_GAIN })
            break
          case 'heatBlownOut':
            play(event, { cue: 'cue.fizzle' }, { gain: 0.7 })
            break
          case 'bossSlain':
            stop(WIND)
            stop(BLAST)
            stop(BEAT)
            play(event, { cue: 'cue.execute' })
            play(event, { cue: 'cue.heavyLanding', size: 'large' }, { delay: 0.6 })
            break
          case 'wedgeTaken':
            play(event, { cue: 'cue.waveCall', kind: 'clear' }, { delay: 1 })
            break
          case 'wedgeSeated':
            play(event, { cue: 'cue.heavyHit', note: 0, band: 'black' })
            break
          case 'wedgeDriven':
            play(event, { cue: 'cue.heavyLanding', size: 'large' })
            play(
              event,
              { cue: 'cue.greatBellCry', wedges: WEDGE_CRIES[event.index] ?? 3 },
              { delay: 0.35, least: 1 },
            )
            break
          case 'bellServiceOpened':
            play(event, { cue: 'cue.flask', kind: 'charge' })
            break
          case 'vatUsed':
            play(event, { cue: 'cue.quench', stage: 1, medium: event.medium, perfect: false })
            break
          case 'chestOpened':
            play(event, { cue: 'cue.shieldBlock', broken: true }, { gain: 0.7 })
            break
          case 'lootDropped':
            if (event.hidden) break
            if (event.set) borrow(event, 'setDrop', 1, SET_DROP)
            else {
              // 쓰러지는 소리 뒤에 울린다. 흔한 것은 작다
              const { tier } = event
              const gain = QUIET[tier] ?? 1
              play(event, { cue: 'cue.lootDrop', tier }, { delay: 0.15, gain })
            }
            break
          case 'lootTaken':
            // 상자와 도편수의 것은 바닥을 거치지 않아 여기서 등급을 알린다
            if (event.drop) pick(event, 'gear')
            else if (event.item.set) borrow(event, 'setDrop', 1, SET_DROP)
            else play(event, { cue: 'cue.lootDrop', tier: event.item.tier }, { delay: 0.25 })
            break
          case 'scrapGained':
          case 'goodGained':
            pick(event, 'scrap', 0.1)
            break
          case 'orbTaken':
            pick(event, 'orb')
            break
          case 'spreeRaised': {
            const rate = SPREE_RATES[Math.min(Math.max(event.step - 1, 0), 3)]
            // 25와 50과 100에서는 쇳울림이 바로 뒤따른다. 그 때림이 지나간 뒤에 운다
            const delay = event.count >= SPREE.burst.every ? 0.4 : 0
            play(event, { cue: 'cue.levelUp', kind: 'spree' }, { rate, delay, gain: 0.8 })
            break
          }
          case 'spreeBurst':
            play(event, { cue: 'cue.ringPulse', ring: 'toll' }, { least: 1 })
            break
          case 'itemBought':
            // 꾸러미에서 무엇이 나왔는지를 등급의 소리로 안다
            play(event, { cue: 'cue.pickup', kind: 'scrap' })
            play(event, { cue: 'cue.lootDrop', tier: event.tier }, { delay: 0.15 })
            break
          case 'itemsSold':
            // 쇳조각의 짤랑임은 `scrapGained`가 낸다
            play(event, { cue: 'cue.pickup', kind: 'gear' })
            break
          case 'goodUsed': {
            const kind = GOOD_SOUNDS[event.good]
            if (kind) play(event, { cue: 'cue.flask', kind })
            break
          }
          case 'goodDenied':
            if (tick - deniedTick < DENIED_GAP_TICKS) break
            deniedTick = tick
            play(event, {
              cue: 'cue.denied',
              reason: event.reason === 'empty' || event.reason === 'locked' ? event.reason : 'low',
            })
            break
          case 'effectStarted':
            // 이로운 것은 물건과 담금이 이미 소리를 낸다
            if (!event.id.startsWith('ailment.') || tick - ailTick < EFFECT_GAP_TICKS) break
            ailTick = tick
            play(event, { cue: 'cue.fizzle' }, { gain: 0.6 })
            break
          case 'foeMarked':
            if (event.id !== 'mark.cracked' || tick - markTick < EFFECT_GAP_TICKS) break
            markTick = tick
            play(event, { cue: 'cue.plateBreak', plates: 1, last: false }, { gain: 0.4 })
            break
          case 'uniqueFired': {
            const { unique } = event
            const own = UNIQUE_SOUNDS[unique]
            if (!own) {
              play(event, { cue: 'cue.perfectDodge' }, { gain: 0.5 })
              break
            }
            const { variant, gap = 0, ...more } = own
            const since = tick - (uniqueTicks.get(unique) ?? Number.NEGATIVE_INFINITY)
            // 같은 틱의 것은 합쳐진다. 틱이 되감기면 새로 센다
            if (since > 0 && since < gap) break
            const isAgain = since === 0
            uniqueTicks.set(unique, tick)
            // 같은 큐의 스킬 소리에 묻히지 않게 이름을 따로 단다. 여럿이 함께 터지면 하나만 낸다
            if (!isAgain) play(event, variant, { ...more, key: `${unique}/${tick}` })
            break
          }
          case 'echoStarted':
            // 온 골짜기의 종이 다시 운다. 땅이 먼저 내려앉고 먼동종이 뒤를 길게 끈다
            play(event, { cue: 'cue.heavyLanding', size: 'large' }, { least: 1 })
            play(event, { cue: 'cue.ringPulse', ring: 'toll' }, { least: 1 })
            play(event, { cue: 'cue.greatBellCry', wedges: 3 }, { delay: 0.3, least: 1 })
            break
          case 'echoCleared':
            // 종의 혀가 쓰러지는 소리(`bossSlain`)가 지나간 뒤에 가락이 온다
            play(
              event,
              { cue: 'cue.sideBellRing', bell: 'wedges' },
              { delay: 1.6, least: 1, key: 'echo' },
            )
            break
          case 'masteryGained':
            play(event, { cue: 'cue.levelUp', kind: 'raise' }, { gain: 0.9 })
            break
          case 'itemReforged':
            play(event, { cue: 'cue.levelUp', kind: 'reforge' })
            break
          case 'tierRaised':
            play(event, { cue: 'cue.levelUp', kind: 'raise' })
            break
          case 'gearWorn':
            if (event.on) play(event, { cue: 'cue.uiTap', kind: 'wear' })
            else play(event, { cue: 'cue.uiTap', kind: 'back' })
            break
          case 'engraved':
            play(event, { cue: 'cue.levelUp', kind: 'engraving' })
            break
          case 'commandRejected':
            if (!DENIED_COMMANDS.includes(event.command)) break
            play(event, { cue: 'cue.denied', reason: 'locked' })
            break
          case 'bagFull':
            play(event, { cue: 'cue.denied', reason: 'empty' })
            break
          case 'levelUp':
            play(event, { cue: 'cue.levelUp', kind: 'level' })
            break
          case 'skillGained':
            // 스킬은 제단만 준다. 제단을 마친 가락이 끝나 갈 때 울린다
            play(event, { cue: 'cue.levelUp', kind: 'skill' }, { delay: 1.3 })
            break
          case 'skillLearned':
          case 'skillRanked':
            play(event, { cue: 'cue.levelUp', kind: 'skill' })
            break
          case 'rattleGained':
            play(event, { cue: 'cue.lootDrop', tier: 'silver' })
            break
          case 'altarStarted':
            play(event, { cue: 'cue.heavyHit', note: 2, band: 'red' })
            break
          case 'altarCleared':
            // 마지막 파도의 끝소리에 이어 울린다. 스킬을 얻는 소리는 그 뒤다
            play(
              event,
              { cue: 'cue.levelUp', kind: 'altar' },
              { delay: 0.45, least: FAR_GAIN, key: `altar/${event.altar}` },
            )
            break
          case 'pitCleared':
            play(
              event,
              { cue: 'cue.levelUp', kind: 'pit' },
              { delay: 0.35, least: FAR_GAIN, key: `pit/${event.pit}` },
            )
            break
          case 'pondFinished':
            play(
              event,
              { cue: 'cue.sideBellRing', bell: 'region' },
              { delay: 1.4, least: 1, key: REGION },
            )
            break
          case 'regionFinished':
            // 먼동종의 울음이 솟았다 처진 뒤다
            play(
              event,
              { cue: 'cue.sideBellRing', bell: 'region' },
              { delay: 2.4, least: 1, key: REGION },
            )
            break
          case 'allWedgesDriven':
            stop(REGION)
            play(
              event,
              { cue: 'cue.sideBellRing', bell: 'wedges' },
              { delay: 2.4, least: 1, key: 'wedges' },
            )
            break
          case 'altarReset':
            // 죽어서 되돌아온 것이면 죽음의 소리가 이미 났다
            if (player.motion !== 'dead') play(event, { cue: 'cue.fizzle' }, { gain: 0.6 })
            break
          case 'waveStarted':
            play(event, { cue: 'cue.waveCall', kind: 'start' })
            break
          case 'waveCleared':
            play(event, { cue: 'cue.waveCall', kind: 'clear' })
            break
        }
      }
      return { plays, stops }
    },
  }
}

const WEDGE_CRIES = [1, 2, 3] as const

/** 사격을 준비하는 적이 화면 밖에 있는가 */
function isOutOfSight(from: Readonly<Vec2>, player: SimView['player']): boolean {
  const [dx, dz] = [from.x - player.x, from.z - player.z]
  const up = (dx - dz) * Math.SQRT1_2
  const reach = SIGHT.slope * Math.max(SIGHT.distance + up * Math.cos(SIGHT.pitch), 1)
  const x = Math.abs((dx + dz) * Math.SQRT1_2) / (reach * (16 / 9))
  return Math.max(x, Math.abs(up * Math.sin(SIGHT.pitch)) / reach) > 1
}

/** 화면의 좌우로 치우치는 양. 카메라가 남서쪽에서 보므로 화면의 오른쪽은 +x +z다 */
export function panOf(dx: number, dz: number): number {
  const right = (dx + dz) * Math.SQRT1_2
  return PAN.most * Math.max(-1, Math.min(1, right / PAN.reach))
}

/** 듣는 곳은 플레이어다 */
function placeOf(event: SimEvent, player: SimView['player']): { pan: number; gain: number } {
  if (!('x' in event)) return { pan: 0, gain: 1 }
  const dx = event.x - player.x
  const dz = event.z - player.z
  return {
    pan: panOf(dx, dz),
    gain: 1 / (1 + (dx * dx + dz * dz) / HALF_GAIN_DISTANCE ** 2),
  }
}

function isStronger(next: CueVariant, now: CueVariant): boolean {
  if ('blow' in next || 'blow' in now) {
    return 'blow' in next && next.tone === 'critical' && !('blow' in now && now.tone === 'critical')
  }
  if (next.cue === 'cue.lightHit' && now.cue === next.cue) return next.critical && !now.critical
  if (next.cue === 'cue.shieldBlock' && now.cue === next.cue) return next.broken && !now.broken
  if (next.cue === 'cue.playerHurt' && now.cue === next.cue) return next.heavy && !now.heavy
  if (next.cue === 'cue.lootDrop' && now.cue === next.cue) {
    return LOOT_RANK[next.tier] > LOOT_RANK[now.tier]
  }
  if (next.cue === 'cue.heavyLanding' && now.cue === next.cue) {
    // 새 적의 것은 저마다 뜻이 있어 보통의 쿵에 묻히지 않는다
    return 'kind' in next ? !('kind' in now) : !('kind' in now) && next.size === 'large'
  }
  return false
}

/** 몸의 두 소리의 지금 크기와 빠르기. null이면 멈춘다. 자리의 소리는 soundscape.ts가 정한다 */
export interface LoopLevel {
  gain: number
  rate: number
}
export type LoopCue = Extract<CueId, 'cue.boilTighten' | 'cue.lowHealth'>

const LOW_HEALTH = 0.25

export function loopLevel(cue: LoopCue, { player }: SimView): LoopLevel | null {
  if (cue === 'cue.lowHealth') {
    const left = player.health / player.healthMax
    return left > 0 && left < LOW_HEALTH
      ? { gain: 1, rate: 1 + 0.4 * (1 - left / LOW_HEALTH) }
      : null
  }
  if (player.boil.state !== 'running') return null
  // 남은 시간이 줄수록 크고 빠르고 높아진다
  const spent = 1 - player.boil.left01
  return { gain: 0.35 + 0.65 * spent ** 1.5, rate: 1 + 0.9 * spent ** 2 }
}
