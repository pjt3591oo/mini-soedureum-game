// 숯어미에 딸린 것: 던지는 숯덩이, 재바람 앞뒤로 드나드는 재, 가슴 숯불과 떨어진 숯의 점광(05의 10.1절).
// 뷰의 예고와 동작만 읽는다. 화면을 넓게 밝히는 것은 없고 빛은 모두 0.3초보다 천천히 바뀐다.
import {
  AddEquation,
  BufferAttribute,
  CustomBlending,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  type Scene,
  Uniform,
  Vector3,
  Vector4,
} from 'three'
import { createRng, nextFloat } from '../../shared/rng.ts'
import type { BossSpots } from '../actors/actors.ts'
import { COAL_RELEASE } from '../actors/rigs/charMother.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { EMISSIVE } from '../materials/palette.ts'
import { createShaderMaterial, joinChunks } from '../materials/shaderSource.ts'
import ashFragment from '../shaders/ashWind.frag?raw'
import ashVertex from '../shaders/ashWind.vert?raw'
import coalFragment from '../shaders/coal.frag?raw'
import coalVertex from '../shaders/coal.vert?raw'
import type { PointLightRequest, RenderView } from '../types.ts'

const COAL = {
  /** 숯어미의 예고는 한 번에 다섯이다. 앞에 떨어진 것이 식는 동안의 여유를 둔다 */
  room: 16,
  size: 0.3,
  /** 손에 쥐기 시작하는 때(예고의 비율) */
  held: 0.2,
  /** 던진 숯이 솟는 높이(m) */
  arc: 2.6,
  /** 떨어진 뒤 식어 사라지는 틱 */
  cool: 80,
}
const MOTES = 96
const BLOW_TICKS = 70
/** 05의 10.1절. 떨어진 자리의 빛은 0.15초에 켜져 0.5초 동안 있다가 0.5초에 걸쳐 꺼진다 */
const LANDED = { intensity: 1.4, rise: 18, stay: 12, fall: 30 }
const EMBER = { intensity: 1, radius: 5, seconds: 0.35 }

interface Coal {
  gen: number
  /** 손을 떠난 자리 */
  x: number
  y: number
  z: number
  toX: number
  toZ: number
  thrown: boolean
  /** 떨어진 틱. 아직이면 null */
  landedAt: number | null
  isOn: boolean
}

export interface CharMotherFx {
  update(view: RenderView, alpha: number, spots: BossSpots): void
  lights(now: number, out: PointLightRequest[]): void
  dispose(): void
}

/** 모서리가 깨진 이십면체 */
export function coalTriangles(): Float32Array {
  const rng = createRng(0x51c0a1)
  const g = (1 + Math.sqrt(5)) / 2
  const base = [
    ...[-1, 1].flatMap((a) => [-g, g].map((b) => [a, b, 0])),
    ...[-1, 1].flatMap((a) => [-g, g].map((b) => [0, a, b])),
    ...[-1, 1].flatMap((a) => [-g, g].map((b) => [b, 0, a])),
  ].map((point) => {
    const k = (0.78 + 0.34 * nextFloat(rng)) / Math.hypot(1, g)
    return point.map((c, axis) => c * k * [1.1, 0.82, 0.95][axis])
  })
  const flat = [
    ...[-1, 1].flatMap((a) => [-g, g].map((b) => [a, b, 0])),
    ...[-1, 1].flatMap((a) => [-g, g].map((b) => [0, a, b])),
    ...[-1, 1].flatMap((a) => [-g, g].map((b) => [b, 0, a])),
  ]
  const near = (i: number, j: number) =>
    Math.abs(Math.hypot(...flat[i].map((c, k) => c - flat[j][k])) - 2) < 0.01
  const out: number[] = []
  for (let a = 0; a < 12; a++) {
    for (let b = a + 1; b < 12; b++) {
      for (let c = b + 1; c < 12; c++) {
        if (!near(a, b) || !near(b, c) || !near(a, c)) continue
        const [p, q, r] = [base[a], base[b], base[c]]
        const u = q.map((value, k) => value - p[k])
        const v = r.map((value, k) => value - p[k])
        const outward =
          (u[1] * v[2] - u[2] * v[1]) * p[0] +
          (u[2] * v[0] - u[0] * v[2]) * p[1] +
          (u[0] * v[1] - u[1] * v[0]) * p[2]
        out.push(...p, ...(outward > 0 ? [...q, ...r] : [...r, ...q]))
      }
    }
  }
  return new Float32Array(out)
}

