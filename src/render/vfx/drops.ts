// 떨어진 장비의 빛기둥(04의 8.5·13절). 안내의 표식이라 안개를 받지 않는다. 등급은 색과 허리의 고리 0~3개로 가르고,
// 황동부터 기둥이 높고 담금강과 이름쇠는 멀리서도 보인다. 이름쇠에는 마름모가 하나 더 있고, 두 가닥이 감아 오르며,
// 땅에 누운 후광과 점광이 하나씩 따른다. 떨어진 순간에는 기둥이 더 높이 솟았다가 내려앉는다.
// 쐐기를 든 동안에는 끼울 받침에도 하나 선다. 바닥의 구멍만으로는 어디에 쓰는지 읽히지 않는다.
import {
  AddEquation,
  BufferAttribute,
  CustomBlending,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  type Scene,
  Vector3,
} from 'three'
import { DROP } from '../../data/places.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { createShaderMaterial, joinChunks } from '../materials/shaderSource.ts'
import { SET_COLOR, TIER_COLORS } from '../materials/tierColors.ts'
import fragment from '../shaders/drop.frag?raw'
import vertex from '../shaders/drop.vert?raw'
import type { PointLightRequest, RenderView, RenderWorld } from '../types.ts'

/** 이름쇠의 후광. 셰이더가 고리의 수로 알아본다. 한꺼번에 이만큼만 눕는다 */
const HALO = { rings: 10, setRings: 11, radius: 1.9, most: 6 }
/** 떨어진 이름쇠와 벌의 기둥이 더 솟는 배율과 내려앉는 틱. 켜지는 데 30틱이 걸려 번쩍이지 않는다 */
const CROWN = { more: 0.55, ticks: 150 }
/** 벌. 고리 넷이 사슬처럼 꿰이고 후광도 네 토막이다. 이름쇠보다 조금 낮다 */
const SET = { rings: 5, tall: 3 }
const LAMP = { radius: 4.5, intensity: 0.6, up: 1.4, id: 910_200 }
/** 한 화면에 그리는 수. 바닥의 장비 모두와 받침의 기둥 하나, 이름쇠의 후광이다 */
const MAX_DROPS = DROP.pool + 1 + HALO.most
/** 번쩍이지 않게 천천히 켠다 */
const GROW_TICKS = 30
/** 달빛색 #8fa8d8의 장면 선형값에 밝기를 곱한다 */
const BRIGHT = 1.7
const COLOR = new Vector3(0.275, 0.392, 0.686).multiplyScalar(BRIGHT)
/** 가방이 가득 차 줍지 못하는 것은 어둡다 */
const FULL = 0.45
/** 4는 고리 셋과 마름모다 */
const RINGS = {
  blackIron: 0,
  redCopper: 1,
  brass: 2,
  silver: 2,
  quenchSteel: 3,
  named: 4,
} as const
/** 기둥의 높이 배율(2.2 m의 배수). 흔한 것은 낮아 바닥이 빛기둥으로 차지 않는다 */
const TALL: Readonly<Record<keyof typeof RINGS, number>> = {
  ...{ blackIron: 0.55, redCopper: 0.75, brass: 1.5, silver: 1.5, quenchSteel: 2.6, named: 3.4 },
}
/** 흔한 것은 빛도 여리다 */
const SHINE = { blackIron: 0.55, redCopper: 0.7 } as const
const shineOf = (tier: keyof typeof RINGS) =>
  tier === 'blackIron' || tier === 'redCopper' ? SHINE[tier] : 1

export interface Drops {
  update(view: RenderView, alpha: number): void
  /** 가장 가까운 이름쇠 하나가 둘레를 밝힌다 */
  lights(out: PointLightRequest[]): void
  dispose(): void
}

