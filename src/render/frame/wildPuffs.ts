// 지역마다 넷째로 사는 다섯 종과 그을음보의 효과(02의 9.8·9.9절, 04의 10.7·10.8절). 물과 진흙, 숯가지, 찌끼, 얼음, 쇳조각, 재로만
// 그린다. 있는 입자만 쓴다.
import type { SimEvent } from '../../shared/types.ts'
import type { EnemyView, SimView } from '../../sim/view.ts'
import type { PuffTools } from './streetPuffs.ts'

type Struck = Extract<SimEvent, { type: 'attackStruck' }>
type Point = Readonly<{ x: number; z: number }>

/** 멀리서 난 충격은 화면을 덜 민다(m) */
const FELT = 16
/** 한 틱에 새는 몸과 덩이의 수, 그리는 거리(m) */
const LEAK = { most: 6, reach: 24 }

/** 여섯 종의 판정이면 그리고 true다 */
export function strikeWild(event: Struck, tools: PuffTools, player: Point): boolean {
  const { burst, heightAt, marks, ripple, push } = tools
  const { tick, x, z, shape, facing, attack } = event
  const y = heightAt(x, z)
  const gap = Math.hypot(x - player.x, z - player.z)
  const felt = (amount: number) => amount * Math.max(1 - gap / FELT, 0)
  const [c, s] = [Math.cos(facing), Math.sin(facing)]
  switch (attack) {
    case 'attack.netThrow': {
      if (shape.kind !== 'circle') return false
      // 젖은 그물이 철썩 덮이고 둘레의 추가 땅을 친다
      const { radius } = shape
      marks?.jobs.dent('splat', tick, x, z, 0.95 * radius, 0)
      burst('mudClod', tick, x, y + 0.15, z, 0.8 * radius, 10, 36, 1)
      for (let i = 0; i < 6; i++) {
        const turn = (i / 6) * 2 * Math.PI
        const [px, pz] = [x + 0.95 * radius * Math.cos(turn), z + 0.95 * radius * Math.sin(turn)]
        burst('dust', tick, px, heightAt(px, pz) + 0.1, pz, 0.3, 2, 36)
      }
      push(0, 1, felt(0.2))
      return true
    }
    case 'attack.hornCharge': {
      if (shape.kind !== 'lane') return false
      // 달린 띠를 따라 흙이 차례로 튀고 뿔 끝의 불티가 흩어진다
      const steps = 6
      for (let i = 0; i < steps; i++) {
        const far = ((i + 0.5) / steps) * shape.length
        const [px, pz] = [x + far * c, z + far * s]
        const py = heightAt(px, pz)
        burst('dust', tick + 2 * i, px, py + 0.1, pz, 0.45 * shape.width, 4, 42, 1.3)
        burst('charBit', tick + 2 * i, px, py + 0.5, pz, 0.4 * shape.width, 2, 40, 1.1)
        if (i % 2 === 1) burst('spark', tick + 2 * i, px, py + 0.9, pz, 0.8, 2, 30)
      }
      push(c, s, felt(0.4))
      return true
    }
    case 'attack.stiltStab': {
      if (shape.kind !== 'lane') return false
      // 두 발끝이 박힌 자리에서 얼음이 튀고 찍힌 금이 남는다
      const [px, pz] = [x + 0.85 * shape.length * c, z + 0.85 * shape.length * s]
      const py = heightAt(px, pz)
      marks?.jobs.scar('shockLane', tick, {
        ...{ x: x + 0.5 * shape.length * c, z: z + 0.5 * shape.length * s, facing },
        ...{ long: 0.5 * shape.length, half: 0.4 * shape.width },
      })
      burst('iceShard', tick, px, py + 0.2, pz, 0.4, 9, 40, 1.2)
      burst('dust', tick, px, py + 0.1, pz, 0.5, 4, 36)
      burst('steam', tick, px, py + 0.2, pz, 0.5, 3, 46)
      push(c, s, felt(0.25))
      return true
    }
    case 'attack.moldSnap':
      if (shape.kind !== 'circle') return false
      // 두 쪽이 부딪쳐 이음매에서 쇳조각과 불똥이 튄다
      burst('spark', tick, x, y + 0.7, z, 0.5, 9, 28, 1.2)
      burst('rustChip', tick, x, y + 0.7, z, 0.6, 9, 40, 1.3)
      burst('dust', tick, x, y + 0.1, z, 0.7 * shape.radius, 7, 38, 1.2)
      ripple(x, z)
      push(c, s, felt(0.35))
      return true
    case 'attack.sheetWrap': {
      if (shape.kind !== 'circle') return false
      // 천이 내려앉은 둘레로 묵은 그을음이 밀려난다. 불똥은 없다
      const { radius } = shape
      for (let i = 0; i < 8; i++) {
        const turn = ((i + 0.5) / 8) * 2 * Math.PI
        const [px, pz] = [x + 0.8 * radius * Math.cos(turn), z + 0.8 * radius * Math.sin(turn)]
        const py = heightAt(px, pz)
        burst('ash', tick, px, py + 0.2, pz, 0.5, 3, 52, 1.3)
        if (i % 2 === 0) burst('smoke', tick, px, py + 0.15, pz, 0.4, 1, 54, 1.1)
      }
      burst('rag', tick, x, y + 0.8, z, 0.8, 2, 44)
      return true
    }
  }
  return false
}

/** 사건 없이 이어지는 것: 구르는 찌끼 공의 먼지, 땅을 긁는 앞발의 흙, 떠다니는 천의 그을음 */
export function leakWild(
  enemies: readonly EnemyView[],
  projectiles: SimView['projectiles'],
  player: Point,
  tick: number,
  { burst, heightAt }: Pick<PuffTools, 'burst' | 'heightAt'>,
): void {
  let left = LEAK.most
  const isNear = (x: number, z: number) => Math.hypot(x - player.x, z - player.z) < LEAK.reach
  for (let i = 0; i < projectiles.length && left > 0; i++) {
    const { alive, id, x, z } = projectiles[i]
    if (!alive || id !== 'attack.ballRoll' || (tick + i) % 3 !== 0 || !isNear(x, z)) continue
    left -= 1
    const y = heightAt(x, z)
    burst('dust', tick, x, y + 0.1, z, 0.5, 2, 38, 1.2)
    burst('rustChip', tick, x, y + 0.2, z, 0.5, 1, 32, 1)
  }
  for (let i = 0; i < enemies.length && left > 0; i++) {
    const { alive, frozen, id, motion, x, z, facing } = enemies[i]
    if (!alive || frozen || !isNear(x, z)) continue
    const beat = tick + 7 * i
    const paws = motion === 'attack.hornCharge.windup' && beat % 9 === 0
    const sheds = id === 'enemy.sootSheet' && beat % 19 === 0
    if (!paws && !sheds) continue
    left -= 1
    const y = heightAt(x, z)
    if (paws) {
      const [px, pz] = [x + 0.5 * Math.cos(facing), z + 0.5 * Math.sin(facing)]
      burst('dust', tick, px, y + 0.08, pz, 0.3, 2, 32)
      burst('mudClod', tick, px, y + 0.1, pz, 0.25, 1, 28, 0.8)
    } else burst('ash', tick, x, y + 0.7, z, 0.5, 1, 56, 1.1)
  }
}
