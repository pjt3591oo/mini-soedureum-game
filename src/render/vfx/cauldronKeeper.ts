// 솥지기에 딸린 것: 솥 안에서 끓는 기름의 겉, 쏟을 때 두 원으로 나는 기름 덩이, 솥 안의 점광(05의 10.1절).
// 뷰의 예고와 마지막으로 그린 솥의 자리만 읽는다. 빛은 0.3초보다 천천히 바뀐다.
import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  Mesh,
  type Scene,
  Uniform,
  Vector2,
  Vector3,
} from 'three'
import type { BossSpots } from '../actors/actors.ts'
import { OIL_RELEASE } from '../actors/rigs/cauldronKeeper.ts'
import { POT_LIP, POT_OIL } from '../build/cauldronKeeperMesh.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { EMISSIVE } from '../materials/palette.ts'
import { createShaderMaterial, joinChunks } from '../materials/shaderSource.ts'
import dropFragment from '../shaders/oilDrop.frag?raw'
import dropVertex from '../shaders/oilDrop.vert?raw'
import oilFragment from '../shaders/potOil.frag?raw'
import oilVertex from '../shaders/potOil.vert?raw'
import type { PointLightRequest, RenderView } from '../types.ts'

const DROP = {
  /** 한 원으로 나는 덩이의 수 */
  count: 24,
  /** 잇달아 떠나는 간격과 나는 시간(예고의 비율). 마지막 덩이가 판정 틱에 닿는다 */
  gap: 0.0075,
  flight: 1 - OIL_RELEASE - 23 * 0.0075,
  arc: 1.7,
  size: [0.07, 0.16],
  /** 닿은 뒤 튀는 방울의 수와 틱 */
  splash: 10,
  splashTicks: 20,
} as const
const ROOM = 96
/** 솥 안의 빛. 달아오른 정도에 곱한다 */
const GLOW = { intensity: 1, radius: 5, seconds: 0.35 }
/** 동작마다 솥이 달아오른 정도 0~1 */
const HOT = { calm: 0.5, rage: 0.85, pour: 1, groggy: 0.3 }

interface Pour {
  gen: number
  /** 솥의 입에서 떠난 자리 */
  from: Float32Array
  toX: number
  toZ: number
  released: boolean
  landedAt: number | null
  isOn: boolean
}

export interface CauldronKeeperFx {
  update(view: RenderView, alpha: number, spots: BossSpots): void
  lights(now: number, out: PointLightRequest[]): void
  dispose(): void
}

const clamp01 = (t: number) => Math.min(Math.max(t, 0), 1)
/** 덩이마다 정해진 어긋남 0~1 */
const spread = (k: number, salt: number) => {
  const v = Math.sin(k * 12.9898 + salt * 78.233) * 43758.5453
  return v - Math.floor(v)
}

