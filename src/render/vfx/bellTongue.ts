// 종의 혀에 딸린 것(02의 10.4절, 04의 10.5절): 화면 밖까지 이어지는 사슬, 달아오른 쇠테, 추가 쓸고 가는 먼지, 추의 점광(05의 10.2절).
// 뷰와 마지막으로 그린 추의 자리만 읽는다. 빛은 모두 0.3초보다 천천히 바뀐다.
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  Mesh,
  type Scene,
  TorusGeometry,
  Uniform,
  Vector3,
  Vector4,
} from 'three'
import { TONGUE_ATTACKS } from '../../data/bellTongue.ts'
import type { BossSpots } from '../actors/actors.ts'
import { LEAN_PER_METRE, TONGUE_DROP } from '../actors/rigs/bellTongue.ts'
import { TONGUE } from '../build/bellTongueMesh.ts'
import { LANDS_AT } from '../frame/tongueFall.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { PREMULTIPLIED } from '../materials/character.ts'
import { ABOVE_GROUND, borderColors } from '../materials/marker.ts'
import { EMISSIVE } from '../materials/palette.ts'
import { createShaderMaterial, joinChunks, LIT_BY_POINTS } from '../materials/shaderSource.ts'
import chainFragment from '../shaders/tongueChain.frag?raw'
import chainVertex from '../shaders/tongueChain.vert?raw'
import laneFragment from '../shaders/tongueLane.frag?raw'
import laneVertex from '../shaders/tongueLane.vert?raw'
import seamFragment from '../shaders/tongueSeam.frag?raw'
import seamVertex from '../shaders/tongueSeam.vert?raw'
import type { PointLightRequest, RenderView } from '../types.ts'
import type { Particles } from './particles.ts'

const CHAIN = {
  links: 46,
  /** 고리 하나가 나아가는 길이(m) */
  pitch: 0.36,
  /** 매단 자리에서 이만큼 높은 데를 향해 뻗는다(m). 리그의 기울기와 같은 값이다 */
  pivot: 1 / LEAN_PER_METRE,
  /** 이 높이부터 옅어져 저 높이에서 사라진다(m) */
  fade: [9, 16],
}
/** 추의 빛(05의 10.2절). 종 안으로 들어가면 끈다 */
const GLOW = { intensity: 1, radius: 6, seconds: 0.35 }
/** 달아오른 정도 0~1 */
const HOT = { calm: 0.55, rage: 0.85, swing: 1, groggy: 0.35 }
/** 쓸고 가는 동안 먼지가 이는 간격(틱) */
const SCRAPE_EVERY = 3
/** 쓸고 지나가는 띠. 예고가 걷힌 뒤에도 아직 지나지 않은 데를 남겨 둔다 */
const LANE = TONGUE_ATTACKS['attack.pendulum'].shape
/** 띠가 켜지고 꺼지는 시간(초)과, 예고가 이만큼 지난 때부터 켠다 0~1 */
const LANE_SHOW = { seconds: 0.4, from: 0.65 }
/** 다른 데서 쓰는 번호와 겹치지 않는 입자 묶음의 첫 번호 */
const FIRST_BURST = 5_000_000

export interface BellTongueFx {
  update(view: RenderView, alpha: number, spots: BossSpots): void
  lights(now: number, out: PointLightRequest[]): void
  dispose(): void
}

/** 추의 쇠테를 두른 띠. 면이 각진 테보다 조금 밖에 있다 */
function seamGeometry(): BufferGeometry {
  const sides = 24
  const radius = TONGUE.ball * 1.05 * 1.03
  const out: number[] = []
  const at = (side: number, y: number) => {
    const angle = (side / sides) * 2 * Math.PI
    return [radius * Math.cos(angle), y, radius * Math.sin(angle)]
  }
  for (let side = 0; side < sides; side++) {
    const [a, b, c, d] = [at(side, -0.14), at(side, 0.06), at(side + 1, 0.06), at(side + 1, -0.14)]
    out.push(...a, ...b, ...c, ...a, ...c, ...d)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(out), 3))
  return geometry
}

/** 띠의 바닥을 덮는 격자. 지형을 따라 휘도록 1 m마다 나눈다 */
function laneGeometry(): BufferGeometry {
  const [long, wide] = [LANE.length, LANE.width]
  const at: number[] = []
  const index: number[] = []
  for (let i = 0; i <= long; i++) {
    for (let j = 0; j <= wide; j++) {
      at.push(i - long / 2, j - wide / 2, 0)
      if (i === long || j === wide) continue
      const a = i * (wide + 1) + j
      const b = a + wide + 1
      index.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(at), 3))
  geometry.setIndex(index)
  return geometry
}

