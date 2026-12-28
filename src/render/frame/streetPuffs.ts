// 가라앉은 거리의 적과 옛 종지기의 효과(02의 9.9·10.8절). 등불과 불은 붉은 주황, 벽과 종은 돌먼지와 녹슨 쇳조각이다.
import { LAMP } from '../../data/streetFoes.ts'
import type { SimEvent } from '../../shared/types.ts'
import type { PointLightRequest, RenderView } from '../types.ts'
import type { SkillMarks } from '../vfx/skillMarks.ts'
import { riseNative } from './nativePuffs.ts'
import type { Burst } from './statusPuffs.ts'

export interface PuffTools {
  burst: Burst
  heightAt(x: number, z: number): number
  marks?: SkillMarks
  /** 화면을 민다. 세기는 강공격을 1로 본다 */
  push(dirX: number, dirZ: number, amount: number): void
  /** 땅의 결을 흔든다 */
  ripple(x: number, z: number): void
}
type Struck = Extract<SimEvent, { type: 'attackStruck' }>
type Point = Readonly<{ x: number; z: number }>

/** 멀리서 난 충격은 화면을 덜 민다(m) */
const FELT = 16
/** 던진 종이 땅에 닿는 거리(m) */
const CAST = 10
/** 들고 있는 등불의 자리. 몸 앞과 높이(m) */
export const LANTERN = { ahead: 1, up: 2 }

export const feltFrom = (player: Point, x: number, z: number) => {
  const gap = Math.hypot(x - player.x, z - player.z)
  return (amount: number) => amount * Math.max(1 - gap / FELT, 0)
}
/** 띠를 따라 고르게 놓는다 */
function along(
  { x, z, facing }: Point & { facing: number },
  long: number,
  gap: number,
  put: (x: number, z: number, i: number) => void,
) {
  const count = Math.max(Math.round(long / gap), 1)
  for (let i = 0; i < count; i++) {
    const far = ((i + 0.5) * long) / count
    put(x + far * Math.cos(facing), z + far * Math.sin(facing), i)
  }
}

