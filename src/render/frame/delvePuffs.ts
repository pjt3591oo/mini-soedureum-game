// 굴과 들판의 새 것, 지역의 새 적이 내는 입자와 바닥의 고리(02의 9.7·10.5·10.6절, 04의 12.3절). 사건 하나를 효과로 옮긴다.
// 떼로 이어지는 터짐이 화면을 희게 채우지 않게, 밝은 핵은 켜지 않고 불꽃, 연기, 쇳조각으로만 읽힌다.
import type { SimEvent } from '../../shared/types.ts'
import type { EnemyView } from '../../sim/view.ts'
import type { RenderView } from '../types.ts'
import { strikeNative } from './nativePuffs.ts'
import type { Burst } from './statusPuffs.ts'
import { type PuffTools, playStreet, strikeStreet } from './streetPuffs.ts'
import { playTask } from './taskPuffs.ts'
import { strikeWild } from './wildPuffs.ts'

type Tools = PuffTools

/** 멀리서 난 충격은 화면을 덜 민다(m) */
const FELT = 16
/** 이어진 터짐이 커지는 끝. 그 뒤로는 같은 크기다 */
const CHAIN_MOST = 6
/** 무리가 솟는 들판의 갈라진 땅 */
const SURGE = 'event.surge'

/** 원둘레를 따라 고르게 놓는다 */
function around(count: number, radius: number, put: (dx: number, dz: number, i: number) => void) {
  for (let i = 0; i < count; i++) {
    const turn = ((i + 0.5) / count) * 2 * Math.PI
    put(radius * Math.cos(turn), radius * Math.sin(turn), i)
  }
}