export function createCauldronKeeperFx(
  scene: Scene,
  shared: SharedUniforms,
  heightAt: (x: number, z: number) => number,
): CauldronKeeperFx {
  const crack = new Uniform(new Vector3(...EMISSIVE.red))
  // ── 솥 안의 기름 ──
  const [rings, sides] = [3, 20]
  const corners: number[] = []
  const at = (ring: number, side: number) => {
    const angle = (side / sides) * 2 * Math.PI
    const r = (ring / rings) * POT_OIL.radius
    return [r * Math.cos(angle), 0, r * Math.sin(angle)]
  }
  for (let ring = 0; ring < rings; ring++) {
    for (let side = 0; side < sides; side++) {
      const [a, b, c, d] = [
        at(ring, side),
        at(ring, side + 1),
        at(ring + 1, side + 1),
        at(ring + 1, side),
      ]
      corners.push(...a, ...c, ...d)
      if (ring > 0) corners.push(...a, ...b, ...c)
    }
  }
  const oilGeometry = new BufferGeometry()
  oilGeometry.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3))
  const pot = new Matrix4()
  const hot = new Uniform(0)
  const oilMesh = new Mesh(
    oilGeometry,
    createShaderMaterial(
      shared,
      {
        uCrack: crack,
        uPot: new Uniform(pot),
        uLevel: new Uniform(new Vector2(POT_OIL.y, POT_LIP.y - 0.04)),
        uHot: hot,
      },
      oilVertex,
      joinChunks(['common', 'lighting', 'fog'], oilFragment),
    ),
  )
  // ── 나는 기름 덩이 ──
  const dropGeometry = new InstancedBufferGeometry()
  const ball = new IcosahedronGeometry(1, 1)
  dropGeometry.setAttribute('position', ball.getAttribute('position'))
  const places = new InstancedBufferAttribute(new Float32Array(ROOM * 4), 4)
  const ways = new InstancedBufferAttribute(new Float32Array(ROOM * 4), 4)
  for (const each of [places, ways]) each.setUsage(DynamicDrawUsage)
  dropGeometry.setAttribute('iAt', places)
  dropGeometry.setAttribute('iWay', ways)
  dropGeometry.instanceCount = 0
  const dropMesh = new Mesh(
    dropGeometry,
    createShaderMaterial(
      shared,
      { uCrack: crack },
      dropVertex,
      joinChunks(['common', 'lighting', 'fog'], dropFragment),
    ),
  )
  oilMesh.renderOrder = 8.05
  dropMesh.renderOrder = 8.3
  for (const mesh of [oilMesh, dropMesh]) {
    mesh.frustumCulled = false
    mesh.visible = false
    scene.add(mesh)
  }

  const pours: (Pour | undefined)[] = []
  let count = 0
  const put = (
    x: number,
    y: number,
    z: number,
    size: number,
    wx: number,
    wy: number,
    wz: number,
    glow: number,
  ) => {
    if (count === ROOM) return
    places.setXYZW(count, x, y, z, size)
    ways.setXYZW(count, wx, wy, wz, glow)
    count += 1
  }

  const lip = new Float32Array(3)
  /** 솥의 테에서 가장 낮은 자리. 곧게 서 있으면 앞이다 */
  const findLip = (core: Float32Array, facing: number) => {
    // 솥의 축이 기운 쪽이 낮다
    const lean = Math.hypot(core[4], core[6])
    const [nx, nz] =
      lean > 0.1 ? [core[4] / lean, core[6] / lean] : [Math.cos(facing), Math.sin(facing)]
    const px = nx * core[0] + nz * core[2]
    const pz = nx * core[8] + nz * core[10]
    const long = Math.hypot(px, pz) || 1
    const [x, z] = [(px / long) * POT_LIP.radius, (pz / long) * POT_LIP.radius]
    for (let k = 0; k < 3; k++) {
      lip[k] = core[12 + k] + core[k] * x + core[4 + k] * POT_LIP.y + core[8 + k] * z
    }
  }

  let glow = 0
  /** 마지막으로 본 도편수가 솥지기다 */
  let isMine = false
  let lastNow: number | null = null
  const light: PointLightRequest = {
    id: 1,
    source: 'boss',
    x: 0,
    y: 0,
    z: 0,
    color: 'red',
    radius: GLOW.radius,
    intensity: 0,
  }

  return {
    update(view, alpha, spots) {
      const { time, hazards, enemies } = view
      const t = (time.worldTickAge + alpha) / time.worldTickSpan
      const now = time.tick - time.worldTickAge + t
      const seconds = lastNow === null ? 0 : Math.max(now - lastNow, 0) / 60
      lastNow = now
      const boss = enemies.find(({ alive, id }) => alive && id === 'boss.cauldronKeeper')
      const goal = !boss
        ? 0
        : boss.motion === 'groggy'
          ? HOT.groggy
          : boss.motion.startsWith('attack.oilPour')
            ? HOT.pour
            : boss.health01 <= 0.5
              ? HOT.rage
              : HOT.calm
      glow += (goal - glow) * (1 - Math.exp(-seconds / GLOW.seconds))

      // ── 솥 안. 쓰러지는 동안에도 솥을 따라간다 ──
      // `spots.core`는 다른 도편수의 몸도 적는다. 그 몸에 솥의 기름을 그리지 않는다
      if (boss) isMine = true
      else if (enemies.some(({ alive, id }) => alive && id.startsWith('boss.'))) isMine = false
      const isShown = isMine && Math.abs(now - spots.coreAt) < 1.5
      oilMesh.visible = isShown
      if (isShown) {
        pot.fromArray(spots.core)
        findLip(spots.core, spots.facing)
        hot.value = glow
        const high = POT_LIP.y + 0.25
        light.x = spots.core[12] + spots.core[4] * high
        light.y = spots.core[13] + spots.core[5] * high
        light.z = spots.core[14] + spots.core[6] * high
      }
      light.intensity = isShown ? GLOW.intensity * glow : 0

      // ── 쏟기 ──
      count = 0
      for (let i = 0; i < hazards.length; i++) {
        const hazard = hazards[i]
        let pour = pours[i]
        if (hazard.alive && hazard.attack === 'attack.oilPour') {
          if (!pour || pour.gen !== hazard.gen) {
            pour = {
              ...{ gen: hazard.gen, from: lip.slice(), toX: hazard.x, toZ: hazard.z },
              ...{ released: false, landedAt: null, isOn: true },
            }
            pours[i] = pour
          }
          const done = clamp01((hazard.elapsed + t) / hazard.total)
          if (done < OIL_RELEASE) continue
          // 솥이 다 기울 때까지는 떠나는 자리가 입을 따라간다
          if (!pour.released) pour.from.set(lip)
          pour.released = done > OIL_RELEASE + 0.06
          const ground = heightAt(pour.toX, pour.toZ)
          const total = hazard.total * DROP.flight
          for (let k = 0; k < DROP.count; k++) {
            const u = (done - OIL_RELEASE - k * DROP.gap) / DROP.flight
            if (u <= 0 || u >= 1) continue
            // 입에서는 한 줄기로 이어지고, 떨어질수록 원 안에 흩어진다
            const angle = 2.4 * k + i
            const away = 1.7 * Math.sqrt(k / DROP.count) * u * u
            const [fx, fy, fz] = pour.from
            const dx = pour.toX + away * Math.cos(angle) - fx
            const dz = pour.toZ + away * Math.sin(angle) - fz
            const dy = ground - fy
            const side = (spread(k, 1) - 0.5) * 0.3 * (1 - u)
            const size = DROP.size[0] + (DROP.size[1] - DROP.size[0]) * spread(k, 2)
            put(
              fx + dx * u - side * Math.sin(spots.facing),
              fy + dy * u + 4 * DROP.arc * u * (1 - u),
              fz + dz * u + side * Math.cos(spots.facing),
              size * Math.min(6 * u + 0.4, 1),
              dx / total,
              (dy + 4 * DROP.arc * (1 - 2 * u)) / total,
              dz / total,
              0.75 * (1 - 0.5 * u),
            )
          }
          continue
        }
        if (!pour?.isOn) continue
        // 쏟기 전에 끊기면 아무것도 튀지 않는다
        if (!pour.released) {
          pour.isOn = false
          continue
        }
        pour.landedAt ??= now
        const u = (now - pour.landedAt) / DROP.splashTicks
        if (u >= 1) {
          pour.isOn = false
          continue
        }
        const ground = heightAt(pour.toX, pour.toZ)
        for (let k = 0; k < DROP.splash; k++) {
          const angle = (2 * Math.PI * (k + 0.6 * spread(k, 3))) / DROP.splash
          const away = 0.4 + 0.5 * spread(k, 6) + (0.8 + 1.1 * spread(k, 4)) * u
          const high = (0.7 + 0.5 * spread(k, 5)) * 4 * u * (1 - u)
          put(
            pour.toX + away * Math.cos(angle),
            ground + 0.04 + high,
            pour.toZ + away * Math.sin(angle),
            (0.07 + 0.07 * spread(k, 7)) * (1 - 0.7 * u),
            0.06 * Math.cos(angle),
            0.12 * (1 - 2 * u),
            0.06 * Math.sin(angle),
            0.5 * (1 - u),
          )
        }
      }
      dropGeometry.instanceCount = count
      dropMesh.visible = count > 0
      if (count > 0) {
        places.needsUpdate = true
        ways.needsUpdate = true
      }
    },
    lights(_now, out) {
      if (light.intensity > 0.01) out.push(light)
    },
    dispose() {
      for (const mesh of [oilMesh, dropMesh]) {
        mesh.geometry.dispose()
        mesh.material.dispose()
        scene.remove(mesh)
      }
      ball.dispose()
    },
  }
}
