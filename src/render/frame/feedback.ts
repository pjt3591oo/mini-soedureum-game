// 전투 사건을 화면의 되먹임으로 옮긴다(04의 13.3·13.4절, 05의 15.1절): 불꽃, 섬광, 밀림, 파문, 부서짐, 김.
// 사건은 뷰보다 먼저 오므로 받아 두었다가 그 프레임의 자세를 정하기 전에 푼다.
import { ATTACKS } from '../../data/enemies.ts'
import { CROWD_STOP } from '../../data/fling.ts'
import { jobHead } from '../../data/jobs.ts'
import { LEARNED, skillDefOf } from '../../data/learnedSkills.ts'
import { HIT_STOP } from '../../data/player.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import type { Medium, SkillId } from '../../shared/ids.ts'
import { DEFAULT_JOB, isJobSkill } from '../../shared/jobs.ts'
import type { HitSource, SimEvent } from '../../shared/types.ts'
import type { Actors } from '../actors/actors.ts'
import { crowdWeight, deathOf, STUFF_BITS, WAY } from '../actors/deaths.ts'
import { isTongueInside } from '../actors/rigs/bellTongue.ts'
import type { ParticleBurst, PointLightRequest, RenderSettings, RenderView } from '../types.ts'
import { BRANCH_REPEATS, isOrbiting } from '../vfx/branchFx.ts'
import { isRepeating } from '../vfx/jobFx.ts'
import type { Particles } from '../vfx/particles.ts'
import { branchIn, type SkillMarks } from '../vfx/skillMarks.ts'
import { FOLLOWS } from '../vfx/uniqueFx.ts'
import { leakFoes, playDelve, strikeDelve } from './delvePuffs.ts'
import { forestPuffs } from './forestPuffs.ts'
import type { Hits } from './hits.ts'
import type { Kick } from './kick.ts'
import type { Smooth } from './smooth.ts'
import { leakStatuses, playBranch, playGrowth, playLearned } from './statusPuffs.ts'
import { leakStreet } from './streetPuffs.ts'
import { createSwells } from './swells.ts'
import type { SharedUniforms } from './uniforms.ts'
import { leakWild } from './wildPuffs.ts'

/** 타격점의 높이(m). 땅에서 잰다 */
const HIT_HEIGHT = 1.05
/**
 * 한꺼번에 뜨는 타격 핵(05의 13.6절). 번짐은 그 가운데 가장 가까운 하나에만 있다.
 * 약공격과 치명타는 핵도 하나다. 둘이 겹치면 섬광의 넓이에 이른다
 */
const MAX_CORES = 2
/**
 * 화면 밀림(m). 04의 13.3절. `dim`은 섬광 시계가 허락하지 않은 약공격이다.
 * 여럿을 맞히면 밀림만으로도 섬광의 넓이에 이르므로 덜 민다. 때린 무게의 차례는
 * 담금 > 강공격 > 약공격이고, 적이 때리는 것은 내 타격보다 덜 민다
 */
const KICK = {
  light: 0.025,
  dim: 0.01,
  heavy: 0.1,
  skill: 0.1,
  quench: 0.15,
  hurt: 0.03,
  slam: 0.01,
  toll: 0.05,
  unique: 0.08,
}
/** 담금의 빛(초). 폭발 반경까지 하얗게 켜졌다가 꺼진다 */
const QUENCH_LIGHT = { rise: 0.03, fall: 0.6, intensity: 2.2 }
/**
 * 떼가 한꺼번에 쓰러질 때 입자의 몫. 잇단 죽음의 무게가 `full`을 넘으면 그만큼 나눠 갖는다.
 * 무게는 틱마다 `fade`배로 준다. 하나하나가 옅어질 뿐 입자가 풀을 넘겨 먼저 것이 끊기지 않는다
 */
const CROWD = { full: 5, fade: 0.94, least: 0.12 }
/** 조각이 때린 쪽보다 나에게서 먼 쪽으로 흩어지는 정도와, 날아가는 세기 */
const SCATTER = { away: 0.9, push: 1.45 }
/**
 * 한 타격에 맞은 수가 키우는 것(04의 13.3절). 열여섯에서 끝난다.
 * `kick`은 화면 밀림에 더하는 배, `fly`는 조각이 더 멀리 날아가는 몫이다.
 * 멈춤은 규칙(CROWD_STOP)이 늘리고 여기서는 부서지는 때만 거기에 맞춘다. 넷부터 맞은 떼의 가운데에서 먼지와 파편이 한 번 더 솟는다
 */
const MANY = { from: 4, kick: 2.6, fly: 0.3, dust: 24, bits: 16, reach: 3.4 }
/** 날아온 몸이 떨어질 때와 벽에 부딪힐 때 화면을 미는 세기. 강공격이 1이다 */
const LAND = { floor: 0.18, wall: 0.4, felt: 9 }
/** 막 부서지는 몸에 섞는 흰색과 달아오른 빛. 무리가 함께 터져도 화면이 번쩍이지 않을 만큼이다 */
const SHATTER = { bright: 0.36, dim: 0.15, ember: 0.4 }
/** 맞은 내 몸의 붉은빛 */
const HURT = 0.4
/** 담금의 암전(초). 타격 섬광 세기가 100% 미만이면 길게 한다(05의 15.3절) */
export const QUENCH_SECONDS = { normal: 0.15, gentle: 0.3 }
/** 문을 때린 메머리가 몸에서 떨어진 거리(m) */
const GATE_ARM = 1.5
/** 엔딩에서 종에서 1 m 멀 때마다 늦게 갈라지는 틱 */
const CRACK_TICKS_PER_METRE = 2
/** 적의 내려치기가 화면을 미는 거리(m) */
const SLAM_REACH = 7

/** 지금 막 때린 것인가. 장판과 화상은 틱마다 오므로 섬광과 밀림을 주지 않는다 */
const isBlow = (source: HitSource | 'debug') =>
  source === 'light' || source === 'heavy' || source === 'skill'

/** 부서지기 전에 함께 멈춰 있는 틱 */
const holdOf = (source: HitSource | 'debug') =>
  source === 'light'
    ? HIT_STOP.light
    : source === 'heavy'
      ? HIT_STOP.heavy
      : source === 'execute' || source === 'quench'
        ? 4
        : 0