/** 이 사건의 효과를 다 했으면 true다 */
export function playDelve(event: SimEvent, view: RenderView, tools: Tools): boolean {
  if (playStreet(event, view, tools) || playTask(event, view, tools)) return true
  const { burst, heightAt, marks, push, ripple } = tools
  if (!('x' in event)) return false
  const { tick, x, z } = event
  const y = heightAt(x, z)
  const gap = Math.hypot(x - view.player.x, z - view.player.z)
  const felt = (amount: number) => amount * Math.max(1 - gap / FELT, 0)
  switch (event.type) {
    case 'sparkPopped': {
      // 이어질수록 크게 터진다. 스무 마리가 잇달아 터져도 입자가 넘치지 않게 가운데는 덜 뿌린다
      const grown = Math.min(event.chain - 1, CHAIN_MOST) / CHAIN_MOST
      const { radius } = event
      marks?.jobs.dent('splat', tick, x, z, radius * (1 + 0.25 * grown), 0.4 + 0.6 * grown)
      burst('flame', tick, x, y + 0.45, z, 0.6 * radius, 16 + 8 * grown, 34, 2 + 0.9 * grown)
      burst('spark', tick, x, y + 0.6, z, 1.05 * radius, 16 + 10 * grown, 36, 1.7 + 0.6 * grown)
      burst('smoke', tick + 3, x, y + 0.6, z, 0.4 * radius, 5, 60, 1.2 + 0.4 * grown)
      burst('dust', tick, x, y + 0.1, z, 0.8 * radius, 8, 34)
      burst('rustChip', tick, x, y + 0.6, z, 0.7 * radius, 6, 40, 1.2)
      marks?.ring('counter', tick, x, z, radius)
      push(0, 0.6, felt(0.25 + 0.35 * grown))
      return true
    }
    case 'urnBroken': {
      // 항아리의 조각과 담겼던 재가 넘쳐 깔린다
      burst('rustChip', tick, x, y + 0.9, z, 1.9, 18, 56, 1.8)
      burst('ash', tick, x, y + 0.9, z, 2.2, 34, 84, 1.7)
      burst('dust', tick, x, y + 0.15, z, 2.2, 16, 60, 1.3)
      burst('smoke', tick + 4, x, y + 0.8, z, 1, 6, 74, 1.4)
      push(0, 0.6, felt(0.4))
      return true
    }
    case 'cartCrashed': {
      const [dirX, dirZ] = [Math.cos(event.facing), Math.sin(event.facing)]
      const [atX, atZ] = [x + 1.3 * dirX, z + 1.3 * dirZ]
      burst('dust', tick, atX, y + 0.4, atZ, 1.7, 20, 60, 1.4)
      burst('rustChip', tick, atX, y + 0.9, atZ, 1.6, 18, 48, 1.6)
      burst('spark', tick, atX, y + 0.7, atZ, 1.4, 16, 32, 1.3)
      marks?.jobs.dent('quake', tick, atX, atZ, 2.6, 0)
      ripple(x, z)
      push(dirX, dirZ, felt(1.1))
      return true
    }
    case 'cartRammed':
      burst('rustChip', tick, x, y + 0.7, z, 1, 7, 34, 1.3)
      burst('dust', tick, x, y + 0.2, z, 0.9, 6, 34)
      return true
    case 'bossOpened': {
      if (event.boss !== 'boss.anvilBack') {
        // 넘어진 바퀴의 테가 땅을 친다. 눕는 데 20틱이 든다
        burst('dust', tick + 14, x, y + 0.12, z, 2.6, 28, 66, 1.5)
        burst('rustChip', tick + 14, x, y + 0.5, z, 2.2, 18, 50, 1.6)
        marks?.ring('toll', tick + 14, x, z, 3.4)
        push(0, 0.6, felt(0.9))
        return true
      }
      // 모루가 박힌 자리에서 땅이 솟고 갈라진 등에서 김이 샌다
      burst('dust', tick, x, y + 0.12, z, 3.6, 34, 70, 1.6)
      burst('rustChip', tick, x, y + 0.4, z, 3, 26, 56, 1.8)
      burst('spark', tick, x, y + 0.6, z, 2.4, 20, 40, 1.4)
      burst('steam', tick + 16, x, y + 1.8, z, 0.9, 6, 70, 1.3)
      marks?.ring('toll', tick, x, z, 4)
      marks?.jobs.dent('quake', tick, x, z, 4.4, 1)
      ripple(x, z)
      push(0, 1, felt(1.5))
      return true
    }
    case 'wheelBounced': {
      if (event.left === 0) return true
      const [dirX, dirZ] = [Math.cos(event.facing), Math.sin(event.facing)]
      burst('dust', tick, x - 1.4 * dirX, y + 0.3, z - 1.4 * dirZ, 1.9, 20, 54, 1.5)
      burst('rustChip', tick, x - 1.4 * dirX, y + 1.4, z - 1.4 * dirZ, 1.6, 14, 44, 1.6)
      ripple(x, z)
      push(dirX, dirZ, felt(1))
      return true
    }
    case 'bossShed': {
      const isWheel = event.piece === 'enemy.wheelet'
      burst('rustChip', tick, x, y + 1.8, z, 2.2, isWheel ? 26 : 14, 54, 1.7)
      burst('spark', tick, x, y + 1.6, z, 2, isWheel ? 20 : 12, 40, 1.3)
      around(event.count, 2.4, (dx, dz) => {
        burst('dust', tick + 6, x + dx, y + 0.1, z + dz, 0.9, 6, 40)
      })
      return true
    }
    case 'telegraphStarted':
      if (event.attack !== 'foe.slagPuddle') return false
      spillSlag(event, tools)
      return true
    case 'logThrown':
      if (event.attack === 'attack.netThrow') {
        // 젖은 그물에서 물방울과 진흙이 흩어진다
        burst('mudClod', tick, x, y + 1.5, z, 0.6, 5, 30, 0.8)
        return true
      }
      burst('spark', tick, x, y + 1.6, z, 0.5, 7, 30, 1.2)
      burst('smoke', tick, x, y + 1.6, z, 0.3, 2, 50)
      return true
    // ── 들판의 사건 ──
    case 'fieldEventStarted': {
      if (event.event !== SURGE) {
        marks?.ring('gather', tick, x, z, 3)
        burst('dust', tick, x, y + 0.12, z, 2, 12, 50)
        return true
      }
      // 땅이 갈라진다. 틈에서 재와 불티가 솟고 둘레가 울린다
      burst('dust', tick, x, y + 0.12, z, 4.4, 40, 90, 1.7)
      burst('rustChip', tick + 4, x, y + 0.2, z, 3, 26, 60, 1.8)
      burst('smoke', tick + 8, x, y + 0.6, z, 2, 14, 100, 1.7)
      burst('spark', tick + 8, x, y + 0.3, z, 2.6, 26, 70, 1.4)
      marks?.ring('toll', tick, x, z, 7)
      marks?.jobs.dent('quake', tick, x, z, 6, 1)
      ripple(x, z)
      push(0, 1, felt(1.2))
      return true
    }
    case 'fieldEventWave':
      marks?.ring('toll', tick, x, z, 5)
      burst('dust', tick, x, y + 0.12, z, 3.4, 20, 56, 1.3)
      return true
    case 'fieldEventEnded': {
      if (event.outcome === 'left') return true
      if (event.outcome === 'lost') {
        burst('ash', tick, x, y + 0.8, z, 2, 24, 90, 1.5)
        burst('smoke', tick, x, y + 0.6, z, 1.2, 8, 90, 1.5)
        return true
      }
      marks?.ring('toll', tick, x, z, 4 + 1.5 * event.grade)
      burst('spark', tick, x, y + 0.6, z, 2, 18 + 8 * event.grade, 70, 1.4)
      burst('dust', tick, x, y + 0.1, z, 2.6, 16, 54)
      return true
    }
    case 'thiefSpilled':
      // 터진 자루에서 쇳조각이 쏟아진다
      burst('rustChip', tick, x, y + 1.1, z, 1.3, 12, 60, 1.7)
      burst('spark', tick, x, y + 1.1, z, 1, 9, 40, 1.4)
      burst('dust', tick, x, y + 0.1, z, 0.8, 4, 32)
      return true
    case 'cartStruck':
      burst('rustChip', tick, x, y + 0.9, z, 1.3, event.health01 < 0.35 ? 12 : 7, 40, 1.4)
      burst('dust', tick, x, y + 0.3, z, 1.3, 6, 36)
      if (event.health01 < 0.35) burst('smoke', tick, x, y + 1, z, 0.6, 3, 70, 1.3)
      return true
    // ── 굴 ──
    case 'delveOpened':
      burst('dust', tick, x, y + 0.2, z, 1.4, 10, 50)
      return true
    case 'delveEntered':
    case 'delveLeft':
      burst('ash', tick, x, y + 0.6, z, 1.8, 14, 70)
      return true
    case 'delveRoomStarted':
      if (event.last) {
        marks?.ring('toll', tick, x, z, 8)
        ripple(x, z)
        push(0, 0.6, 0.5)
      }
      return true
    case 'delveRoomCleared':
      marks?.ring('gather', tick, view.player.x, view.player.z, 2.6)
      return true
    case 'delveDoorOpened':
    case 'delveDoorShut': {
      const isShut = event.type === 'delveDoorShut'
      burst('dust', tick, x, y + 0.12, z, 2.2, isShut ? 24 : 16, 60, 1.4)
      burst('rustChip', tick, x, y + 2, z, 1.6, isShut ? 14 : 8, 50, 1.4)
      if (isShut) push(0, 1, felt(0.9))
      return true
    }
    case 'delveWon':
      marks?.ring('toll', tick, x, z, 6)
      marks?.ring('toll', tick + 18, x, z, 10)
      burst('spark', tick, x, y + 0.4, z, 3, 34, 90, 1.5)
      burst('dust', tick, x, y + 0.12, z, 3.4, 24, 66, 1.3)
      ripple(x, z)
      return true
    case 'delveChestOpened':
      burst('spark', tick, x, y + 0.7, z, 1.3, 20, 60, 1.4)
      burst('dust', tick, x, y + 0.5, z, 1.1, 9, 48)
      marks?.ring('toll', tick, x, z, event.extra ? 3.4 : 2.6)
      return true
  }
  return false
}