export function createDrops(
  scene: Scene,
  shared: SharedUniforms,
  heightAt: (x: number, z: number) => number,
  { structures }: Pick<RenderWorld, 'structures'>,
): Drops {
  const sockets = structures.filter(({ key }) => key?.startsWith('wedge:'))
  const geometry = new InstancedBufferGeometry()
  geometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3),
  )
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  const at = new InstancedBufferAttribute(new Float32Array(MAX_DROPS * 3), 3)
  const look = new InstancedBufferAttribute(new Float32Array(MAX_DROPS * 3), 3)
  /** 색과 높이의 배율 */
  const tint = new InstancedBufferAttribute(new Float32Array(MAX_DROPS * 4), 4)
  for (const each of [at, look, tint]) each.setUsage(DynamicDrawUsage)
  geometry.setAttribute('iAt', at)
  geometry.setAttribute('iLook', look)
  geometry.setAttribute('iTint', tint)
  geometry.instanceCount = 0
  const material = createShaderMaterial(shared, {}, joinChunks(['common'], vertex), fragment, {
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.renderOrder = 10
  mesh.userData.look = 'marker'
  scene.add(mesh)

  /** 칸마다 떨어진 때 */
  const born = new Map<number, { gen: number; tick: number }>()
  /** 받침의 기둥이 선 정도 0~1과 그 자리 */
  let raised = 0
  let socket: (typeof sockets)[number] | undefined
  let last = 0
  const lamp: PointLightRequest = {
    ...{ id: LAMP.id, source: 'ember', x: 0, y: 0, z: 0 },
    ...{ color: 'white', radius: LAMP.radius, intensity: 0 },
  }

  return {
    update({ drops, time, player, run }, alpha) {
      let count = 0
      const now = time.tick + alpha
      const step = Math.max(now - last, 0) / GROW_TICKS
      last = now
      const next = player.wedgeInHand ? sockets[run?.wedgesDriven ?? 0] : undefined
      if (next) socket = next
      raised = Math.min(Math.max(raised + (next ? step : -step), 0), 1)
      if (socket && raised > 0) {
        at.setXYZ(0, socket.x, heightAt(socket.x, socket.z), socket.z)
        look.setXYZ(0, raised, RINGS.redCopper, 1)
        tint.setXYZW(0, COLOR.x, COLOR.y, COLOR.z, 1)
        count = 1
      }
      let halos = 0
      let nearest = Number.POSITIVE_INFINITY
      lamp.intensity = 0
      drops.forEach((drop, index) => {
        // 걸러 보기에 걸린 것은 기둥이 없다
        if (!drop.alive || drop.hidden || count >= MAX_DROPS) return
        let since = born.get(index)
        if (since?.gen !== drop.gen) {
          since = { gen: drop.gen, tick: time.tick }
          born.set(index, since)
        }
        const age = time.tick + alpha - since.tick
        const grown = Math.min(age / GROW_TICKS, 1)
        const isSet = drop.item?.set !== undefined
        const isGrand = drop.tier === 'named' || isSet
        const calm = Math.min(age / CROWN.ticks, 1)
        const crown = isGrand ? 1 + CROWN.more * (1 - calm * calm * (3 - 2 * calm)) : 1
        at.setXYZ(count, drop.x, heightAt(drop.x, drop.z), drop.z)
        look.setXYZ(
          count,
          Math.max(grown, 0),
          isSet ? SET.rings : RINGS[drop.tier],
          (drop.full ? FULL : 1) * shineOf(drop.tier),
        )
        const [r, g, b] = isSet ? SET_COLOR : TIER_COLORS[drop.tier]
        const tall = (isSet ? SET.tall : TALL[drop.tier]) * crown
        tint.setXYZW(count, r * BRIGHT, g * BRIGHT, b * BRIGHT, tall)
        count += 1
        if (!isGrand) return
        const away = Math.hypot(drop.x - player.x, drop.z - player.z)
        if (away < nearest) {
          nearest = away
          lamp.x = drop.x
          lamp.y = heightAt(drop.x, drop.z) + LAMP.up
          lamp.z = drop.z
          lamp.intensity = LAMP.intensity * Math.max(grown, 0) * (drop.full ? FULL : 1)
        }
        if (halos >= HALO.most || count >= MAX_DROPS) return
        halos += 1
        at.setXYZ(count, drop.x, 0, drop.z)
        look.setXYZ(
          count,
          Math.max(grown, 0),
          isSet ? HALO.setRings : HALO.rings,
          drop.full ? FULL : 1,
        )
        tint.setXYZW(count, r * BRIGHT, g * BRIGHT, b * BRIGHT, HALO.radius)
        count += 1
      })
      geometry.instanceCount = count
      mesh.visible = count > 0
      if (count === 0) return
      at.needsUpdate = true
      look.needsUpdate = true
      tint.needsUpdate = true
    },
    lights(out) {
      if (lamp.intensity > 0) out.push(lamp)
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      scene.remove(mesh)
    },
  }
}