/** 이 사건의 효과를 다 했으면 true다 */
export function playStreet(event: SimEvent, view: RenderView, tools: PuffTools): boolean {
  const { burst, heightAt, marks, push, ripple } = tools
  if (!('x' in event)) return false
  const { tick, x, z } = event
  const y = heightAt(x, z)
  const felt = feltFrom(view.player, x, z)
  switch (event.type) {
    case 'lampBroken':
      // 유리가 튀고 쏟아진 기름에 불이 붙는다. 불 자체는 장판이 그린다
      marks?.jobs.dent('splat', tick, x, z, 0.62 * event.radius, 0.25)
      burst('rustChip', tick, x, y + 0.7, z, 1.1, 10, 44, 1.2)
      burst('flame', tick, x, y + 0.35, z, 0.7 * event.radius, 18, 44, 2)
      burst('spark', tick, x, y + 0.5, z, 0.9 * event.radius, 18, 46, 1.4)
      burst('smoke', tick + 5, x, y + 0.7, z, 0.9, 5, 76, 1.4)
      push(0, 0.6, felt(0.2))
      return true
    case 'handRisen': {
      if (riseNative(event, tools)) return true
      // 돌바닥이 들리고 벽돌이 흩어진다
      marks?.jobs.dent('quake', tick, x, z, 1.9, 0)
      burst('dust', tick, x, y + 0.2, z, 1.3, 16, 58, 1.4)
      burst('rustChip', tick, x, y + 0.5, z, 1.1, 14, 46, 1.7)
      push(0, 0.8, felt(0.3))
      return true
    }
    case 'handSunk':
      burst('dust', tick, x, y + 0.15, z, 1.2, 12, 54, 1.3)
      return true
    case 'sweepLoosed':
      // 붙어 있던 천장에서 그을음이 먼저 떨어진다. 자리가 위에서부터 읽힌다
      burst('ash', tick, x, y + 5, z, 0.9, 16, 60, 2.6)
      burst('charBit', tick, x, y + 5, z, 0.8, 12, 58, 1.7)
      burst('dust', tick, x, y + 4.6, z, 0.7, 5, 50)
      return true
    case 'tollStarted':
      burst('dust', tick, x, y + 0.1, z, 1.8, 10, 50, 1.2)
      burst('rustChip', tick, x, y + 2.2, z, 0.9, 6, 44)
      return true
    case 'ringerBellStruck': {
      const [dirX, dirZ] = [Math.cos(event.facing), Math.sin(event.facing)]
      if (!event.rang) {
        burst('rustChip', tick, x, y + 1.6, z, 0.7, 6, 34, 1.2)
        burst('spark', tick, x, y + 1.6, z, 0.6, 5, 26)
        return true
      }
      // 종이 제대로 운다. 울림이 둘러 퍼지고, 되돌아가는 물마루는 vfx/ringerFx.ts가 잇는다
      marks?.ring('toll', tick, x, z, 4)
      burst('spark', tick, x, y + 1.7, z, 1.3, 22, 46, 1.5)
      burst('dust', tick, x, y + 0.1, z, 2, 14, 52, 1.2)
      ripple(x, z)
      push(dirX, dirZ, 0.8)
      return true
    }
    case 'ringerBellReady':
      burst('spark', tick, x, y + 1.6, z, 0.9, 8, 50, 1.2)
      return true
    case 'ringerBellFell':
      marks?.jobs.dent('quake', tick, x, z, 2.8, 0)
      marks?.ring('toll', tick, x, z, 5)
      burst('dust', tick, x, y + 0.15, z, 2.4, 28, 70, 1.6)
      burst('rustChip', tick, x, y + 0.8, z, 1.9, 20, 54, 1.7)
      ripple(x, z)
      push(0, 1, felt(1.2))
      return true
    case 'bossOpened':
      if (event.boss !== 'boss.oldRinger') return false
      // 되돌아온 울림이 등에 진 종들을 흔든다. 녹이 떨어지고 먼지가 털린다
      marks?.ring('toll', tick, x, z, 4.6)
      burst('rustChip', tick, x, y + 2.4, z, 1.7, 30, 62, 1.8)
      burst('dust', tick, x, y + 1.6, z, 1.6, 20, 60, 1.4)
      burst('spark', tick, x, y + 2, z, 1.5, 18, 44, 1.4)
      ripple(x, z)
      push(0, 1, felt(1.2))
      return true
    case 'bossShed':
      if (event.boss !== 'boss.oldRinger') return false
      burst('ash', tick, x, y + 0.3, z, 2, 18, 60, 1.3)
      burst('dust', tick, x, y + 0.1, z, 2.2, 14, 50, 1.2)
      return true
    case 'streetOpened':
      marks?.jobs.dent('quake', tick, x, z, 5, 0.5)
      marks?.ring('toll', tick, x, z, 7)
      burst('dust', tick, x, y + 0.15, z, 4, 40, 90, 1.7)
      burst('rustChip', tick + 4, x, y + 0.4, z, 3, 22, 60, 1.7)
      ripple(x, z)
      push(0, 1, felt(1.2))
      return true
    case 'streetEntered':
      // 머리 위에서 그을음이 내려앉는다
      burst('ash', tick, x, y + 3.6, z, 4.5, 46, 130, 2.4)
      burst('dust', tick, x, y + 0.12, z, 2.2, 14, 60, 1.2)
      return true
    case 'streetLeft':
      burst('ash', tick, x, y + 0.6, z, 1.8, 14, 70)
      return true
  }
  return false
}

