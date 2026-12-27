// 동적 점광의 칸 배정(05의 10.1절). 칸 수는 셰이더 상수라 프리셋을 바꿀 때만 달라진다.
import type { DeepReadonly } from '../../shared/types.ts'
import { writeBellColor } from '../frame/smooth.ts'
import { POINT_LIGHT } from '../materials/palette.ts'
import { normalizeLuminance } from '../post/toneMap.ts'
import type { PointLightRequest, Quality } from '../types.ts'

export const MAX_POINTS = 12
export const POINT_COUNT: Record<Quality, number> = { low: 4, medium: 8, high: 12 }

type Source = PointLightRequest['source']
type Request = DeepReadonly<PointLightRequest>

/** 순위마다 미리 배정한 칸 */
const SHARES: Record<Quality, Record<Source, number>> = {
  low: { strike: 1, echoStake: 1, quench: 1, boss: 1, ember: 0 },
  medium: { strike: 1, echoStake: 1, quench: 1, boss: 2, ember: 3 },
  high: { strike: 1, echoStake: 1, quench: 1, boss: 2, ember: 7 },
}
const SOURCES: readonly Source[] = ['strike', 'echoStake', 'quench', 'boss', 'ember']
/** 칸을 두고 다투는 광원만 서서히 켜고 끈다. 나머지는 제 시계가 밝기를 정한다 */
const FADE_SECONDS = 0.1
/** 이미 켜진 광원은 이만큼 가깝다고 친다(m) */
const STAY = 1

const RED = normalizeLuminance(POINT_LIGHT.red)
const WHITE = normalizeLuminance(POINT_LIGHT.white)

type Light = Omit<PointLightRequest, 'id' | 'source'>

interface Slot {
  source: Source
  id: number | null
  level: number
  /** 꺼지는 동안에도 그릴 마지막 모습 */
  last: Light
}

export interface PointPool {
  /** 칸마다 (x, y, z, 반경)과 빛의 크기. 쓰지 않는 칸은 반경 1, 세기 0이다 */
  readonly pos: Float32Array<ArrayBuffer>
  readonly color: Float32Array<ArrayBuffer>
  /** `unit`은 1E0의 빛 크기, `bell`은 지금의 종메 빛(휘도가 `unit`) */
  update(
    requests: readonly Request[],
    x: number,
    z: number,
    bell: ArrayLike<number>,
    unit: number,
    seconds: number,
    snap: boolean,
  ): void
  setQuality(quality: Quality): void
}

export function createPointPool(
  pos: Float32Array<ArrayBuffer>,
  color: Float32Array<ArrayBuffer>,
  quality: Quality,
): PointPool {
  let slots: Slot[] = []
  /** 한 순위에서 고른 광원과 거리. 프레임마다 다시 쓴다 */
  const chosen: (Request | null)[] = Array.from({ length: MAX_POINTS }, () => null)
  const chosenAway = new Float64Array(MAX_POINTS)
  /** 열기를 따로 정한 광원의 색. 휘도는 1이다 */
  const own = new Float32Array(3)

  const slotOf = (from: number, to: number, id: number | null): number => {
    for (let i = from; i < to; i++) if (slots[i].id === id) return i
    return -1
  }
  const wantedBy = (id: number | null, count: number): Request | null => {
    for (let k = 0; k < count; k++) if (id !== null && chosen[k]?.id === id) return chosen[k]
    return null
  }

  const setQuality = (next: Quality) => {
    const free = SOURCES.flatMap((source) =>
      Array.from(
        { length: SHARES[next][source] },
        (): Slot => ({
          source,
          id: null,
          level: 0,
          last: { x: 0, y: 0, z: 0, color: 'red', radius: 1, intensity: 0 },
        }),
      ),
    )
    // 켜져 있던 것은 새 칸으로 옮긴다
    for (const old of slots) {
      const to = free.find((each) => each.source === old.source && each.id === null)
      if (to && old.id !== null) Object.assign(to, old)
    }
    slots = free
    pos.fill(0)
    color.fill(0)
    for (let i = 0; i < MAX_POINTS; i++) pos[i * 4 + 3] = 1
  }
  setQuality(quality)

  return {
    pos,
    color,
    setQuality,
    update(requests, x, z, bell, unit, seconds, snap) {
      let from = 0
      for (const source of SOURCES) {
        let to = from
        while (to < slots.length && slots[to].source === source) to += 1
        const room = to - from
        // 가까운 순으로 칸 수만큼만 고른다. 이미 켜진 것은 조금 더 가깝다고 친다
        let count = 0
        for (const each of requests) {
          if (each.source !== source || room === 0) continue
          const away =
            Math.hypot(each.x - x, each.z - z) - (slotOf(from, to, each.id) < 0 ? 0 : STAY)
          let at = count
          while (at > 0 && chosenAway[at - 1] > away) at -= 1
          if (at >= room) continue
          count = Math.min(count + 1, room)
          for (let k = count - 1; k > at; k--) {
            chosen[k] = chosen[k - 1]
            chosenAway[k] = chosenAway[k - 1]
          }
          chosen[at] = each
          chosenAway[at] = away
        }

        const step = source === 'ember' && !snap ? seconds / FADE_SECONDS : 1
        for (let i = from; i < to; i++) {
          const slot = slots[i]
          const wanted = wantedBy(slot.id, count)
          if (wanted) copyLight(wanted, slot.last)
          else slot.level = Math.max(slot.level - step, 0)
          if (!wanted && slot.level === 0) slot.id = null
        }
        // 다 꺼진 칸부터 새 광원에 준다. 빈 칸이 없으면 다음 프레임을 기다린다
        for (let k = 0; k < count; k++) {
          const each = chosen[k]
          if (!each || slotOf(from, to, each.id) >= 0) continue
          const free = slotOf(from, to, null)
          if (free < 0) break
          slots[free].id = each.id
          slots[free].level = 0
          copyLight(each, slots[free].last)
        }
        for (let i = from; i < to; i++) {
          if (wantedBy(slots[i].id, count)) slots[i].level = Math.min(slots[i].level + step, 1)
        }
        from = to
      }
      chosen.fill(null)
      for (let i = 0; i < slots.length; i++) {
        const { last, level, id } = slots[i]
        const isOn = id !== null
        pos[i * 4 + 3] = isOn ? last.radius : 1
        if (isOn) {
          pos[i * 4] = last.x
          pos[i * 4 + 1] = last.y
          pos[i * 4 + 2] = last.z
        }
        const strength = isOn ? last.intensity * level : 0
        if (last.heat !== undefined) writeBellColor(last.heat, own)
        for (let c = 0; c < 3; c++) {
          color[i * 3 + c] =
            last.color === 'bell'
              ? (last.heat === undefined ? bell[c] : own[c] * unit) * strength
              : (last.color === 'red' ? RED : WHITE)[c] * unit * strength
        }
      }
    },
  }
}

/** 부른 쪽이 고쳐 쓰는 객체일 수 있어 값을 옮겨 적는다 */
function copyLight(from: Request, to: Light): void {
  to.x = from.x
  to.y = from.y
  to.z = from.z
  to.color = from.color
  to.radius = from.radius
  to.intensity = from.intensity
  to.heat = from.heat
}
