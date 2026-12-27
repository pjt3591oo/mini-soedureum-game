// 이어 도는 소리(02의 15.2절 7·15·20·26·31·38번). 뷰에서 지금 돌아야 할 것과 그 크기를 정한다.
// 소리를 내지 않으므로 Node에서 검사할 수 있다. 켜고 끄고 옮겨 가는 것은 mixer가 한다.
import { SIDE_BELLS } from '../data/bellNotes.ts'
import type { AmbiencePlace, CueVariant } from '../data/soundCues.ts'
import { PIT_RADIUS, PITS } from '../data/world/outerTerrain.ts'
import { VALLEY_LAYOUT } from '../data/world/valleyLayout.ts'
import type { RegionId } from '../shared/ids.ts'
import type { Vec2 } from '../shared/types.ts'
import type { SimView } from '../sim/view.ts'
import { type LoopLevel, loopLevel, panOf } from './cueMap.ts'

/** 월드에 놓인 것 가운데 소리가 나는 것. app이 무대의 구조물에서 뽑아 넘긴다 */
export interface SoundPlaces {
  /** 화로와 타는 가마 */
  readonly fires: readonly Readonly<Vec2>[]
  readonly lamps: readonly Readonly<Vec2>[]
}
export const NO_PLACES: SoundPlaces = { fires: [], lamps: [] }

/** 울림과 음악이 아는 자리. 거리는 제 환경음 파형이 없어 `STREET_BED`를 빌린다 */
export type SoundPlace = Exclude<AmbiencePlace, 'windZone'> | typeof STREET
const STREET = 'region.sunkenStreet'

export interface LoopCall extends LoopLevel {
  variant: CueVariant
  pan: number
  /** 켜지고 꺼지고 고쳐지는 데 걸리는 초 */
  fade: number
}

/** 들리는 거리(m) */
const REACH = { moths: 12, fire: 14, bell: 30, wind: 12 }
/** 몸의 소리는 바로, 자리의 소리는 천천히 바뀐다 */
const FADE = { body: 0.15, near: 0.3, place: 2.4 }
/** 이만큼 모이면 나방 떼의 소리가 다 찬다 */
const FULL_SWARM = 24
/** 도편수와 싸우는 동안 자리의 소리는 음악에 자리를 내준다 */
const BOSS_FIGHT = 0.6
/** 큰풀무가 멎은 동안. 담글 때를 고요로도 알린다 */
const LULL = 0.25
/** 연습장은 대주조당의 안이다 */
const PRACTICE: RegionId = 'region.greatFoundry'

/**
 * 거리의 바탕 소리. 있는 파형 둘을 낮추어 겹친다. 낮춘 굴의 숨이 위를 덮은 쇳물의 무게이고,
 * 더 낮춘 대주조당의 웅웅거림이 멀리서 식는 쇠다. 싣는 파형은 둘뿐이라 소리 버퍼가 늘지 않는다
 */
const STREET_BED = [
  { place: 'pit', gain: 0.95, rate: 0.72 },
  { place: 'region.greatFoundry', gain: 0.5, rate: 0.6 },
] as const

/** 가까울수록 1, `reach`에서 0 */
const near = (far: number, reach: number) => Math.max(0, 1 - far / reach)