/** 판정의 그림. 땅을 치지 않는 것도 온다. 여기의 것이면 true다 */
export function strikeStreet(event: Struck, tools: PuffTools, player: Point): boolean {
  const { burst, heightAt, marks, ripple, push } = tools
  const { tick, x, z, shape, facing, inner = 0, attack } = event
  const y = heightAt(x, z)
  const felt = feltFrom(player, x, z)
  const [c, s] = [Math.cos(facing), Math.sin(facing)]
  switch (attack) {
    case 'attack.ratNip':
      burst('spark', tick, x + 0.6 * c, y + 0.35, z + 0.6 * s, 0.25, 2, 20)
      return true
    case 'attack.sootBrush':
      marks?.jobs.dent('quake', tick, x + 1.1 * c, z + 1.1 * s, 1, 0)
      burst('charBit', tick, x + 1.1 * c, y + 0.8, z + 1.1 * s, 0.8, 9, 44, 1.6)
      burst('smoke', tick, x + 1.1 * c, y + 0.6, z + 1.1 * s, 0.5, 4, 50)
      return true
    case 'attack.lampSweep': {
      if (shape.kind !== 'sector') return false
      // 등불이 지나간 호를 따라 불티와 기름 불이 흩어진다
      const half = (shape.degrees * Math.PI) / 360
      for (let i = 0; i < 6; i++) {
        const turn = facing + half * ((2 * i + 1) / 6 - 1)
        const [px, pz] = [
          x + 0.8 * shape.radius * Math.cos(turn),
          z + 0.8 * shape.radius * Math.sin(turn),
        ]
        const py = heightAt(px, pz)
        burst('flame', tick + i, px, py + 0.5, pz, 0.35, 3, 28, 1.3)
        burst('spark', tick + i, px, py + 0.6, pz, 0.6, 4, 34, 1.2)
        burst('dust', tick + i, px, py + 0.1, pz, 0.6, 3, 34)
      }
      return true
    }
    case 'attack.handGrab':
      if (shape.kind !== 'lane') return false
      // 팔이 뻗어 나가며 바닥의 돌을 긁는다. 끝에서 움켜쥔다
      marks?.jobs.scar('shockLane', tick, {
        ...{ x, z, facing, long: shape.length, half: 0.5 * shape.width },
      })
      along(event, shape.length, 0.9, (px, pz, i) => {
        const py = heightAt(px, pz)
        burst('dust', tick + i, px, py + 0.1, pz, 0.5 * shape.width, 4, 42, 1.2)
        burst('rustChip', tick + i, px, py + 0.2, pz, 0.4 * shape.width, 4, 40, 1.8)
      })
      return true
    case 'attack.handSlam':
    case 'attack.sweepDrop':
    case 'attack.bellFall': {
      if (shape.kind !== 'circle') return false
      const { radius } = shape
      const isBell = attack === 'attack.bellFall'
      const isSweep = attack === 'attack.sweepDrop'
      marks?.jobs.dent('quake', tick, x, z, 1.05 * radius, 0)
      burst('dust', tick, x, y + 0.12, z, 0.95 * radius, 20, 52, 1.4)
      burst('rustChip', tick, x, y + 0.3, z, 0.7 * radius, isSweep ? 5 : 14, 44, 1.6)
      if (isSweep) burst('ash', tick, x, y + 0.5, z, 1.2 * radius, 22, 66, 2.6)
      if (isSweep) burst('smoke', tick, x, y + 0.4, z, 0.8 * radius, 7, 70, 1.3)
      if (isBell) {
        marks?.ring('toll', tick, x, z, 1.7 * radius)
        burst('spark', tick, x, y + 0.4, z, 0.8 * radius, 14, 36, 1.4)
      }
      push(0, 1, felt(isBell ? 0.6 : isSweep ? 0.2 : 0.45))
      return true
    }
    case 'attack.tollRing': {
      if (shape.kind !== 'circle') return false
      // 고리의 가운데 선을 따라 땅이 솟는다. 판정한 띠만 솟아 다음 고리와 섞이지 않는다
      const middle = (inner + shape.radius) / 2
      const wide = (shape.radius - inner) / 2
      const count = Math.round(1.5 * middle) + 4
      for (let i = 0; i < count; i++) {
        const turn = ((i + 0.5) * 2 * Math.PI) / count
        const [px, pz] = [x + middle * Math.cos(turn), z + middle * Math.sin(turn)]
        const py = heightAt(px, pz)
        burst('dust', tick, px, py + 0.12, pz, 0.8 * wide, 4, 46, 1.4)
        burst('rustChip', tick, px, py + 0.2, pz, 0.7 * wide, 3, 38, 1.4)
      }
      marks?.ring('toll', tick, x, z, shape.radius)
      ripple(x, z)
      push(0, 0.8, felt(0.5))
      return true
    }
    case 'attack.bellSwing': {
      if (shape.kind !== 'sector') return false
      const half = (shape.degrees * Math.PI) / 360
      marks?.jobs.scar('shock', tick, { x, z, facing, long: shape.radius, half })
      for (let i = 0; i < 9; i++) {
        const turn = facing + half * ((2 * i + 1) / 9 - 1)
        const far = 0.78 * shape.radius
        const [px, pz] = [x + far * Math.cos(turn), z + far * Math.sin(turn)]
        const py = heightAt(px, pz)
        const late = tick + Math.floor(i / 2)
        burst('dust', late, px, py + 0.15, pz, 0.9, 5, 46, 1.4)
        burst('rustChip', late, px, py + 0.4, pz, 0.8, 4, 38, 1.5)
        if (i % 2 === 0) burst('spark', late, px, py + 0.5, pz, 0.6, 5, 30, 1.3)
      }
      push(c, s, felt(0.7))
      return true
    }
    case 'attack.bellCast': {
      if (shape.kind !== 'lane') return false
      marks?.jobs.scar('shockLane', tick, {
        ...{ x, z, facing, long: shape.length, half: 0.5 * shape.width },
      })
      along(event, shape.length, 1.2, (px, pz, i) => {
        const py = heightAt(px, pz)
        burst('dust', tick + i, px, py + 0.12, pz, 0.45 * shape.width, 5, 48, 1.4)
        burst('spark', tick + i, px, py + 0.2, pz, 0.35 * shape.width, 3, 30, 1.3)
      })
      const [px, pz] = [x + CAST * c, z + CAST * s]
      const py = heightAt(px, pz)
      marks?.jobs.dent('quake', tick + 6, px, pz, 2.3, 0)
      marks?.ring('toll', tick + 6, px, pz, 3.4)
      burst('rustChip', tick + 6, px, py + 0.4, pz, 1.4, 16, 48, 1.7)
      ripple(x, z)
      push(c, s, felt(0.8))
      return true
    }
  }
  return false
}

