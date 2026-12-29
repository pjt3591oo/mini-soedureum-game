// 손을 떠난 그물과 구르는 찌끼 공(02의 9.8절, 04의 10.7절). 몸의 파트를 그대로 써 손에 있던 것이 날아가 보인다.
// 그물은 오므린 채 떠나 날면서 펴지고, 덮인 뒤 잠깐 땅에 누웠다가 가라앉는다. 공은 나아간 만큼 구른다.
import { ATTACKS } from '../../data/enemies.ts'
import { NET_FLIGHT_TICKS } from '../../data/regionFoes.ts'
import type { SimView } from '../../sim/view.ts'
import { clamp01, POSE_AT, type Pose, smooth, TAU } from './motion.ts'
import { NET } from './rigs/netCaster.ts'
import { BALL } from './rigs/slagRoller.ts'
import { part, SWELL, type Visual } from './rigs/visual.ts'
import { createPose, createVisual } from './rigs.ts'

const CAST: Visual = {
  ...createVisual('enemy.netCaster'),
  parts: [part('netSpread', 'hips', 'none', true, { swells: true, stretch: NET.long })],
}
const ROLLED: Visual = {
  ...createVisual('enemy.slagRoller'),
  parts: [part('slagBall', 'hips', 'none', true)],
}
/** 손의 높이와 더 솟는 높이(m), 도는 바퀴, 떠날 때의 반경의 몫 */
const FLIGHT = { hand: 1.5, top: 2.2, spins: 1.1, shut: 0.2 }
/** 덮인 그물이 누워 있는 틱과 가라앉는 틱 */
const LAIN = { hold: 40, sink: 24 }
/** 누운 그물의 높이의 몫과, 그 둘레가 닿는 땅에서 뼈까지(m) */
const FLAT = { tall: 0.34, up: 0.2 }

type Origin = Readonly<{ gen: number; x: number; y: number; z: number }> | undefined
type Place = (
  visual: Visual,
  pose: Pose,
  x: number,
  y: number,
  z: number,
  facing: number,
  size: number,
) => void

export interface Thrown {
  /** `origins`는 예고의 칸마다 그것이 손을 떠난 자리다 */
  add(
    view: Pick<SimView, 'hazards' | 'projectiles' | 'time'>,
    t: number,
    origins: readonly Origin[],
    place: Place,
  ): void
}

/** 그물이 난 몫 0~1에서 펴진 정도. 떠나자마자 반쯤 펴지고 내려오며 다 펴진다 */
export const openOf = (share: number): number =>
  FLIGHT.shut + (1 - FLIGHT.shut) * smooth(clamp01(1.25 * share))

export function createThrown(heightAt: (x: number, z: number) => number): Thrown {
  const pose = createPose()
  /** 칸마다 마지막으로 본 그물이 다 떨어지는 때와 자리 */
  const nets: { gen: number; at: number; x: number; z: number; facing: number }[] = []
  const balls: { gen: number; x: number; z: number }[] = []
  const { radius } = ATTACKS['attack.netThrow'].shape

  return {
    add({ hazards, projectiles, time }, t, origins, place) {
      const now = time.tick - time.worldTickAge + t
      for (let i = 0; i < hazards.length; i++) {
        const hazard = hazards[i]
        if (!hazard.alive || hazard.attack !== 'attack.netThrow') continue
        const left = hazard.total - hazard.elapsed - t
        const share = clamp01(1 - left / NET_FLIGHT_TICKS)
        const from = origins[i]
        if (share <= 0 || from?.gen !== hazard.gen) continue
        const facing = Math.atan2(hazard.z - from.z, hazard.x - from.x)
        if (left <= 2) {
          nets[i] ??= { gen: -1, at: 0, x: 0, z: 0, facing: 0 }
          const net = nets[i]
          net.gen = hazard.gen
          net.at = now + left
          net.x = hazard.x
          net.z = hazard.z
          net.facing = facing
        }
        if (left <= 0) continue
        const open = openOf(share)
        pose.fill(0)
        pose[POSE_AT.hips + 1] =
          FLIGHT.hand * (1 - share) + 4 * FLIGHT.top * share * (1 - share) + FLAT.up * share
        pose[POSE_AT.hips + 3] = FLIGHT.spins * TAU * (share - 1)
        // 앞이 들린 채 날다가 수평으로 눕는다
        pose[POSE_AT.hips + 4] = -0.7 * Math.sin(Math.PI * share)
        pose[SWELL] = open - 1
        pose[NET.long] = 0.5 * (1 - open) + (FLAT.tall - 1) * share ** 3
        const y = from.y + (heightAt(hazard.x, hazard.z) - from.y) * share
        const x = from.x + (hazard.x - from.x) * share
        place(CAST, pose, x, y, from.z + (hazard.z - from.z) * share, facing, radius)
      }
      for (const net of nets) {
        if (!net || net.gen < 0) continue
        const since = now - net.at
        if (since < 0) continue
        if (since > LAIN.hold + LAIN.sink) {
          net.gen = -1
          continue
        }
        const sunk = clamp01((since - LAIN.hold) / LAIN.sink)
        pose.fill(0)
        // 덮이는 순간 한 번 들썩이고, 끝에는 땅으로 꺼진다
        const bounce = Math.exp(-since / 5) * Math.sin(0.5 * since)
        pose[POSE_AT.hips + 1] = FLAT.up + 0.12 * Math.abs(bounce) - 0.6 * sunk
        pose[NET.long] = FLAT.tall - 1 + 0.4 * bounce
        place(CAST, pose, net.x, heightAt(net.x, net.z), net.z, net.facing, radius)
      }
      for (let i = 0; i < projectiles.length; i++) {
        const { alive, gen, id, x, y, z, px, py, pz, facing } = projectiles[i]
        if (!alive || id !== 'attack.ballRoll') continue
        if (balls[i]?.gen !== gen) balls[i] = { gen, x: px, z: pz }
        const [atX, atZ] = [px + (x - px) * t, pz + (z - pz) * t]
        const rolled = Math.hypot(atX - balls[i].x, atZ - balls[i].z) / BALL.radius
        pose.fill(0)
        pose[POSE_AT.hips + 4] = rolled % TAU
        place(ROLLED, pose, atX, py + (y - py) * t, atZ, facing, 1)
      }
    },
  }
}