const smooth = (t: number) => t * t * (3 - 2 * t)
const clamp01 = (t: number) => Math.min(Math.max(t, 0), 1)

export function createCharMotherFx(
  scene: Scene,
  shared: SharedUniforms,
  heightAt: (x: number, z: number) => number,
): CharMotherFx {
  // ── 숯덩이 ──
  const coalGeometry = new InstancedBufferGeometry()
  coalGeometry.setAttribute('position', new BufferAttribute(coalTriangles(), 3))
  const at = new InstancedBufferAttribute(new Float32Array(COAL.room * 4), 4)
  const look = new InstancedBufferAttribute(new Float32Array(COAL.room * 3), 3)
  for (const each of [at, look]) each.setUsage(DynamicDrawUsage)
  coalGeometry.setAttribute('iAt', at)
  coalGeometry.setAttribute('iLook', look)
  coalGeometry.instanceCount = 0
  const coalMaterial = createShaderMaterial(
    shared,
    { uCrack: new Uniform(new Vector3(...EMISSIVE.red)) },
    coalVertex,
    joinChunks(['common', 'lighting', 'fog'], coalFragment),
  )
  const coalMesh = new Mesh(coalGeometry, coalMaterial)
  // ── 재 ──
  const ashGeometry = new InstancedBufferGeometry()
  ashGeometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3),
  )
  ashGeometry.setIndex([0, 1, 2, 0, 2, 3])
  const rng = createRng(0xa5b1)
  const seeds = Float32Array.from({ length: MOTES * 3 }, () => nextFloat(rng))
  ashGeometry.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 3))
  ashGeometry.instanceCount = 0
  const breath = new Vector4()
  const blow = new Uniform(-1)
  const ashMaterial = createShaderMaterial(
    shared,
    { uBreath: new Uniform(breath), uBlow: blow },
    ashVertex,
    joinChunks(['common', 'lighting', 'fog'], ashFragment),
    {
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    },
  )
  const ashMesh = new Mesh(ashGeometry, ashMaterial)
  coalMesh.renderOrder = 8.3
  ashMesh.renderOrder = 9.5
  for (const mesh of [coalMesh, ashMesh]) {
    mesh.frustumCulled = false
    mesh.visible = false
    scene.add(mesh)
  }

  /** 예고의 칸마다 숯 하나 */
  const coals: (Coal | undefined)[] = []
  let count = 0
  const writeCoal = (x: number, y: number, z: number, size: number, turn: number, hot: number) => {
    if (count === COAL.room) return
    at.setXYZW(count, x, y, z, size)
    look.setXYZ(count, turn, hot, (count * 0.37) % 1)
    count += 1
  }

  let blownAt = Number.NEGATIVE_INFINITY
  /** 들이쉰 정도. 예고가 없으면 0이다 */
  let drawn = 0
  let ember = 0
  let lastNow: number | null = null
  let near: Coal | null = null
  const chest: PointLightRequest = {
    id: 1,
    source: 'boss',
    x: 0,
    y: 0,
    z: 0,
    color: 'red',
    radius: EMBER.radius,
    intensity: 0,
  }
  const fallen: PointLightRequest = { ...chest, id: 2, radius: 3.2 }

  return {
    update(view, alpha, spots) {
      const { time, hazards, enemies, player } = view
      const t = (time.worldTickAge + alpha) / time.worldTickSpan
      const now = time.tick - time.worldTickAge + t
      const seconds = lastNow === null ? 0 : Math.max(now - lastNow, 0) / 60
      lastNow = now
      const boss = enemies.find(({ alive, id }) => alive && id === 'boss.charMother')

      // ── 숯덩이. 손에서 자라다 던져지고, 예고가 끝나는 틱에 원의 가운데에 닿는다 ──
      count = 0
      near = null
      let order = 0
      for (let i = 0; i < hazards.length; i++) {
        const hazard = hazards[i]
        let coal = coals[i]
        if (hazard.alive && hazard.attack === 'attack.coalToss') {
          if (!coal || coal.gen !== hazard.gen) {
            coal = {
              ...{ gen: hazard.gen, x: 0, y: 0, z: 0, toX: hazard.x, toZ: hazard.z },
              ...{ thrown: false, landedAt: null, isOn: true },
            }
            coals[i] = coal
          }
          const done = clamp01((hazard.elapsed + t) / hazard.total)
          const slot = order
          order += 1
          if (done < COAL.held) continue
          if (!coal.thrown) {
            // 두 손 사이에 쌓아 쥔다
            const side = ((slot % 3) - 1) * 0.24
            coal.x = spots.hands[0] - side * Math.sin(spots.facing)
            coal.y = spots.hands[1] + (slot > 2 ? 0.26 : 0)
            coal.z = spots.hands[2] + side * Math.cos(spots.facing)
            coal.thrown = done >= COAL_RELEASE
          }
          const grown = smooth(clamp01((done - COAL.held) / 0.16))
          const flown = clamp01((done - COAL_RELEASE) / (1 - COAL_RELEASE))
          const x = coal.x + (coal.toX - coal.x) * flown
          const z = coal.z + (coal.toZ - coal.z) * flown
          const ground = heightAt(coal.toX, coal.toZ) + 0.16
          const y =
            coal.y +
            (ground - coal.y) * flown +
            4 * COAL.arc * flown * (1 - flown) * (1 - 0.35 * flown)
          writeCoal(x, y, z, COAL.size * grown, flown * 9 + slot, 0.55 + 0.45 * grown)
          continue
        }
        if (!coal?.isOn) continue
        // 던지기 전에 끊긴 숯은 사라진다. 판정까지 간 것만 바닥에 남는다
        if (!coal.thrown) {
          coal.isOn = false
          continue
        }
        coal.landedAt ??= now
        const age = now - coal.landedAt
        if (age >= COAL.cool) {
          coal.isOn = false
          continue
        }
        const left = 1 - age / COAL.cool
        const sunk = 0.12 - 0.2 * (1 - left)
        const size = COAL.size * (0.72 + 0.28 * left)
        writeCoal(coal.toX, heightAt(coal.toX, coal.toZ) + sunk, coal.toZ, size, 9 + i, left * left)
        const away = (each: Coal) => Math.hypot(each.toX - player.x, each.toZ - player.z)
        if (!near || away(coal) < away(near)) near = coal
      }
      coalGeometry.instanceCount = count
      coalMesh.visible = count > 0
      if (count > 0) {
        at.needsUpdate = true
        look.needsUpdate = true
      }

      // ── 재바람 ──
      // 그로기로 몸이 주저앉아도 바람은 따로 분다. 그래서 몸짓이 아니라 예고를 본다
      const wind = hazards.find(({ alive, attack }) => alive && attack === 'attack.ashWind')
      if (!wind && drawn > 0.8 && boss) blownAt = now
      drawn = wind ? clamp01((wind.elapsed + t) / wind.total) : 0
      breath.set(spots.x, spots.y, spots.z, smooth(clamp01(drawn / 0.45)))
      const blown = (now - blownAt) / BLOW_TICKS
      blow.value = blown >= 0 && blown < 1 ? blown : -1
      const isBreathing = breath.w > 0 || blow.value >= 0
      ashGeometry.instanceCount = isBreathing ? MOTES : 0
      ashMesh.visible = isBreathing

      // ── 가슴의 숯불. 판이 덮은 동안에는 새어 나오는 빛뿐이다 ──
      const bare = boss?.plates === 0
      const goal = !boss ? 0 : bare ? 1 : boss.health01 <= 0.5 ? 0.75 : 0.4
      ember += (goal - ember) * (1 - Math.exp(-seconds / EMBER.seconds))
      if (boss) {
        chest.x = spots.chest[0]
        chest.y = spots.chest[1]
        chest.z = spots.chest[2]
      }
      chest.intensity = EMBER.intensity * ember
    },
    lights(now, out) {
      if (chest.intensity > 0.01) out.push(chest)
      if (!near || near.landedAt === null) return
      const age = now - near.landedAt
      const { intensity, rise, stay, fall } = LANDED
      const level = Math.min(age / rise, 1) * clamp01(1 - (age - rise - stay) / fall)
      if (level <= 0) return
      // 가장 가까운 숯이 바뀌면 자리도 바뀐다
      fallen.x = near.toX
      fallen.y = heightAt(near.toX, near.toZ) + 0.4
      fallen.z = near.toZ
      fallen.intensity = intensity * level
      out.push(fallen)
    },
    dispose() {
      for (const mesh of [coalMesh, ashMesh]) {
        mesh.geometry.dispose()
        mesh.material.dispose()
        scene.remove(mesh)
      }
    },
  }
}