/** 프레임마다 한 번 부른다. 돌려준 배열은 다음 호출에 다시 쓴다 */
export function createSoundscape({ fires }: SoundPlaces = NO_PLACES) {
  const calls: LoopCall[] = []
  const bells = SIDE_BELLS.flatMap(({ poi }, bell) => {
    const at = VALLEY_LAYOUT.pois.find(({ id }) => id === poi)?.at
    return at ? [{ poi, bell, ...at }] : []
  })

  const add = (variant: CueVariant, gain: number, fade: number, { pan = 0, rate = 1 } = {}) => {
    if (gain > 0.01) calls.push({ variant, gain, rate, pan, fade })
  }

  const addMoths = ({ moths, player }: SimView) => {
    let [count, dx, dz] = [0, 0, 0]
    let closest: number = REACH.moths
    for (const moth of moths) {
      if (!moth.alive) continue
      const [x, z] = [moth.x - player.x, moth.z - player.z]
      const far = Math.hypot(x, z)
      if (far >= REACH.moths) continue
      closest = Math.min(closest, far)
      count += 1
      dx += x
      dz += z
    }
    if (count === 0) return
    const crowd = 0.45 + 0.55 * Math.min(1, count / FULL_SWARM)
    const pan = panOf(dx / count, dz / count)
    add({ cue: 'cue.mothWings' }, crowd * near(closest, REACH.moths) ** 0.7, FADE.near, { pan })
  }

  const addFires = ({ fields, player }: SimView) => {
    const best = { coal: { gain: 0, pan: 0 }, oil: { gain: 0, pan: 0 } }
    const hear = (fuel: keyof typeof best, { x, z }: Readonly<Vec2>, size: number) => {
      const [dx, dz] = [x - player.x, z - player.z]
      const gain = size * near(Math.hypot(dx, dz), REACH.fire) ** 1.3
      if (gain > best[fuel].gain) best[fuel] = { gain, pan: panOf(dx, dz) }
    }
    for (const fire of fires) hear('coal', fire, 0.8)
    for (const field of fields) {
      if (!field.alive) continue
      if (field.kind === 'fireFurrow') hear('coal', field, 1)
      else if (field.kind === 'firePool') hear('oil', field, 1.1)
    }
    for (const fuel of ['coal', 'oil'] as const) {
      add({ cue: 'cue.fireBurn', fuel }, best[fuel].gain, FADE.near, best[fuel])
    }
  }

  const addBellHum = ({ run, player }: SimView) => {
    if (!run) return
    for (const { poi, bell, x, z } of bells) {
      const [dx, dz] = [x - player.x, z - player.z]
      const far = Math.hypot(dx, dz)
      if (far >= REACH.bell || run.bells.includes(poi)) continue
      const pan = panOf(dx, dz)
      add({ cue: 'cue.sideBellHum', bell }, near(far, REACH.bell) ** 0.8, FADE.near, { pan })
    }
  }

  const addAmbience = (view: SimView) => {
    const { player, world, boss } = view
    const place = placeOf(view)
    const fight = boss ? BOSS_FIGHT : 1
    const calm = boss?.bellows?.stage === 'still' ? LULL : 1
    // 그을음이 짙을수록 조금 낮고 두텁다
    const soot = { rate: 1 - 0.02 * world.sootStage }
    if (place === STREET) {
      for (const { place: borrowed, gain, rate } of STREET_BED) {
        add({ cue: 'cue.ambience', place: borrowed }, gain * fight, FADE.place, { rate })
      }
    } else if (place) {
      const gain = (0.85 + 0.05 * world.sootStage) * fight * calm
      add({ cue: 'cue.ambience', place }, gain, calm < 1 ? 0.4 : FADE.place, soot)
    }
    let gap: number = REACH.wind
    for (const zone of world.windZones) gap = Math.min(gap, gapTo(player, zone))
    add({ cue: 'cue.ambience', place: 'windZone' }, near(gap, REACH.wind) * fight * calm, 0.8)
  }

  return {
    read(view: SimView): readonly LoopCall[] {
      calls.length = 0
      // 엔딩에서는 시간이 멈춰 자리의 소리가 모두 그친다
      if (view.ending?.step) return calls
      for (const cue of ['cue.boilTighten', 'cue.lowHealth'] as const) {
        const level = loopLevel(cue, view)
        if (level) add({ cue }, level.gain, FADE.body, level)
      }
      addMoths(view)
      addFires(view)
      addBellHum(view)
      addAmbience(view)
      return calls
    },
  }
}

/** 환경음, 울림, 음악이 함께 쓰는 선 자리. 비탈 너머면 null이다 */
export const placeOf = ({ run, player }: SimView): SoundPlace | null => {
  if (!run) return PRACTICE
  // 거리의 좌표는 골짜기와 겹친다. 자리보다 먼저 본다
  if (run.street) return STREET
  return isInPit(player) ? 'pit' : regionAt(player)
}

/** 굴 안에서는 바깥의 소리가 막힌다 */
const isInPit = ({ x, z }: Readonly<Vec2>): boolean =>
  Object.values(PITS).some(({ center }) => Math.hypot(center.x - x, center.z - z) <= PIT_RADIUS)

/** 원을 먼저 본다(02의 2.2절). 비탈 너머처럼 어느 지역도 아니면 null이다 */
export function regionAt(at: Readonly<Vec2>): RegionId | null {
  const { regions } = VALLEY_LAYOUT
  for (const { id, area } of regions) {
    if (!('circle' in area)) continue
    if (Math.hypot(at.x - area.circle.x, at.z - area.circle.z) <= area.radius) return id
  }
  for (const { id, area } of regions) {
    if ('polygon' in area && isInside(at, area.polygon)) return id
  }
  return null
}

type Points = readonly Readonly<Vec2>[]

function isInside({ x, z }: Readonly<Vec2>, polygon: Points): boolean {
  let inside = false
  for (const [i, b] of polygon.entries()) {
    const a = polygon.at(i - 1) ?? b
    if (a.z > z !== b.z > z && x < a.x + ((z - a.z) / (b.z - a.z)) * (b.x - a.x)) inside = !inside
  }
  return inside
}

/** 다각형까지의 거리. 안이면 0이다 */
function gapTo(at: Readonly<Vec2>, polygon: Points): number {
  if (isInside(at, polygon)) return 0
  let least = Number.POSITIVE_INFINITY
  for (const [i, b] of polygon.entries()) {
    const a = polygon.at(i - 1) ?? b
    const [dx, dz] = [b.x - a.x, b.z - a.z]
    const share = ((at.x - a.x) * dx + (at.z - a.z) * dz) / (dx * dx + dz * dz || 1)
    const t = Math.min(Math.max(share, 0), 1)
    least = Math.min(least, Math.hypot(a.x + dx * t - at.x, a.z + dz * t - at.z))
  }
  return least
}
