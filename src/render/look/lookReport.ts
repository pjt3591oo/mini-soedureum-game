import { enemyRadius, PLAYER_HEIGHT } from '../actors/actors.ts'
import { projectToScreen } from '../frame/camera.ts'
import type { Frame } from '../frame/frame.ts'
import { type BellShadow, directLitPct } from '../light/bellShadow.ts'
import { telegraphDistance } from '../light/shapes.ts'
import { displayColor } from '../post/toneMap.ts'
import type { Quality, RenderSettings, RenderStats, RenderView } from '../types.ts'
import { judge, limitOf } from './limits.ts'
import { type BufferSource, type LookBuffers, readLookBuffers } from './lookBuffers.ts'
import {
  compareFigures,
  contrastOfEnemies,
  contrastOfTelegraph,
  countScreen,
  type EnemyContour,
  longestRun,
  measureContours,
  measureGround,
  visiblePlayer,
} from './lookStats.ts'

/** 04의 16.3절 표의 순서. 재는 방법은 05의 17.2절 */
export const LOOK_STAT_IDS = [
  'playerHeightPx',
  'crushedPct',
  'clippedPct',
  'unlitGroundMedian',
  'litGroundMedian',
  'litGroundP95',
  'bellRatio',
  'edgeSharePct',
  'enemyContrastOkPct',
  'enemyUpperValue',
  'playerLeadPct',
  'telegraphContrast',
  'warmPct',
  'unlitCoolOk',
  'directLitPct',
  'emissivePct',
  'tealLeakPct',
  'bandMaxPx',
  'playerVisiblePct',
] as const
export type LookStatId = (typeof LOOK_STAT_IDS)[number]

export interface LookReport {
  /** 'V1' … 'V15'. 매개변수가 표와 맞지 않으면 'custom' */
  variant: string
  size: [number, number]
  scale: number
  preset: Quality
  /** null은 재지 않은 통계다 */
  stats: Record<LookStatId, number | boolean | null>
  failed: { id: LookStatId; value: number | boolean; want: string }[]
  /** 적마다의 윤곽. 판정에는 비율만 쓰고, 이것은 어느 적이 왜 떨어졌는지 찾는 데 쓴다 */
  enemies: EnemyContour[]
  /** 몸의 가운데가 화면에 든 적의 수. `enemies`보다 많으면 가려지거나 외곽선을 둘러 재지 못한 적이 있다 */
  enemiesOnScreen: number
  gpuPrograms: number
  drawCalls: number
  triangles: number
}

/** 적의 몸 가운데 높이(m) */
const BODY_MIDDLE = 0.9

interface LookSource extends BufferSource {
  bellShadow: BellShadow
  frame: Frame
  settings: Readonly<RenderSettings>
  view: RenderView
}

/** 마지막으로 그린 프레임을 잰다. 화면에 잴 것이 없는 통계는 null이다 */
export async function measureLook(
  source: LookSource,
  variant: string,
  stats: RenderStats,
): Promise<LookReport> {
  const { frame, settings, uniforms, view, bellShadow } = source
  const { size, scale, preset, gpuPrograms, drawCalls, triangles } = stats
  const [width, height] = size
  const buffers = readLookBuffers(source, width, height)
  checkFinalPass(buffers)

  const { player, smooth } = frame
  const teleA = uniforms.uTeleA.value
  const teleB = uniforms.uTeleB.value
  const telegraphSd = (x: number, z: number) => {
    let sd = Number.POSITIVE_INFINITY
    for (let i = 0; i < uniforms.uTeleCount.value; i++) {
      sd = Math.min(sd, telegraphDistance(teleA, teleB, i, player.x + x, player.z + z))
    }
    return sd
  }
  const lights = uniforms.uPointPos.value
  const tints = uniforms.uPointColor.value
  /** 켜진 점광이 하나라도 닿는 자리인가. 종메 빛만의 세기를 잴 때 뺀다 */
  const isPointLit = (x: number, z: number) => {
    for (let i = 0; i * 4 < lights.length; i++) {
      if (tints[i * 3 + 1] <= 0) continue
      const away = Math.hypot(player.x + x - lights[i * 4], player.z + z - lights[i * 4 + 2])
      if (away < lights[i * 4 + 3]) return true
    }
    return false
  }
  const footprints = view.enemies
    .filter((each) => each.alive)
    .map((each) => ({
      x: each.x - player.x,
      z: each.z - player.z,
      radius: enemyRadius(each.id),
    }))
  const top = projectToScreen(0, PLAYER_HEIGHT, 0, settings.cameraDistance, width, height)
  const foot = projectToScreen(0, 0, 0, settings.cameraDistance, width, height)

  const enemiesOnScreen = view.enemies.filter((each) => {
    if (!each.alive) return false
    const [dx, dy, dz] = [each.x - player.x, each.y + BODY_MIDDLE - player.y, each.z - player.z]
    const at = projectToScreen(dx, dy, dz, settings.cameraDistance, width, height)
    return at.x >= 0 && at.x < width && at.y >= 0 && at.y < height
  }).length
  const enemies = measureContours(buffers, width, settings.readable)
  const measured: LookReport['stats'] = {
    playerHeightPx: foot.y - top.y,
    ...countScreen(buffers.out, buffers.ids),
    ...measureGround(buffers, smooth.radius, telegraphSd, isPointLit, settings.readable),
    ...compareFigures(buffers),
    directLitPct: directLitPct(bellShadow.data, smooth.radius, footprints),
    bandMaxPx: longestRun(buffers.brightFog, width),
    enemyContrastOkPct: contrastOfEnemies(enemies),
    telegraphContrast: contrastOfTelegraph(buffers, telegraphSd),
    playerVisiblePct: visiblePlayer(buffers.playerAlone, buffers.ids),
  }
  const failed: LookReport['failed'] = []
  for (const id of LOOK_STAT_IDS) {
    const value = measured[id]
    const limit = limitOf(id, variant)
    if (value === null || !limit) continue
    const want = judge(value, limit)
    if (want !== null) failed.push({ id, value, want })
  }
  return {
    variant,
    size,
    scale,
    preset,
    stats: measured,
    failed,
    enemies,
    enemiesOnScreen,
    gpuPrograms,
    drawCalls,
    triangles,
  }
}

/** 최종 패스의 셰이더가 CPU의 식(단위 테스트가 지키는 쪽)과 갈라지면 어느 통계도 믿을 수 없다 */
function checkFinalPass({ hdr, out }: LookBuffers): void {
  for (let at = 0; at < hdr.length; at += 4 * 997) {
    const want = displayColor([hdr[at], hdr[at + 1], hdr[at + 2]])
    for (let c = 0; c < 3; c++) {
      if (Math.abs(want[c] - out[at + c]) > 1.01) {
        throw new Error(
          `최종 패스가 식과 다르다. 화소 ${at / 4}: ${want.map((x) => x.toFixed(1))} ↔ ${out.slice(at, at + 3)}`,
        )
      }
    }
  }
}