export interface Feedback {
  consume(events: readonly SimEvent[]): void
  /** 받아 둔 사건을 푼다. 이 프레임의 개체를 그리기 전에 부른다 */
  play(view: RenderView): void
  /** 사건 없이 이어지는 것: 끓는 메머리의 김과 불똥 */
  simmer(view: RenderView, heat: number): void
  /** 사건이 켠 점광을 `out`에 더한다 */
  lights(now: number, out: PointLightRequest[]): void
}

interface FeedbackParts {
  actors: Actors
  particles: Particles
  hits: Hits
  kick: Kick
  smooth: Smooth
  uniforms: SharedUniforms
  settings: Readonly<RenderSettings>
  heightAt(x: number, z: number): number
  /** 예고가 취소됐다 */
  dropTelegraph(index: number, gen: number, tick: number): void
  /** 담갔으므로 표적의 고리를 거둔다 */
  spendQuenchRing(): void
  /** 새 스킬과 상태의 바닥 자국. 테스트에는 없다 */
  marks?: SkillMarks
}

export function createFeedback(parts: FeedbackParts): Feedback {
  const { actors, particles, hits, kick, smooth, uniforms, settings, heightAt } = parts
  const swells = createSwells(particles, settings)
  /** 부르는 쪽이 배열을 다시 쓰므로 옮겨 적는다. 사건 객체는 바뀌지 않는다 */
  let waiting: SimEvent[] = []
  let serial = 0
  /** 이번 휘두름이 파문을 아직 내지 않았다 */
  let canRipple = false
  let ripple = 0
  let simmered = -1
  /** 등불과 깨진 등의 빛 */
  const lanterns: PointLightRequest[] = []
  let charged = 0
  /** 마지막에 쓴 스킬이 달군 형인가, 던진 갈고리가 닿은 거리(m) */
  let isHeated = false
  let casting: SkillId | null = null
  let hooked = 0
  /** 완벽 회피와 쌍메아리가 난 틱. 같은 틱의 고리와 적중을 가른다 */
  let dodgedAt = -1
  let echoedAt = -1
  /** 쇳울림이 터진 틱 */
  let tolledAt = -1
  /** 이름쇠가 도형으로 친 틱과, 그림자 날이 따라붙은 적 */
  let followedAt = -1
  const shades = { tick: -1, targets: new Set<string>() }
  const flash = { x: 0, y: 0, z: 0, radius: 1, start: Number.NEGATIVE_INFINITY }
  const flashLight: PointLightRequest = {
    id: 1,
    source: 'quench',
    x: 0,
    y: 0,
    z: 0,
    color: 'white',
    radius: 1,
    intensity: 0,
  }

  const burst = (
    kind: ParticleBurst['kind'],
    tick: number,
    x: number,
    y: number,
    z: number,
    radius: number,
    count: number,
    lifeTicks: number,
    size = 1,
  ) => {
    serial += 1
    particles.burst({ id: serial, kind, bornTick: tick, lifeTicks, x, y, z, radius, count, size })
  }
  const sendRipple = (tick: number, away: number) => {
    // 가장 오래된 줄을 덮는다
    uniforms.uRipple.value[ripple].set(away, tick / TICKS_PER_SEC, 1, 0)
    ripple = (ripple + 1) % uniforms.uRipple.value.length
  }

  /** 잇달아 쓰러진 무게와 마지막으로 센 틱 */
  const crowd = { weight: 0, tick: 0 }
  /** 이 죽음이 갖는 입자의 몫 0~1 */
  const shareOf = (tick: number) => {
    crowd.weight = crowd.weight * CROWD.fade ** Math.max(tick - crowd.tick, 0) + 1
    crowd.tick = tick
    return Math.max(Math.min(CROWD.full / crowd.weight, 1), CROWD.least)
  }

  /** 이 틱에 한 번에 맞은 떼. 여러 번 치는 스킬과 장판, 날아온 몸은 세지 않는다 */
  const swept = { tick: -1, hits: 0, weight: 0, x: 0, z: 0, isPushed: false }
  const countSwept = (events: readonly SimEvent[], view: RenderView) => {
    for (const each of events) {
      if (each.type !== 'hitLanded') continue
      if (!isBlow(each.source) && each.source !== 'quench') continue
      if (each.source === 'skill' && (isRepeating(casting) || isOrbiting(view))) continue
      if (swept.tick !== each.tick) {
        Object.assign(swept, { tick: each.tick, hits: 0, x: 0, z: 0, isPushed: false })
      }
      swept.x += each.x
      swept.z += each.z
      swept.hits += 1
      swept.weight = crowdWeight(swept.hits)
    }
  }
  /** 떼의 가운데에서 먼지와 파편이 한 덩이로 솟고 땅이 운다. 빛은 더하지 않는다 */
  const sweep = (tick: number, player: RenderView['player']) => {
    const { hits: count, weight } = swept
    if (count < MANY.from) return
    const [x, z] = [swept.x / count, swept.z / count]
    const y = heightAt(x, z)
    const radius = 1.2 + (MANY.reach - 1.2) * weight
    burst(
      'dust',
      tick,
      x,
      y + 0.12,
      z,
      radius,
      Math.round(MANY.dust * weight),
      44,
      1 + 0.5 * weight,
    )
    burst('rustChip', tick, x, y + 0.4, z, radius, Math.round(MANY.bits * weight), 46, 1.3)
    sendRipple(tick, Math.hypot(x - player.x, z - player.z))
  }

  /** 이 프레임에 날아가기 시작한 몸 */
  const flung = new Map<string, Extract<SimEvent, { type: 'bodyFlung' }>>()
  /** 날고 있는 몸에 담긴 것. 떨어진 자리에서 쏟는다 */
  const aloft = new Map<string, Medium>()
  const nameOf = ({ index, gen }: { index: number; gen: number }) => `${index}/${gen}`

  /** 몸의 재료가 튄다. 매질은 그 위에 얹힌다 */
  const crumble = (id: string, tick: number, x: number, z: number, share: number, wide: number) => {
    const { stuff, way, lead = 0, thud = 0 } = deathOf(id)
    const y = heightAt(x, z)
    // 부푸는 몸은 다 부푼 뒤에 쏟는다
    const at = way === WAY.spill ? tick + Math.round(lead * TICKS_PER_SEC) : tick
    const { kind, count } = STUFF_BITS[stuff]
    burst(kind, at, x, y + 0.8, z, 1.9 * wide, Math.ceil(count * share), 54, wide)
    if (stuff !== 'iron') burst('rustChip', at, x, y + 0.8, z, 1.6, Math.ceil(4 * share), 48)
    burst('dust', at + 6, x, y + 0.12, z, 1.1, Math.ceil(7 * share), 40)
    if (thud === 0) return
    // 통째로 넘어진 틀이 땅을 친다
    const down = tick + Math.round(lead * TICKS_PER_SEC)
    burst('dust', down, x, y + 0.12, z, 1.1 + 0.5 * thud, Math.ceil(9 * thud * share), 44, 1.2)
    burst('rustChip', down + 19, x, y + 0.3, z, 1.3, Math.ceil(7 * thud * share), 44, 1.2)
  }

  /** 매질마다 다르게 흩어진다 */
  const spill = (medium: Medium, tick: number, x: number, y: number, z: number, share: number) => {
    const some = (count: number) => Math.ceil(count * share)
    if (medium === 'water') burst('steam', tick, x, y + 0.5, z, 1.5, some(7), 42)
    else if (medium === 'oil') {
      burst('smoke', tick, x, y + 0.5, z, 0.7, some(7), 54)
      burst('flame', tick, x, y + 0.4, z, 0.7, some(8), 24)
    } else {
      burst('ash', tick, x, y + 0.8, z, 1.7, some(26), 60)
      burst('dust', tick, x, y + 0.3, z, 1.3, some(6), 40)
    }
  }

  /** 굴과 새 적의 효과가 쓰는 것. 화면 밀림은 강공격의 세기로 잰다 */
  const delveTools = (tick: number, { player }: RenderView) => ({
    burst,
    heightAt,
    marks: parts.marks,
    push: (dirX: number, dirZ: number, amount: number) => {
      if (amount > 0.02) kick.add(tick, dirX, dirZ, KICK.heavy * amount)
    },
    ripple: (x: number, z: number) =>
      sendRipple(tick, Math.max(Math.hypot(x - player.x, z - player.z), 0.4)),
  })

  const play = (event: SimEvent, view: RenderView, cores: { left: number }) => {
    const { tick } = event
    const { player } = view
    switch (event.type) {
      case 'swingStarted': {
        const hit = event.hitTicks + 1
        const job = view.run?.job ?? DEFAULT_JOB
        actors.player.swing(hit, event.kind === 'heavy' ? hit : jobHead(job, event.head).strike)
        parts.marks?.jobs.swing(event, job)
        canRipple = true
        return
      }
      case 'hitLanded': {
        const { x, z, source, target, facing } = event
        if (source === 'skill' && casting === 'skill.runnerHook') {
          hooked = Math.max(hooked, Math.hypot(x - player.x, z - player.z))
        }
        if (event.byBody) {
          // 날아온 몸에 치였다. 어두운 쇳조각과 먼지로만 읽힌다
          const floor = heightAt(x, z)
          const [dx, dz] = [Math.cos(facing), Math.sin(facing)]
          burst('rustChip', tick, x, floor + 0.9, z, 1.2, 6, 34, 1.3)
          burst('dust', tick, x, floor + 0.2, z, 0.9, 4, 30)
          actors.flinch(target, dx, dz, 1.7)
          return
        }
        parts.marks?.jobs.hit(event, view, burst)
        const [dirX, dirZ] = [Math.cos(facing), Math.sin(facing)]
        const y = heightAt(x, z) + HIT_HEIGHT
        if (tick === echoedAt && source === 'light') {
          // 뒤따르는 타격이다. 손에 든 메가 닿은 것이 아니라 맞은 자리의 쇠가 한 번 더 운다
          parts.marks?.ring('echo', tick, x, z, 1.1, 2)
          burst('rustChip', tick, x, y, z, 0.8, 6, 32, 1.4)
          actors.flinch(target, dirX, dirZ, 0.8)
          return
        }
        if (tick === shades.tick && shades.targets.has(`${target.index}/${target.gen}`)) {
          actors.flinch(target, dirX, dirZ, 0.7)
          return
        }
        if (!isBlow(source)) {
          if (source === 'field' || source === 'burning') {
            burst('spark', tick, x, y - 0.4, z, 0.5, 3, 18)
          } else actors.flinch(target, dirX, dirZ, 1.4)
          return
        }
        if ((tick === tolledAt || tick === followedAt) && source === 'skill') {
          // 쇳울림과 이름쇠의 뒤따르는 타격은 떼를 한꺼번에 친다. 모두가 희게 켜지지 않게 몸만 밀린다
          actors.flinch(target, dirX, dirZ, 1.2)
          return
        }
        const heavy = source === 'heavy' || event.critical
        // 핵은 번짐까지 치면 섬광의 넓이 기준을 넘는다. 시계가 허락한 적중에만 켠다
        const isBright = hits.land(tick, x, z, target.index, target.gen)
        const { left } = cores
        particles.strike(
          { tick, x, y, z },
          dirX,
          dirZ,
          source === 'heavy' ? 'heavy' : heavy ? 'critical' : 'light',
          isBright && (source === 'heavy' ? left > 0 : left === MAX_CORES),
          left === MAX_CORES,
        )
        if (isBright) cores.left -= 1
        actors.flinch(target, dirX, dirZ, heavy ? 1.3 : 0.8)
        if (source !== 'skill') actors.player.land()
        if (source === 'heavy') burst('dust', tick, x, y - HIT_HEIGHT + 0.12, z, 1.3, 9, 30)
        // 여러 번 치는 고유 스킬은 칠 때마다 화면을 밀지 않는다
        const isSoft =
          source === 'light'
            ? !isBright
            : source === 'skill' && (isRepeating(casting) || isOrbiting(view))
        if (isSoft) kick.add(tick, dirX, dirZ, KICK.dim)
        else if (swept.tick !== tick) kick.add(tick, dirX, dirZ, KICK[source])
        else if (!swept.isPushed) {
          // 맞은 수만큼 여러 번 밀지 않고 한 번을 그만큼 크게 민다
          swept.isPushed = true
          kick.add(tick, dirX, dirZ, KICK[source] * (1 + MANY.kick * swept.weight))
          sweep(tick, player)
        }
        if (canRipple) {
          canRipple = false
          sendRipple(tick, Math.hypot(x - player.x, z - player.z))
        }
        return
      }
      case 'hitBlocked': {
        const { x, z, facing } = event
        const [dirX, dirZ] = [Math.cos(facing), Math.sin(facing)]
        particles.clang({ tick, x, y: heightAt(x, z) + HIT_HEIGHT, z }, dirX, dirZ)
        actors.player.land()
        // 뚜껑이 닳는다는 것이 보인다. 막히기만 하는 것이 아니다
        burst('rustChip', tick, x, heightAt(x, z) + HIT_HEIGHT, z, 0.9, 5, 30)
        // 되튄 손이 화면을 반대로 민다
        kick.add(tick, -dirX, -dirZ, KICK.light)
        return
      }
      case 'shieldBroken': {
        const { x, z, facing, target } = event
        const [dirX, dirZ] = [Math.cos(facing), Math.sin(facing)]
        const y = heightAt(x, z)
        actors.breakShield(target, dirX, dirZ, tick + 2)
        actors.flinch(target, dirX, dirZ, 1.8)
        const isBright = hits.land(tick, x, z, -1, 0)
        particles.strike(
          { tick, x: x - 0.4 * dirX, y: y + HIT_HEIGHT, z: z - 0.4 * dirZ },
          dirX,
          dirZ,
          'critical',
          isBright && cores.left > 0,
          cores.left === MAX_CORES,
        )
        if (isBright) cores.left -= 1
        burst('rustChip', tick + 2, x, y + 1, z, 1.6, 14, 40)
        kick.add(tick, dirX, dirZ, KICK.heavy)
        return
      }
      case 'enemyDied': {
        const { x, z, source, facing, target, medium, id } = event
        const y = heightAt(x, z)
        const crowded = swept.tick === tick && source !== 'field' ? swept.weight : 0
        // 떼를 한 번에 쓸면 조금 더 멈췄다가 함께 무너진다. 규칙의 멈춤을 그대로 따른다
        const held =
          source === 'heavy'
            ? Math.min(Math.floor(swept.hits / CROWD_STOP.per), CROWD_STOP.most)
            : 0
        const at = tick + holdOf(source) + (crowded > 0 ? held : 0)
        // 잇달아 쓰러뜨려도 시계가 허락한 틱에만 세게 희어진다
        const isBright = hits.isBright(tick)
        const white = !isBlow(source) ? 0 : isBright ? SHATTER.bright : SHATTER.dim
        // 담금으로 함께 터지는 무리는 시계의 한 번을 이미 썼다
        const ember = isBright || source === 'quench' || source === 'execute' ? SHATTER.ember : 0
        parts.marks?.jobs.uniques.fell(event)
        const thrown = flung.get(nameOf(target))
        if (thrown) {
          aloft.set(nameOf(target), medium)
          // 부서지는 것은 떨어진 자리에서다. 파편과 매질은 `bodyLanded`가 뿌린다
          const [dirX, dirZ] = [0.8 * Math.cos(thrown.facing), 0.8 * Math.sin(thrown.facing)]
          const [glow, inner] = [white * settings.hitFlash, ember * settings.hitFlash]
          actors.shatter(target, dirX, dirZ, at, glow, inner, thrown)
          burst('dust', at, x, y + 0.12, z, 0.9, 4, 34)
          return
        }
        // 넓은 휘두름에 함께 죽은 떼가 한쪽으로 쏠리지 않고 부채로 흩어진다
        const gap = Math.hypot(x - player.x, z - player.z) || 1
        const wayX = Math.cos(facing) + (SCATTER.away * (x - player.x)) / gap
        const wayZ = Math.sin(facing) + (SCATTER.away * (z - player.z)) / gap
        const way = (SCATTER.push * (1 + MANY.fly * crowded)) / (Math.hypot(wayX, wayZ) || 1)
        const [dirX, dirZ] = [wayX * way, wayZ * way]
        const share = shareOf(tick)
        actors.shatter(target, dirX, dirZ, at, white * settings.hitFlash, ember * settings.hitFlash)
        crumble(id, at, x, z, share, 1 + 0.25 * crowded)
        spill(medium, at, x, y, z, share)
        return
      }
      // `enemyDied`가 함께 푼다
      case 'bodyFlung':
        return
      case 'bodyLanded': {
        const { x, z, facing, wall, id } = event
        const y = heightAt(x, z)
        const share = shareOf(tick)
        actors.land(event.target, tick)
        crumble(id, tick, x, z, share, wall ? 1.35 : 1.15)
        const name = nameOf(event.target)
        const medium = aloft.get(name)
        aloft.delete(name)
        if (medium) spill(medium, tick, x, y, z, share)
        burst('dust', tick, x, y + (wall ? 0.7 : 0.12), z, 1.5, Math.ceil(9 * share), 44, 1.3)
        const away = Math.hypot(x - player.x, z - player.z)
        const felt = Math.max(1 - away / LAND.felt, 0) * share
        const push = KICK.heavy * (wall ? LAND.wall : LAND.floor) * felt
        if (push > 0.002) kick.add(tick, Math.cos(facing), Math.sin(facing), push)
        return
      }
      case 'quenched': {
        const { x, z, heat, radius, stage } = event
        const y = heightAt(x, z)
        // 담금은 미루지 않는다. 다만 앞의 빛이 몫을 다 썼으면 핵의 번짐을 뺀다
        const hasRoom = hits.quench(tick)
        parts.spendQuenchRing()
        particles.quench({ tick, x, y, z, heat, radius })
        const facing = Math.atan2(z - player.z, x - player.x)
        const [dirX, dirZ] = [Math.cos(facing), Math.sin(facing)]
        particles.strike({ tick, x, y: y + 1, z }, dirX, dirZ, 'heavy', true, hasRoom)
        const count = Math.min(Math.round(13 * radius), 52 + 14 * (stage - 1))
        burst('steam', tick, x, y, z, radius, Math.max(count, 24), 60)
        // 땅을 훑고 나가는 먼지 고리
        burst('dust', tick, x, y + 0.12, z, 0.8 * radius, 22, 44)
        burst('spark', tick, x, y + 0.3, z, 0.7 * radius, 24, 40)
        const { normal, gentle } = QUENCH_SECONDS
        smooth.quench(tick / TICKS_PER_SEC, settings.hitFlash < 1 ? gentle : normal)
        Object.assign(flash, { x, y: y + 1, z, radius, start: tick })
        const away = Math.hypot(x - player.x, z - player.z) || 1
        const many = swept.tick === tick ? 1.2 * swept.weight : 0
        kick.add(tick, (x - player.x) / away, (z - player.z) / away, KICK.quench * (1 + many))
        sendRipple(tick, 0.5)
        return
      }
      case 'skillUsed': {
        const def = skillDefOf(event.skill)
        actors.player.cast(event.skill)
        actors.player.swing(def.windup + def.strike, def.strike)
        isHeated = event.heated
        casting = event.skill
        hooked = 0
        const branch = branchIn(view.run, event.skill)
        parts.marks?.jobs.used(event, branch, burst)
        if (event.skill === 'skill.anvilStance' && branch > 0) {
          const { x, z, facing } = event
          const half = branch === 1 ? 1.5 : 0.85
          parts.marks?.arc('guard', tick, { x, z, facing, radius: 1.9, half }, branch)
        }
        return
      }
      case 'branchFired': {
        const { x, z, facing, skill } = event
        const push = parts.marks?.jobs.branches.fired(event, view, burst) ?? 0
        if (skill === 'skill.edgeDash' && event.shape) {
          parts.marks?.jobs.sets.passed(tick, x, z, facing, event.shape)
        }
        if (BRANCH_REPEATS.has(skill)) followedAt = tick
        if (push > 0) kick.add(tick, Math.cos(facing), Math.sin(facing), push * KICK.skill)
        if (push >= 0.8) sendRipple(tick, Math.max(Math.hypot(x - player.x, z - player.z), 0.4))
        return
      }
      case 'setFired': {
        // 벌은 떼를 한꺼번에 친다. 맞은 적이 모두 희게 켜지지 않게 몸만 밀린다
        followedAt = tick
        const push = parts.marks?.jobs.sets.fired(event, view, burst) ?? 0
        if (push > 0) kick.add(tick, 0, 0.6, KICK.unique * push)
        return
      }
      case 'blessingFired': {
        // 덕은 겹겹이 한꺼번에 터진다. 맞은 적이 모두 희게 켜지지 않게 한다
        followedAt = tick
        const push = parts.marks?.jobs.blessings.fired(event, view, burst) ?? 0
        if (push > 0) kick.add(tick, 0, 0.6, KICK.unique * push)
        return
      }
      case 'setCompleted':
        parts.marks?.jobs.sets.completed(event, burst)
        return
      case 'skillStruck': {
        const { x, z, shape, facing, skill } = event
        const y = heightAt(x, z)
        const branch = branchIn(view.run, skill)
        if (isJobSkill(skill)) {
          if (skill === 'skill.edgeDash') parts.marks?.jobs.sets.passed(tick, x, z, facing, shape)
          const push = parts.marks?.jobs.struck(event, branch, burst) ?? 0
          if (push > 0) kick.add(tick, Math.cos(facing), Math.sin(facing), push * KICK.skill)
          if (push >= 0.8) sendRipple(tick, Math.hypot(x - player.x, z - player.z))
          return
        }
        if (skill in LEARNED) {
          parts.marks?.strike(skill, tick, x, z, facing, shape, isHeated, branch)
          playLearned(event, view, isHeated, burst, heightAt, branch)
          if (skill === 'skill.runnerHook' && shape.kind === 'lane') {
            actors.hook(tick, facing, hooked || shape.length, branch === 3 ? 0 : branch)
          }
          // 말뚝은 때릴 때마다 운다. 그때마다 화면을 밀지 않는다
          if (skill !== 'skill.echoStake' && skill !== 'skill.addedTemper') {
            const push = skill === 'skill.pinNail' ? KICK.skill : KICK.light
            kick.add(tick, Math.cos(facing), Math.sin(facing), push)
          }
          return
        }
        if (tick === dodgedAt && skill === 'skill.ringIron' && shape.kind === 'circle') {
          // 맞울림. 울림쇠의 사건을 빌리지만 스킬이 아니다. 두 고리가 맞지르고 바람은 없다
          parts.marks?.ring('counter', tick, x, z, shape.radius)
          burst('rustChip', tick + 6, x, y + 0.3, z, 0.6 * shape.radius, 10, 34, 1.3)
          burst('dust', tick, x, y + 0.1, z, shape.radius, 12, 40)
          return
        }
        playBranch(event, branch, parts.marks, burst, heightAt)
        // 달군 울림쇠는 8틱마다 고리 셋이 번진다. 시계가 허락한 고리만 밝고 나머지는 옅다
        const isBright = hits.claim(tick)
        const push = isBright ? KICK.skill : KICK.dim
        if (shape.kind === 'circle') {
          const dust = (isBright ? 9 : 3) * shape.radius
          burst('dust', tick, x, y + 0.12, z, shape.radius, Math.round(dust), 36)
          particles.gust({ tick, x, y: y + 0.4, z }, facing, 360, shape.radius, isBright)
          sendRipple(tick, 0.6)
          kick.add(tick, 0, 0.6, push)
          return
        }
        if (shape.kind !== 'sector') return
        // 불똥 다섯은 뷰의 투사체라 따로 그린다. 여기서는 메가 쓸고 간 자리만 튄다
        const reach = event.skill === 'skill.sparkCast' ? 4.2 : shape.radius
        particles.gust({ tick, x, y: y + 0.8, z }, facing, shape.degrees, reach, isBright)
        kick.add(tick, Math.cos(facing), Math.sin(facing), push)
        return
      }
      case 'parried': {
        const { x, z, facing } = event
        const [dirX, dirZ] = [Math.cos(facing), Math.sin(facing)]
        const y = heightAt(x, z)
        // 막아 낸 쇠에서 불똥이 때린 쪽으로 되튄다. 밝은 핵은 되친 적중이 섬광 시계에서 받는다
        particles.clang({ tick, x: x + 0.7 * dirX, y: y + 1.15, z: z + 0.7 * dirZ }, -dirX, -dirZ)
        burst('spark', tick, x + 0.7 * dirX, y + 1.1, z + 0.7 * dirZ, 1.1, 10, 28)
        burst('dust', tick, x, y + 0.1, z, 1.1, 8, 34)
        if (branchIn(view.run, 'skill.anvilStance') === 2) {
          // 갚음. 받은 힘이 달아올라 되튄다
          burst('flame', tick, x + 0.9 * dirX, y + 0.9, z + 0.9 * dirZ, 0.6, 7, 34)
        }
        actors.player.parry()
        sendRipple(tick, 0.4)
        kick.add(tick, -dirX, -dirZ, KICK.skill)
        return
      }
      case 'projectileEnded': {
        parts.marks?.jobs.ended(event, burst)
        if (event.attack !== 'skill.sparkCast') return
        const y = heightAt(event.x, event.z)
        burst('spark', tick, event.x, y + 0.8, event.z, 0.8, 7, 26)
        burst('dust', tick, event.x, y + 0.1, event.z, 0.5, 3, 28)
        return
      }
      case 'gateStruck':
      case 'wedgeStruck': {
        // 문은 넓어 사건의 자리가 가운데다. 메가 닿은 자리는 내 앞이다
        const { facing, heat, heavy } = event
        const [dirX, dirZ] = [Math.cos(facing), Math.sin(facing)]
        const x = player.x + GATE_ARM * dirX
        const z = player.z + GATE_ARM * dirZ
        const y = heightAt(x, z) + HIT_HEIGHT
        if (heat === 1) particles.clang({ tick, x, y, z }, dirX, dirZ)
        else {
          const isBright = hits.land(tick, x, z, -1, 0)
          particles.strike(
            { tick, x, y, z },
            dirX,
            dirZ,
            heavy ? 'heavy' : 'light',
            isBright && cores.left > 0,
            cores.left === MAX_CORES,
          )
          if (isBright) cores.left -= 1
        }
        burst('rustChip', tick, x, y, z, 0.9, heavy ? 10 : 4, 32)
        actors.player.land()
        kick.add(tick, dirX, dirZ, heavy ? KICK.heavy : KICK.dim)
        return
      }
      case 'gateOpened': {
        const y = heightAt(event.x, event.z)
        burst('dust', tick, event.x, y + 0.12, event.z, 2.4, 20, 60)
        burst('rustChip', tick, event.x, y + 1.4, event.z, 2, 16, 44)
        return
      }
      case 'chestOpened': {
        const y = heightAt(event.x, event.z)
        burst('dust', tick, event.x, y + 0.5, event.z, 0.9, 7, 44)
        burst('spark', tick, event.x, y + 0.7, event.z, 0.8, 8, 34)
        return
      }
      case 'perfectDodge':
        dodgedAt = tick
        actors.ghost(tick)
        return
      case 'rolled':
        burst('dust', tick, event.x, heightAt(event.x, event.z) + 0.1, event.z, 0.8, 5, 26)
        return
      case 'playerHurt': {
        const { x, z, facing, staggered } = event
        const [dirX, dirZ] = [Math.cos(facing), Math.sin(facing)]
        actors.player.flinch(dirX, dirZ, player.facing, staggered ? 1 : 2)
        actors.hurt(tick, HURT * settings.hitFlash)
        const y = heightAt(x, z)
        burst('spark', tick, x - 0.3 * dirX, y + 1.1, z - 0.3 * dirZ, 1, 9, 20)
        burst('dust', tick, x, y + 0.1, z, 0.7, 4, 26)
        kick.add(tick, dirX, dirZ, KICK.hurt)
        return
      }
      case 'playerDied': {
        const y = heightAt(event.x, event.z)
        burst('ash', tick + 20, event.x, y + 0.5, event.z, 1.4, 18, 70)
        burst('dust', tick + 42, event.x, y + 0.1, event.z, 1.2, 9, 44)
        return
      }
      case 'revived': {
        const y = heightAt(event.x, event.z)
        burst('spark', tick, event.x, y + 0.3, event.z, 1.6, 26, 44)
        sendRipple(tick, 0.4)
        return
      }
      case 'flaskUsed': {
        const y = heightAt(player.x, player.z)
        burst('steam', tick + 14, player.x, y + 1.2, player.z, 0.5, 3, 34)
        return
      }
      case 'boilOpened': {
        const { high } = actors.hammer
        burst('spark', tick, high[0], high[1], high[2], 1.2, 14, 30)
        burst('steam', tick, high[0], high[1], high[2], 0.7, 4, 40)
        return
      }
      case 'boilEnded': {
        // 헛김. 담그지 못한 열이 한꺼번에 샌다
        if (event.reason !== 'fizzle') return
        const y = heightAt(event.x, event.z)
        burst('steam', tick, event.x, y + 0.6, event.z, 1.8, 14, 54)
        return
      }
      case 'heatBandChanged': {
        const { high } = actors.hammer
        const rank = { black: 0, red: 1, yellow: 2, white: 3 }
        if (rank[event.to] > rank[event.from]) {
          burst('spark', tick, high[0], high[1], high[2], 0.9, 5 + 3 * rank[event.to], 26)
        }
        return
      }
      case 'bellPlateStruck': {
        // 메가 닿은 자리는 종판에서 내 쪽이다
        const { x, z, facing, heavy } = event
        const [dirX, dirZ] = [Math.cos(facing), Math.sin(facing)]
        const at = { tick, x: x - 0.35 * dirX, y: heightAt(x, z) + HIT_HEIGHT, z: z - 0.35 * dirZ }
        const isBright = hits.land(tick, x, z, -1, 0)
        const weight = heavy ? 'heavy' : 'light'
        particles.strike(
          ...([at, dirX, dirZ, weight, isBright && cores.left > 0] as const),
          cores.left === MAX_CORES,
        )
        if (isBright) cores.left -= 1
        actors.player.land()
        kick.add(tick, dirX, dirZ, heavy ? KICK.heavy : isBright ? KICK.light : KICK.dim)
        return
      }
      case 'endingStep': {
        const { x, z } = event
        if (event.step === 'quenching') {
          // 종메의 열이 불똥이 되어 금으로 건너간다
          for (let i = 0; i < 6; i++) {
            const t = (i + 1) / 7
            const [sx, sz] = [player.x + (x - player.x) * t, player.z + (z + 3.6 - player.z) * t]
            burst('spark', tick + 10 + 14 * i, sx, heightAt(sx, sz) + 1.2 + t, sz, 0.7, 10, 44)
          }
          return
        }
        if (event.step !== 'cracking') return
        // 청동이 종에 가까운 것부터 갈라져 떨어진다. 밝아지는 것은 없다
        view.enemies.forEach((enemy, index) => {
          // 종 안에 숨은 추는 보이지 않는다
          if (
            !enemy.alive ||
            (enemy.id === 'boss.bellTongue' && isTongueInside(view.boss?.tongue, enemy))
          )
            return
          const away = Math.hypot(enemy.x - x, enemy.z - z)
          const at = tick + 8 + Math.round(CRACK_TICKS_PER_METRE * away)
          const [dirX, dirZ] = [(enemy.x - x) / (away || 1), (enemy.z - z) / (away || 1)]
          const target = { index, gen: enemy.gen }
          if (!actors.shatter(target, 0.3 * dirX, 0.3 * dirZ, at, 0, 0)) return
          const y = heightAt(enemy.x, enemy.z)
          burst('rustChip', at, enemy.x, y + 0.9, enemy.z, 1.2, 9, 50)
          burst('dust', at + 10, enemy.x, y + 0.12, enemy.z, 1, 6, 60)
        })
        const y = heightAt(player.x, player.z)
        burst('rustChip', tick + 98, player.x, y + 1, player.z, 0.7, 10, 50)
        burst('dust', tick + 112, player.x, y + 0.1, player.z, 0.8, 6, 60)
        return
      }
      case 'telegraphCancelled':
        parts.dropTelegraph(event.hazard.index, event.hazard.gen, tick)
        return
      case 'attackStruck': {
        if (strikeDelve(event, delveTools(tick, view), player)) return
        const { shape, facing } = event
        // 도형의 가운데에서 먼지가 솟는다. 돌진은 떠난 자리에서만 인다
        const isDash = (ATTACKS[event.attack as keyof typeof ATTACKS]?.travel ?? null) !== null
        const reach = shape.kind === 'lane' && !isDash ? 0.55 * shape.length : 0
        // 진자는 띠의 가운데가 아니라 추가 멎은 자리에서 먼지가 인다
        const swung = event.attack.startsWith('attack.pendulum')
          ? view.enemies.find(({ alive, id }) => alive && id === 'boss.bellTongue')
          : undefined
        const x = swung?.x ?? event.x + reach * Math.cos(facing)
        const z = swung?.z ?? event.z + reach * Math.sin(facing)
        const y = heightAt(x, z)
        burst('dust', tick, x, y + 0.12, z, shape.kind === 'circle' ? shape.radius : 1.1, 11, 34)
        burst('rustChip', tick, x, y + 0.1, z, 1, 8, 32)
        const away = Math.hypot(x - player.x, z - player.z)
        if (away < SLAM_REACH) {
          kick.add(
            tick,
            Math.cos(facing),
            Math.sin(facing),
            KICK.slam * (1 - (0.6 * away) / SLAM_REACH),
          )
        }
        return
      }
      case 'uniqueFired': {
        if (event.unique !== 'unique.twinEcho') {
          const push = parts.marks?.jobs.uniques.fired(event, view, burst) ?? null
          if (push === null) break
          if (FOLLOWS.has(event.unique)) followedAt = tick
          if (event.unique === 'unique.mirrorEdge' && event.target) {
            if (shades.tick !== tick) shades.targets.clear()
            shades.tick = tick
            shades.targets.add(`${event.target.index}/${event.target.gen}`)
          }
          if (event.unique === 'unique.bellHood') sendRipple(tick, 0.5)
          if (push > 0) kick.add(tick, 0, 0.6, KICK.unique * push)
          return
        }
        echoedAt = tick
        const { x, z } = event
        const at = { x, z, facing: player.facing, radius: 2.9, half: 0.95 }
        parts.marks?.arc('twin', tick, at)
        const [fx, fz] = [x + 1.7 * Math.cos(at.facing), z + 1.7 * Math.sin(at.facing)]
        burst('dust', tick, fx, heightAt(fx, fz) + 0.1, fz, 1, 7, 34)
        return
      }
      case 'spreeRaised': {
        // 둘레의 결이 몸으로 모이고 메머리에서 불똥이 듣는다. 밝게 켜지 않는다
        const { high } = actors.hammer
        parts.marks?.ring('gather', tick, event.x, event.z, 1.7 + 0.25 * event.step)
        burst('spark', tick, high[0], high[1], high[2], 1.1, 6 + 3 * event.step, 34)
        return
      }
      case 'spreeBurst': {
        // 쇳울림. 빛이 아니라 땅의 고리와 먼지로 읽힌다
        const { x, z, radius } = event
        const y = heightAt(x, z)
        tolledAt = tick
        parts.marks?.ring('toll', tick, x, z, radius)
        burst('dust', tick, x, y + 0.12, z, 0.92 * radius, 26, 50)
        burst('rustChip', tick + 4, x, y + 0.3, z, 0.6 * radius, 12, 40, 1.2)
        sendRipple(tick, 0.5)
        kick.add(tick, 0, 0.6, KICK.toll)
        return
      }
      case 'lootDropped': {
        const { x, z, tier, set } = event
        const y = heightAt(x, z)
        if (event.hidden) return
        if (tier !== 'named' && !set) {
          // 담금강은 작게 튄다. 흔한 것은 조용하다
          if (tier === 'quenchSteel') burst('spark', tick + 4, x, y + 0.3, z, 0.8, 8, 40, 1.2)
          return
        }
        // 이름쇠와 벌이 떨어졌다. 기둥이 솟는 동안 땅이 한 번 울린다
        parts.marks?.ring('toll', tick + 6, x, z, 3.2)
        burst('spark', tick + 4, x, y + 0.3, z, 1.6, 22, 60, 1.3)
        burst('dust', tick, x, y + 0.1, z, 2.2, 14, 50)
        sendRipple(tick, Math.hypot(x - player.x, z - player.z))
        return
      }
      case 'lootTaken': {
        // 상자와 도편수의 이름쇠는 바닥을 거치지 않는다
        if (event.drop || (event.item.tier !== 'named' && !event.item.set)) break
        const { x, z } = event
        parts.marks?.ring('toll', tick, x, z, 3.2)
        burst('spark', tick, x, heightAt(x, z) + 0.6, z, 1.6, 22, 60, 1.3)
        return
      }
      case 'echoStarted':
      case 'echoCleared': {
        // 온 골짜기가 다시 운다. 큰 고리 둘이 잇달아 밀려 나간다. 하늘과 불씨는 vfx/echoAir.ts가 맡는다
        const { x, z } = event
        const y = heightAt(x, z)
        parts.marks?.ring('toll', tick, x, z, 9)
        parts.marks?.ring('toll', tick + 26, x, z, 14)
        burst('dust', tick, x, y + 0.12, z, 5, 30, 70)
        burst('spark', tick + 8, x, y + 0.3, z, 4, 34, 90, 1.4)
        burst('ash', tick + 10, x, y + 0.6, z, 6, 24, 90, 1.6)
        sendRipple(tick, 0.5)
        sendRipple(tick + 26, 0.5)
        kick.add(tick, 0, 0.6, KICK.skill)
        return
      }
      case 'orbTaken':
        burst('spark', tick, event.x, heightAt(event.x, event.z) + 1, event.z, 0.45, 3, 24)
        return
      case 'enemyWoke': {
        const y = heightAt(event.x, event.z)
        burst('dust', tick, event.x, y + 0.1, event.z, 1, 7, 40)
        burst('ash', tick, event.x, y + 0.3, event.z, 1, 8, 44)
        return
      }
    }
    if (event.type === 'logThrown') actors.tossLog(event.hazard, event.x, event.z)
    if (playDelve(event, view, delveTools(tick, view))) return
    if (parts.marks && playGrowth(event, view, { ...parts, marks: parts.marks, burst })) return
    if (!('x' in event)) return
    const { x, z } = event
    swells.start(event, heightAt(x, z))
    for (const { kind, after, up, radius, count, lifeTicks } of forestPuffs(event)) {
      burst(kind, tick + after, x, heightAt(x, z) + up, z, radius, count, lifeTicks)
    }
    if (event.type === 'wedgeDriven') sendRipple(tick, Math.hypot(x - player.x, z - player.z))
  }

  return {
    consume(events) {
      for (const event of events) waiting.push(event)
    },
    play(view) {
      if (waiting.length === 0) return
      const events = waiting
      waiting = []
      const cores = { left: MAX_CORES }
      flung.clear()
      for (const each of events) if (each.type === 'bodyFlung') flung.set(nameOf(each.target), each)
      const { x, z } = view.player
      // 핵은 가까운 적에게 준다. 넘지 않으면 차례를 바꿀 일이 없다
      const blows = events.filter((each) => each.type === 'hitLanded')
      if (blows.length > MAX_CORES) {
        blows.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))
        const rank = new Map(blows.map((each, i) => [each as SimEvent, i]))
        // 죽음은 그 적중 뒤에 푼다. 이 틱이 밝은지 적중이 정한다
        const order = (each: SimEvent) =>
          rank.get(each) ?? (each.type === 'enemyDied' ? blows.length : -1)
        events.sort((a, b) => order(a) - order(b))
      }
      countSwept(events, view)
      // 바람은 적중 뒤에 푼다. 적중이 이 틱의 몫을 받으면 바람도 함께 밝다
      const isGust = (each: SimEvent) => each.type === 'skillStruck'
      for (const event of events) if (!isGust(event)) play(event, view, cores)
      for (const event of events) if (isGust(event)) play(event, view, cores)
    },
    simmer(view, heat) {
      const { tick } = view.time
      const { charge01 } = view.player
      if (charge01 === 1 && charged < 1 && !view.fx) {
        // 다 모였다. 놓아도 되는 순간을 메머리가 알린다
        const { high } = actors.hammer
        burst('spark', tick, high[0], high[1], high[2], 1.3, 16, 24)
      }
      charged = charge01
      // 고정 장면에는 사건이 없고 연출도 직접 준다
      if (view.fx || tick === simmered || !view.player.alive || view.player.motion === 'dead')
        return
      const isFirst = simmered < 0
      simmered = tick
      if (isFirst) return
      leakStatuses(view, heightAt(view.player.x, view.player.z), burst)
      leakFoes(view.enemies, view.player, tick, heightAt, burst)
      leakWild(view.enemies, view.projectiles, view.player, tick, { burst, heightAt })
      leakStreet(view, tick, heightAt, burst, lanterns)
      const { high } = actors.hammer
      const isBoiling = view.player.boil.state === 'running'
      if (isBoiling && tick % 5 === 0) {
        burst('steam', tick, high[0], high[1], high[2], 0.25, 1, 40)
      }
      // 황열부터 불똥이 듣는다. 뜨거울수록 잦다
      const gap = isBoiling ? 4 : heat >= 75 ? 7 : heat >= 50 ? 14 : 0
      if (gap > 0 && tick % gap === 0) {
        burst('spark', tick, high[0], high[1], high[2], 0.45, 1, 30)
      }
    },
    lights(now, out) {
      swells.lights(now, out)
      out.push(...lanterns)
      const age = (now - flash.start) / TICKS_PER_SEC
      const { rise, fall, intensity } = QUENCH_LIGHT
      if (age < 0 || age >= rise + fall || settings.hitFlash === 0) return
      const level = age < rise ? age / rise : (1 - (age - rise) / fall) ** 2
      flashLight.x = flash.x
      flashLight.y = flash.y
      flashLight.z = flash.z
      // 빛의 앞날이 0.15초에 폭발 반경까지 번진다
      flashLight.radius = flash.radius * Math.min(0.45 + (0.55 * age) / 0.15, 1)
      flashLight.intensity = intensity * level * settings.hitFlash
      out.push(flashLight)
    },
  }
}