export function createBellTongueFx(
  scene: Scene,
  shared: SharedUniforms,
  heightAt: (x: number, z: number) => number,
  particles: Pick<Particles, 'burst'>,
): BellTongueFx {
  // ── 사슬 ──
  const link = new TorusGeometry(0.14, 0.045, 5, 9).scale(1, 1.62, 1)
  const chain = new InstancedBufferGeometry()
  chain.setIndex(link.getIndex())
  chain.setAttribute('position', link.getAttribute('position'))
  const places = new InstancedBufferAttribute(new Float32Array(CHAIN.links * 4), 4)
  const ways = new InstancedBufferAttribute(new Float32Array(CHAIN.links * 4), 4)
  for (const each of [places, ways]) each.setUsage(DynamicDrawUsage)
  chain.setAttribute('iAt', places)
  chain.setAttribute('iWay', ways)
  chain.instanceCount = 0
  const chainMesh = new Mesh(
    chain,
    createShaderMaterial(
      shared,
      {},
      chainVertex,
      joinChunks(['common', 'lighting', 'fog'], chainFragment),
      { defines: { ...LIT_BY_POINTS } },
    ),
  )
  chainMesh.renderOrder = 8.05

  // ── 쇠테 ──
  const ball = new Matrix4()
  const hot = new Uniform(0)
  const seamMesh = new Mesh(
    seamGeometry(),
    createShaderMaterial(
      shared,
      { uBall: new Uniform(ball), uHot: hot, uCrack: new Uniform(new Vector3(...EMISSIVE.red)) },
      seamVertex,
      joinChunks(['common'], seamFragment),
      { ...PREMULTIPLIED, ...ABOVE_GROUND, side: DoubleSide },
    ),
  )
  seamMesh.renderOrder = 8.2
  seamMesh.userData.warm = true

  // ── 남은 띠 ──
  const place = new Vector3()
  const left = new Vector4(0, 0, LANE.width / 2, 0)
  const laneMesh = new Mesh(
    laneGeometry(),
    createShaderMaterial(
      shared,
      {
        uPlace: new Uniform(place),
        uLeft: new Uniform(left),
        ...borderColors(),
      },
      joinChunks(['common'], laneVertex),
      laneFragment,
      { ...PREMULTIPLIED, ...ABOVE_GROUND, side: DoubleSide },
    ),
  )
  laneMesh.renderOrder = 5.35
  laneMesh.userData.warm = true
  const meshes = [chainMesh, seamMesh, laneMesh]
  for (const mesh of meshes) {
    mesh.frustumCulled = false
    mesh.visible = false
  }
  scene.add(...meshes)

  let glow = 0
  let lastNow: number | null = null
  let scraped = -1
  const light: PointLightRequest = {
    ...{ id: 1, source: 'boss', x: 0, y: 0, z: 0, color: 'red' },
    ...{ radius: GLOW.radius, intensity: 0 },
  }

  const from = new Vector3()
  const bend = new Vector3()
  const to = new Vector3()
  const step = new Vector3()
  const spot = new Vector3()
  /** 자루 끝에서 자루가 뻗은 쪽으로 나가 매단 자리로 휘어 든다. 자루가 누우면 그만큼 늘어진다 */
  const layChain = ({ tip }: BossSpots, hang: Readonly<{ x: number; z: number }>) => {
    from.set(
      tip[12] + tip[4] * TONGUE.rod,
      tip[13] + tip[5] * TONGUE.rod,
      tip[14] + tip[6] * TONGUE.rod,
    )
    to.set(hang.x, CHAIN.pivot + heightAt(hang.x, hang.z), hang.z).sub(from)
    to.setLength(CHAIN.links * CHAIN.pitch).add(from)
    bend.set(tip[4], tip[5], tip[6]).multiplyScalar(2.6).add(from)
    const ground = heightAt(from.x, from.z)
    let t = 0
    for (let i = 0; i < CHAIN.links; i++) {
      const u = 1 - t
      spot
        .copy(from)
        .multiplyScalar(u * u)
        .addScaledVector(bend, 2 * u * t)
        .addScaledVector(to, t * t)
      step
        .copy(bend)
        .sub(from)
        .multiplyScalar(2 * u)
        .addScaledVector(to, 2 * t)
        .addScaledVector(bend, -2 * t)
      t = Math.min(t + CHAIN.pitch / Math.max(step.length(), 1), 1)
      step.normalize()
      const high = Math.max(spot.y - ground, 0)
      const gone = (high - CHAIN.fade[0]) / (CHAIN.fade[1] - CHAIN.fade[0])
      places.setXYZW(i, spot.x, spot.y, spot.z, (i % 2) * (Math.PI / 2))
      ways.setXYZW(i, step.x, step.y, step.z, Math.min(Math.max(gone, 0), 1))
    }
    places.needsUpdate = true
    ways.needsUpdate = true
  }

  return {
    update(view, alpha, spots) {
      const { time, enemies } = view
      const t = (time.worldTickAge + alpha) / time.worldTickSpan
      const now = time.tick - time.worldTickAge + t
      const seconds = lastNow === null ? 0 : Math.max(now - lastNow, 0) / 60
      lastNow = now
      const boss = enemies.find(({ alive, id }) => alive && id === 'boss.bellTongue')
      const tongue = boss && view.boss?.tongue
      const isShown = !!boss && Math.abs(now - spots.coreAt) < 1.5

      const goal = !isShown
        ? 0
        : boss.motion === 'groggy'
          ? HOT.groggy
          : tongue?.stage === 'withdraw'
            ? 0
            : tongue?.stage === 'windup' || tongue?.stage === 'sweep'
              ? HOT.swing
              : boss.health01 <= 0.5
                ? HOT.rage
                : HOT.calm
      glow += (goal - glow) * (1 - Math.exp(-seconds / GLOW.seconds))
      hot.value = glow

      chainMesh.visible = isShown
      seamMesh.visible = isShown && glow > 0.01
      chain.instanceCount = isShown ? CHAIN.links : 0
      if (isShown) {
        layChain(spots, tongue?.hang ?? boss)
        ball.fromArray(spots.core)
        light.x = spots.core[12]
        light.y = spots.core[13] + 0.4
        light.z = spots.core[14]
      }
      // 종 안으로 들어간 뒤에도 남은 빛이 마지막 자리에서 천천히 꺼진다
      light.intensity = GLOW.intensity * glow

      // ── 남은 띠 ──
      const isComing = tongue?.stage === 'windup' && tongue.stage01 >= LANE_SHOW.from
      const isOn = isComing || tongue?.stage === 'sweep'
      const change = seconds / LANE_SHOW.seconds
      left.w = isOn && !view.ending ? Math.min(left.w + change, 1) : Math.max(left.w - change, 0)
      laneMesh.visible = left.w > 0
      if (isOn && tongue && boss) {
        const half = LANE.length / 2
        const isBack = boss.motion.startsWith('attack.pendulumReturn')
        const out = Math.abs(tongue.out)
        place.set(tongue.hang.x, tongue.hang.z, tongue.facing)
        // 예고하는 동안은 띠가 통째로 남아 있다
        left.x = isBack || isComing ? -2 : out
        left.y = isBack && !isComing ? out : half + 2
      }

      // ── 바닥을 쓸고 가는 추 ──
      const isDropped = boss?.motion === TONGUE_DROP
      const landed = isDropped ? boss.motionTick - LANDS_AT : -1
      const lands = landed >= 0 && landed < 5 && !(time.tick - scraped < 5)
      const isDragged = isDropped && (tongue?.stage01 ?? 0) > 0
      if (!isShown || time.tick === scraped) return
      if (!lands && tongue?.stage !== 'sweep' && !isDragged) return
      if (!lands && time.tick % SCRAPE_EVERY !== 0) return
      scraped = time.tick
      const [x, z] = [spots.core[12], spots.core[14]]
      const y = heightAt(x, z)
      const puff = (kind: 'dust' | 'rustChip' | 'spark', count: number, lifeTicks: number) => {
        particles.burst({
          ...{ id: FIRST_BURST + 3 * time.tick + count, kind, bornTick: time.tick, lifeTicks },
          ...{ x, y: y + 0.12, z, radius: 1.1, count },
        })
      }
      puff('dust', lands ? 14 : 4, 46)
      puff(time.tick % (2 * SCRAPE_EVERY) === 0 ? 'rustChip' : 'spark', 2, 26)
    },
    lights(_now, out) {
      if (light.intensity > 0.01) out.push(light)
    },
    dispose() {
      link.dispose()
      for (const mesh of meshes) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
      scene.remove(...meshes)
    },
  }
}
