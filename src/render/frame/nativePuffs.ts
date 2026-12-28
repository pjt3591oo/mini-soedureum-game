// 지역마다 하나씩 사는 다섯 종의 효과(02의 9.8절, 04의 10.7절). 진흙, 나무와 숯, 얼음, 쇳조각으로만 그린다. 있는 입자만 쓴다.
import type { SimEvent } from '../../shared/types.ts'
import type { PuffTools } from './streetPuffs.ts'

type Struck = Extract<SimEvent, { type: 'attackStruck' }>
type Risen = Extract<SimEvent, { type: 'handRisen' }>
type Point = Readonly<{ x: number; z: number }>

/** 멀리서 난 충격은 화면을 덜 민다(m) */
const FELT = 16

/** 물밑이가 솟고 그루터기가 깨어난다. 벽손이면 false다 */
export function riseNative(event: Risen, { burst, heightAt, marks }: PuffTools): boolean {
  const { tick, x, z, by, ticks } = event
  const y = heightAt(x, z)
  if (by === 'enemy.mireLurker') {
    // 물이 갈라지고 진흙이 흘러내린다
    marks?.jobs.dent('splat', tick, x, z, 1.5, 0)
    burst('mudClod', tick, x, y + 0.2, z, 1.4, 18, 48, 1.4)
    burst('steam', tick, x, y + 0.2, z, 1.2, 5, 50, 1.2)
    burst('mudClod', tick + 0.6 * ticks, x, y + 0.7, z, 1.2, 8, 44, 1.1)
    return true
  }
  if (by === 'enemy.stumpling') {
    // 뿌리가 뽑히며 흙과 껍질이 튀고, 갈라진 틈에서 불티가 샌다
    marks?.jobs.dent('quake', tick, x, z, 1.5, 0)
    burst('splinter', tick, x, y + 0.6, z, 1, 10, 50, 1.3)
    burst('charBit', tick, x, y + 0.7, z, 0.8, 12, 52, 1.3)
    burst('dust', tick, x, y + 0.1, z, 1.2, 9, 52, 1.2)
    burst('spark', tick + 0.5 * ticks, x, y + 0.8, z, 0.6, 9, 46, 1.2)
    return true
  }
  return false
}

/** 다섯 종의 판정이면 그리고 true다 */
export function strikeNative(event: Struck, tools: PuffTools, player: Point): boolean {
  const { burst, heightAt, marks, ripple, push } = tools
  const { tick, x, z, shape, facing, attack } = event
  const y = heightAt(x, z)
  const gap = Math.hypot(x - player.x, z - player.z)
  const felt = (amount: number) => amount * Math.max(1 - gap / FELT, 0)
  const [c, s] = [Math.cos(facing), Math.sin(facing)]
  switch (attack) {
    case 'attack.lurkSweep': {
      if (shape.kind !== 'sector') return false
      // 손이 지나간 호를 따라 진흙이 튄다. 오른쪽에서 왼쪽으로 번진다
      const half = (shape.degrees * Math.PI) / 360
      for (let i = 0; i < 7; i++) {
        const turn = facing + half * (1 - (2 * i + 1) / 7)
        const far = 0.76 * shape.radius
        const [px, pz] = [x + far * Math.cos(turn), z + far * Math.sin(turn)]
        const py = heightAt(px, pz)
        burst('mudClod', tick + i, px, py + 0.2, pz, 0.7, 4, 38, 1.2)
        burst('dust', tick + i, px, py + 0.1, pz, 0.6, 2, 34)
      }
      return true
    }
    case 'attack.rootSlam': {
      if (shape.kind !== 'lane') return false
      // 뿌리가 누운 띠를 따라 땅이 갈라진다
      marks?.jobs.scar('shockLane', tick, {
        ...{ x, z, facing, long: shape.length, half: 0.5 * shape.width },
      })
      const steps = Math.round(shape.length)
      for (let i = 0; i < steps; i++) {
        const far = ((i + 0.5) / steps) * shape.length
        const [px, pz] = [x + far * c, z + far * s]
        const py = heightAt(px, pz)
        burst('dust', tick, px, py + 0.1, pz, 0.5 * shape.width, 4, 44, 1.3)
        burst('splinter', tick, px, py + 0.2, pz, 0.5 * shape.width, 2, 40, 1.2)
        burst('charBit', tick, px, py + 0.2, pz, 0.4 * shape.width, 2, 40, 1.2)
      }
      push(c, s, felt(0.4))
      return true
    }
    case 'attack.leechBite':
      burst('mudClod', tick, x + 0.9 * c, y + 0.25, z + 0.9 * s, 0.35, 3, 28, 0.8)
      return true
    case 'attack.icicleFan':
      // 등의 고드름이 부서져 나간다. 줄기는 투사체가 그린다
      burst('iceShard', tick, x, y + 1.1, z, 0.7, 8, 36, 1)
      burst('steam', tick, x, y + 0.9, z, 0.6, 3, 44)
      return true
    case 'attack.hookDrop': {
      if (shape.kind !== 'circle') return false
      const { radius } = shape
      marks?.jobs.dent('quake', tick, x, z, 1.05 * radius, 0)
      burst('dust', tick, x, y + 0.12, z, 0.95 * radius, 16, 50, 1.4)
      burst('rustChip', tick, x, y + 0.3, z, 0.8 * radius, 10, 44, 1.6)
      burst('spark', tick, x, y + 0.2, z, 0.6 * radius, 6, 28, 1.1)
      ripple(x, z)
      push(0, 1, felt(0.45))
      return true
    }
  }
  return false
}
