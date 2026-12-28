// 조작부 양 끝의 그릇(04의 14.2절). 왼쪽은 뒤집은 종에 담긴 생명, 오른쪽은 도가니에 달아오르는 쇳물이다.
// 빈 몫은 어두운 덮개로 가린다. 덮개의 아랫변이 곧 찬 면이라 색과 깊이는 그릇에 붙어 움직이지 않는다.
import { BASE_RULES } from '../data/rules.ts'
import { artOf } from './art.tsx'
import type { Hud } from './bridge.ts'
import type { GrowthHud } from './growthBridge.ts'
import { Barrier } from './growthHud.tsx'
import { HeatGlyph, LifeGlyph } from './icons.tsx'
import './vessels.css'

/** 이 아래면 생명이 낮다고 알린다 */
const LOW = 0.35
/** 열색이 바뀌는 자리 */
const TICKS = [25, 50, 75]
/** 달군 형이 쓰는 열기. 떨어질 자리를 미리 알린다 */
const HEATED_COST = BASE_RULES.heatedCost / 10

/** 그릇의 안쪽. tools/art/hud의 SVG의 뚫린 자리와 같다 */
const BOWL =
  'M18 17 C24 27 26 37 26 51 C26 82 42 101 64 101 C86 101 102 82 102 51 C102 37 104 27 110 17 Z'
const CRUCIBLE = 'M19 17 H109 L98 92 Q96 101 87 101 H41 Q32 101 30 92 Z'
/** 찬 면의 물결. 한 물결이 64라 그만큼 옮기면 이어진다 */
const RIPPLE = 'M-64 -130 H192 V0 Q176 -3.4 160 0 T128 0 T96 0 T64 0 T32 0 T0 0 T-32 0 T-64 0 Z'
const SURFACE = 'M192 0 Q176 -3.4 160 0 T128 0 T96 0 T64 0 T32 0 T0 0 T-32 0 T-64 0'

const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1)

export function LifeBowl({ hud, growth }: { hud: Hud; growth?: GrowthHud }) {
  const share = clamp01(hud.health.value / hud.healthMax.value)
  return (
    <div
      class={share <= LOW ? 'vessel life low' : 'vessel life'}
      style={{ '--fill': share, '--lost': share }}
    >
      <svg class="fluid" viewBox="0 0 128 132" aria-hidden="true">
        <defs>
          <clipPath id="bowl-inside">
            <path d={BOWL} />
          </clipPath>
          <linearGradient id="life-depth" x1="0" y1="0" x2="0" y2="1">
            <stop class="life-1" offset="0" />
            <stop class="life-2" offset="0.42" />
            <stop class="life-3" offset="1" />
          </linearGradient>
        </defs>
        <g clip-path="url(#bowl-inside)">
          <rect width="128" height="132" fill="url(#life-depth)" />
          {/* 잃은 만큼이 잠깐 남았다가 따라 줄어든다 */}
          <g class="void">
            <path class="ripple lost" d={RIPPLE} />
            <path class="ripple surface" d={SURFACE} />
          </g>
          <g class="void late">
            <path class="ripple empty" d={RIPPLE} />
          </g>
        </g>
        <path class="warn" d={BOWL} />
      </svg>
      <i class="shell" />
      {growth && <Barrier hud={growth} />}
      <span class="amount">
        <LifeGlyph />
        <b>{hud.health.value}</b>
        <small>/ {hud.healthMax.value}</small>
      </span>
    </div>
  )
}

/** 벽의 안쪽 가로 자리. 아래로 갈수록 좁다 */
const wallAt = (y: number) => 19 + ((y - 17) * 11) / 75
const levelAt = (heat: number) => 101 - heat * 0.84

export function HeatCrucible({ hud }: { hud: Hud }) {
  const heat = hud.heat.value
  const crust = artOf('hud.crust')
  const drop = levelAt(Math.max(heat - HEATED_COST, 0))
  return (
    <div class={`vessel heat ${hud.band.value}`} style={{ '--fill': clamp01(heat / 100) }}>
      <Boil hud={hud} />
      <svg class="fluid" viewBox="0 0 128 132" aria-hidden="true">
        <defs>
          <clipPath id="crucible-inside">
            <path d={CRUCIBLE} />
          </clipPath>
          {/* 자리마다 제 색이 있다. 아래는 늘 어둡고 위로 갈수록 희다 */}
          <linearGradient id="melt" gradientUnits="userSpaceOnUse" x1="0" y1="101" x2="0" y2="17">
            <stop offset="0" stop-color="#4a0f08" />
            <stop offset="0.16" stop-color="#8a2212" />
            <stop offset="0.27" stop-color="#c8430f" />
            <stop offset="0.46" stop-color="#e8621f" />
            <stop offset="0.56" stop-color="#f6a234" />
            <stop offset="0.72" stop-color="#f8c258" />
            <stop offset="0.82" stop-color="#ffe9b8" />
            <stop offset="1" stop-color="#fff3d2" />
          </linearGradient>
          <pattern id="crust" patternUnits="userSpaceOnUse" width="96" height="96">
            <image href={crust} width="96" height="96" preserveAspectRatio="none" />
          </pattern>
        </defs>
        <g clip-path="url(#crucible-inside)">
          <rect width="128" height="132" fill="url(#melt)" />
          {crust && <rect class="crust" width="128" height="132" fill="url(#crust)" />}
          <g class="void">
            <path class="ripple empty" d={RIPPLE} />
            <path class="ripple surface" d={SURFACE} />
          </g>
        </g>
        {hud.lowHeat.value > 0 && <path key={hud.lowHeat.value} class="denied" d={CRUCIBLE} />}
      </svg>
      <i class="shell" />
      <svg class="marks" viewBox="0 0 128 132" aria-hidden="true">
        {TICKS.map((at) => {
          const y = levelAt(at)
          const x = wallAt(y)
          return (
            <path
              key={at}
              class={heat >= at ? 'mark reached' : 'mark'}
              d={`M${x - 7} ${y} H${x + 11} M${135 - x} ${y} H${117 - x}`}
            />
          )
        })}
        {hud.heatedReady.value && (
          <g class="drop" style={{ transform: `translateY(${drop}px)` }}>
            <path d={`M${wallAt(drop) + 12} 0 H${116 - wallAt(drop)}`} />
            <path class="hand" d={`M${116 - wallAt(drop)} 0 l11 -6 v12 Z`} />
          </g>
        )}
      </svg>
      <span class="amount">
        <HeatGlyph />
        <b>{Math.floor(heat)}</b>
        <small>/ 100</small>
      </span>
    </div>
  )
}

/** 끓음의 남은 시간. 도가니의 전에 걸리고, 창이 멈추면 끊긴 선이 된다 */
function Boil({ hud }: { hud: Hud }) {
  const left = hud.boilLeft.value
  if (left === null) return null
  return (
    <div class={hud.boilHeld.value ? 'boil held' : 'boil'}>
      <i style={{ '--fill': clamp01(left / hud.boilSeconds) }} />
    </div>
  )
}