/** 땅을 쿵 치는 공격과 화면을 미는 세기 */
const POUNDS: ReadonlyMap<string, number> = new Map([
  ['attack.urnSlam', 0.3],
  ['attack.anvilStomp', 0.8],
  ['attack.sledgeFirst', 0.4],
  ['attack.sledgeSecond', 0.75],
])
/** 쓰러진 찌끼게가 남긴 웅덩이가 번진다. 끓어오를 때까지 거품이 인다 */
function spillSlag(
  { tick, x, z, shape, ticks }: Extract<SimEvent, { type: 'telegraphStarted' }>,
  { burst, heightAt, marks }: Tools,
): void {
  if (shape.kind !== 'circle') return
  const y = heightAt(x, z)
  marks?.jobs.dent('splat', tick, x, z, 0.9 * shape.radius, 1)
  burst('smoke', tick, x, y + 0.3, z, 0.5, 3, 60, 1.2)
  for (let at = 6; at < ticks; at += 9) {
    burst('flame', tick + at, x, y + 0.1, z, 0.7 * shape.radius, 4, 30, 1.6)
    burst('spark', tick + at, x, y + 0.12, z, 0.6 * shape.radius, 2, 26)
  }
}

/** 판정한 도형이 따로 그리는 것이면 true다. 나머지는 부르는 쪽이 먼지로 그린다 */
export function strikeDelve(
  event: Extract<SimEvent, { type: 'attackStruck' }>,
  tools: Tools,
  player: Readonly<{ x: number; z: number }> = event,
): boolean {
  if (strikeStreet(event, tools, player) || strikeNative(event, tools, player)) return true
  if (strikeWild(event, tools, player)) return true
  // 땅을 치지 않는 것은 그릴 것이 없다
  if (!event.ground) return true
  const { burst, heightAt, marks, ripple, push } = tools
  const { tick, x, z, shape, facing, inner } = event
  const attack: string = event.attack
  const y = heightAt(x, z)
  if (attack === 'attack.frostRing' && shape.kind === 'circle') {
    // 서리가 고리를 따라 솟고 흰 김이 바닥에 깔린다. 불똥은 없다
    const middle = ((inner ?? 0) + shape.radius) / 2
    around(12, middle, (dx, dz) => {
      const [px, pz] = [x + dx, z + dz]
      const at = heightAt(px, pz)
      burst('steam', tick, px, at + 0.15, pz, 0.8, 2, 40, 1.1)
      burst('ash', tick, px, at + 0.3, pz, 0.7, 3, 44, 1.2)
    })
    marks?.ring('toll', tick, x, z, shape.radius)
    ripple(x, z)
    return true
  }
  if (shape.kind === 'circle' && inner) {
    // 고리의 가운데 선을 따라 불똥과 먼지가 함께 솟는다. 안쪽은 비어 있었다고 읽힌다
    const middle = (inner + shape.radius) / 2
    const count = Math.round(1.6 * middle)
    around(count, middle, (dx, dz, i) => {
      const [px, pz] = [x + dx, z + dz]
      const at = heightAt(px, pz)
      burst('dust', tick, px, at + 0.12, pz, 1.4, 4, 42, 1.4)
      burst(i % 2 === 0 ? 'spark' : 'rustChip', tick, px, at + 0.2, pz, 1.1, 5, 38, 1.4)
    })
    ripple(x, z)
    return true
  }
  if (shape.kind === 'lane' && attack === 'delve.meltLine') {
    // 쇳물이 띠를 따라 흐른다. 한쪽 끝에서 다른 끝으로 번진다
    const steps = Math.min(Math.max(Math.round(shape.length / 1.8), 2), 16)
    for (let i = 0; i < steps; i++) {
      const along = ((i + 0.5) / steps) * shape.length
      const [px, pz] = [x + along * Math.cos(facing), z + along * Math.sin(facing)]
      burst('flame', tick + i, px, y + 0.15, pz, 0.45 * shape.width, 4, 44, 1.6)
      burst('spark', tick + i, px, y + 0.2, pz, 0.5 * shape.width, 3, 34, 1.3)
      if (i % 3 === 0) burst('smoke', tick + i + 6, px, y + 0.5, pz, 0.5, 2, 70, 1.3)
    }
    return true
  }
  if (shape.kind === 'sector' && attack === 'attack.spewCone') {
    // 쇳물이 부채꼴에 튀어 눌어붙는다. 뿜는 줄기는 leakFoes가 잇는다
    for (const [away, turn] of [
      [0.42, 0],
      [0.8, -0.3],
      [0.78, 0.28],
    ]) {
      const [px, pz] = [
        x + away * shape.radius * Math.cos(facing + turn),
        z + away * shape.radius * Math.sin(facing + turn),
      ]
      marks?.jobs.dent('splat', tick + 10 * away, px, pz, 0.3 * shape.radius, 0.8)
    }
    return true
  }
  if (shape.kind === 'circle' && attack === 'attack.mudStomp') {
    // 진흙이 튄다. 불빛이 없다
    burst('mudClod', tick, x, y + 0.15, z, 0.9 * shape.radius, 16, 40, 1.2)
    burst('dust', tick, x, y + 0.1, z, 0.8 * shape.radius, 7, 36, 1.2)
    return true
  }
  if (shape.kind === 'lane' && (attack === 'attack.kiteSwoop' || attack === 'attack.houndBite')) {
    // 몸이 스친 띠를 따라 바람이나 불티가 갈라진다
    const isKite = attack === 'attack.kiteSwoop'
    const steps = Math.round(shape.length / 1.3)
    for (let i = 0; i < steps; i++) {
      const along = ((i + 0.5) / steps) * shape.length
      const [px, pz] = [x + along * Math.cos(facing), z + along * Math.sin(facing)]
      const at = tick + (isKite ? 2 : 1) * i
      burst('dust', at, px, heightAt(px, pz) + 0.1, pz, 0.5 * shape.width, isKite ? 5 : 3, 36, 1.2)
      if (!isKite) burst('spark', at, px, heightAt(px, pz) + 0.5, pz, 0.35, 3, 26)
    }
    return true
  }
  if (shape.kind === 'circle' && (attack === 'delve.ember' || attack === 'foe.slagPuddle')) {
    marks?.jobs.dent('splat', tick, x, z, shape.radius, 0.4)
    burst('flame', tick, x, y + 0.3, z, 0.6 * shape.radius, 9, 32, 1.6)
    burst('spark', tick, x, y + 0.3, z, 0.8 * shape.radius, 10, 32, 1.3)
    burst('dust', tick, x, y + 0.1, z, 0.8 * shape.radius, 6, 34)
    return true
  }
  if (shape.kind === 'circle' && attack === 'attack.logToss') {
    // 장작이 쪼개지며 불이 확 번진다
    marks?.jobs.dent('splat', tick, x, z, shape.radius, 0.7)
    burst('flame', tick, x, y + 0.3, z, 0.6 * shape.radius, 12, 38, 1.8)
    burst('spark', tick, x, y + 0.4, z, 0.9 * shape.radius, 14, 36, 1.4)
    burst('rustChip', tick, x, y + 0.3, z, 0.8 * shape.radius, 8, 40, 1.6)
    burst('smoke', tick + 4, x, y + 0.6, z, 0.4 * shape.radius, 4, 64, 1.3)
    return true
  }
  if (POUNDS.has(attack)) {
    if (shape.kind !== 'circle') return false
    const { radius } = shape
    marks?.jobs.dent('quake', tick, x, z, radius, 0)
    burst('dust', tick, x, y + 0.12, z, 0.95 * radius, Math.round(9 * radius), 48, 1.4)
    burst('rustChip', tick, x, y + 0.2, z, 0.7 * radius, Math.round(4 * radius), 42, 1.5)
    push(0, 1, POUNDS.get(attack) ?? 0)
    return true
  }
  // 터짐과 착지는 뒤이은 사건(sparkPopped, bossOpened)이 그린다
  return attack === 'attack.sparkerBurst' || attack === 'attack.anvilLeap'
}