const LEAK = { reach: 24, most: 8 }
const LAMP_LIGHT = { first: 910_200, radius: LAMP.radius, intensity: 0.85, most: 10 }

/** 사건 없이 이어지는 것과 등불의 빛. 빛은 받은 배열에 새로 채운다 */
export function leakStreet(
  { enemies, foeFields, player, boss }: RenderView,
  tick: number,
  heightAt: (x: number, z: number) => number,
  burst: Burst,
  lights: PointLightRequest[],
): void {
  lights.length = 0
  const isNear = (x: number, z: number) => Math.hypot(x - player.x, z - player.z) < LEAK.reach
  const flicker = (seed: number) =>
    0.93 + 0.05 * Math.sin(0.31 * tick + 2.1 * seed) + 0.03 * Math.sin(0.83 * tick + seed)
  const shine = (id: number, x: number, up: number, z: number, radius: number, power: number) => {
    if (lights.length >= LAMP_LIGHT.most) return
    lights.push({
      ...{ id: LAMP_LIGHT.first + id, source: 'ember', color: 'red' },
      ...{ x, y: heightAt(x, z) + up, z, radius, intensity: power * flicker(id) },
    })
  }
  let left = LEAK.most
  for (const [i, enemy] of enemies.entries()) {
    if (!enemy.alive || enemy.hidden) continue
    const { id, x, z, facing } = enemy
    if (id === 'enemy.lampBearer' && enemy.lamp === 'lit' && isNear(x, z)) {
      const [px, pz] = [x + LANTERN.ahead * Math.cos(facing), z + LANTERN.ahead * Math.sin(facing)]
      shine(i, px, LANTERN.up, pz, LAMP_LIGHT.radius, LAMP_LIGHT.intensity)
      if (left > 0 && (tick + 9 * i) % 19 === 0) {
        left -= 1
        burst('spark', tick, px, heightAt(px, pz) + LANTERN.up, pz, 0.2, 1, 40)
      }
    } else if (id === 'enemy.crucibleRat' && left > 0 && (tick + 11 * i) % 37 === 0) {
      if (!isNear(x, z)) continue
      left -= 1
      burst('spark', tick, x, heightAt(x, z) + 0.4, z, 0.2, 1, 30)
    } else if (id === 'enemy.sootSweep' && left > 0 && (tick + 13 * i) % 17 === 0) {
      if (!isNear(x, z)) continue
      left -= 1
      burst('ash', tick, x, heightAt(x, z) + 1 + 5.6 * (enemy.aloft01 ?? 0), z, 0.4, 1, 52)
    }
  }
  for (const [i, { alive, kind, x, z, radius, left: last }] of (foeFields ?? []).entries()) {
    if (!alive || kind !== 'lampFire' || !isNear(x, z)) continue
    shine(1000 + i, x, 0.7, z, 1.9 * radius, 0.75 * Math.min(last / 30, 1))
    if ((tick + 7 * i) % 16 === 0) burst('smoke', tick, x, heightAt(x, z) + 1, z, 0.6, 1, 70, 1.3)
  }
  // 드러난 동안 흔들리는 종에서 녹이 계속 떨어진다
  if (boss?.ringer && tick % 9 === 0) {
    const body = enemies.find(({ alive, id }) => alive && id === 'boss.oldRinger')
    if (body?.open) {
      burst('rustChip', tick, body.x, heightAt(body.x, body.z) + 2.4, body.z, 1.1, 2, 46, 1.2)
    }
  }
}