/** 한 틱에 새는 몸의 수. 떼가 다 달궈져도 입자 풀을 넘기지 않는다 */
const LEAK = { most: 10, reach: 24 }

/** 사건 없이 이어지는 것: 구르는 바퀴의 불티, 뜬 모루등의 재, 돌진하는 수레의 먼지, 달궈진 몸의 불티 */
export function leakFoes(
  enemies: readonly EnemyView[],
  player: Readonly<{ x: number; z: number }>,
  tick: number,
  heightAt: (x: number, z: number) => number,
  burst: Burst,
): void {
  let left = LEAK.most
  for (let i = 0; i < enemies.length && left > 0; i++) {
    const enemy = enemies[i]
    if (!enemy.alive || enemy.frozen) continue
    const { id, motion, facing, x, z } = enemy
    const rolls = motion === 'attack.wheelRoll.strike'
    const spins = motion === 'attack.wheelRoll.windup' || motion === 'attack.wheelGrind.windup'
    const charges = motion === 'attack.cartCharge.strike' || motion === 'attack.wheeletDash.strike'
    const beat = tick + 7 * i
    const spews = motion === 'attack.spewCone.strike'
    const isDue =
      (spews && tick % 2 === 0) ||
      (id === 'enemy.charHound' && beat % 11 === 0) ||
      (id === 'enemy.spewer' && motion.endsWith('.windup') && beat % 6 === 0) ||
      (id === 'enemy.frostBell' && beat % 16 === 0) ||
      ((rolls || charges) && beat % 3 === 0) ||
      (spins && beat % 5 === 0) ||
      (enemy.aloft01 !== undefined &&
        id !== 'enemy.mudHopper' &&
        id !== 'enemy.craneHook' &&
        id !== 'enemy.moldMaw' &&
        beat % 4 === 0) ||
      (enemy.open !== undefined && beat % 14 === 0) ||
      (id === 'enemy.kindler' && beat % 9 === 0) ||
      (id === 'enemy.stumpling' && motion !== 'sunk' && beat % 23 === 0) ||
      (enemy.kindled === true && beat % 26 === 0)
    if (!isDue || Math.hypot(x - player.x, z - player.z) > LEAK.reach) continue
    left -= 1
    const y = heightAt(x, z)
    const [backX, backZ] = [-Math.cos(facing), -Math.sin(facing)]
    if (spews) {
      // 줄기가 부채꼴을 한쪽에서 다른 쪽으로 훑는다
      const share = Math.min(enemy.motionTick / Math.max(enemy.motionTicks, 1), 1)
      const turn = facing + (share - 0.5) * 0.9
      for (const away of [1.1, 1.9, 2.8, 3.6]) {
        const [px, pz] = [x + away * Math.cos(turn), z + away * Math.sin(turn)]
        const up = Math.max(1.35 - 0.36 * away, 0.12)
        burst('flame', tick, px, y + up, pz, 0.14 + 0.13 * away, 2, 22, 0.9 + 0.3 * away)
      }
      burst('spark', tick, x + 3 * Math.cos(turn), y + 0.3, z + 3 * Math.sin(turn), 0.9, 4, 28, 1.2)
    } else if (id === 'enemy.charHound') {
      burst('spark', tick, x + 0.3 * backX, y + 0.9, z + 0.3 * backZ, 0.3, 1, 32)
    } else if (id === 'enemy.spewer') {
      burst('smoke', tick, x - 0.6 * backX, y + 1.7, z - 0.6 * backZ, 0.2, 1, 46)
    } else if (id === 'enemy.frostBell') {
      burst('steam', tick, x, y + 0.6, z, 0.5, 1, 60, 1.1)
    } else if (rolls || charges || spins) {
      const size = id === 'boss.millWheel' ? 1.4 : 1
      const [px, pz] = [x + 0.5 * size * backX, z + 0.5 * size * backZ]
      burst('dust', tick, px, y + 0.12, pz, 0.8 * size, 3, 40, 1.2 * size)
      burst('spark', tick, px, y + 0.15, pz, 0.8 * size, 3, 26, 1.1 * size)
    } else if (enemy.aloft01 !== undefined) {
      burst('ash', tick, x, y + 0.4 + 4 * enemy.aloft01, z, 1.2, 4, 50, 1.4)
    } else if (enemy.open !== undefined) {
      burst('steam', tick, x, y + 1.3, z, 0.5, 1, 56, 1.1)
    } else if (id === 'enemy.kindler') {
      // 등의 굴뚝에서 연기와 불티가 오른다. 떼 속에서도 자리가 읽힌다
      burst('smoke', tick, x + 0.35 * backX, y + 2.2, z + 0.35 * backZ, 0.2, 1, 70, 1.2)
      burst('spark', tick, x + 0.35 * backX, y + 2.2, z + 0.35 * backZ, 0.35, 2, 40, 1.1)
    } else burst('spark', tick, x, y + 1.1, z, 0.5, 1, 40, 1.2)
  }
}
