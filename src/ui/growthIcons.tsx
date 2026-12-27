// 능력치, 상태, 물건, 지속 효과, 새 스킬의 기호(spec/growth.md의 7.1절). icons.tsx와 같은 규칙으로 직접 그렸다.
// 대장간의 물건으로만 그린다. 28 px에서도 갈리도록 한 기호에 덩어리는 둘까지다.
import type { ComponentChildren } from 'preact'
import type { MasteryId } from '../shared/echo.ts'
import type { AttributeId, EffectId, FoeEffectId, GoodId, PassiveId } from '../shared/growthIds.ts'
import { Art } from './art.tsx'
import { TEMPER_GLYPHS } from './icons.tsx'
import { NEW_SKILL_GLYPHS, painted, paintedAll } from './skillIcons.tsx'

type Draw = () => ComponentChildren

const Glyph = ({ children }: { children: ComponentChildren }) => (
  <svg
    class="glyph"
    viewBox="0 0 48 48"
    fill="none"
    stroke="currentColor"
    stroke-width="3"
    stroke-linejoin="miter"
    aria-hidden="true"
  >
    {children}
  </svg>
)

export const ATTRIBUTE_GLYPHS: Readonly<Record<AttributeId, Draw>> = paintedAll({
  // 모루에 내리친 큰 메
  'attribute.might': () => (
    <Glyph>
      <path d="M8 6 L30 6 L30 20 L8 20 Z M30 13 L44 13" />
      <path d="M4 32 L44 32 L36 42 L12 42 Z" fill="currentColor" stroke="none" />
      <path d="M19 20 L19 28" stroke-width="2" />
    </Glyph>
  ),
  // 리벳을 박은 두꺼운 판
  'attribute.grit': () => (
    <Glyph>
      <path d="M8 6 L40 6 L40 30 L24 43 L8 30 Z" />
      <path d="M16 15 L17 15 M31 15 L32 15 M23.5 31 L24.5 31" stroke-width="5" />
    </Glyph>
  ),
  // 벌린 집게
  'attribute.deft': () => (
    <Glyph>
      <path d="M8 44 L25 23 L20 6 M40 44 L23 23 L28 6" />
      <path d="M20 6 L14 9 M28 6 L34 9" />
      <circle cx="24" cy="23" r="3.5" fill="currentColor" stroke="none" />
    </Glyph>
  ),
  // 재 속에 남은 숯 한 덩이
  'attribute.ember': () => (
    <Glyph>
      <path d="M24 5 L33 17 L30 27 L18 27 L15 17 Z" fill="currentColor" stroke="none" />
      <path d="M5 34 L14 30 L34 30 L43 34 M9 42 L39 42" />
    </Glyph>
  ),
  // 물통에 꽂은 쇠
  'attribute.quenching': () => (
    <Glyph>
      <path d="M24 3 L24 28" stroke-width="5" />
      <path d="M6 22 L10 43 L38 43 L42 22" />
      <path d="M8 30 L17 27 M40 30 L31 27" stroke-width="2" />
    </Glyph>
  ),
})

/** 물건과 그 물건이 주는 상태는 같은 그림이다 */
const salve: Draw = () => (
  <Glyph>
    <path d="M8 20 L40 20 L36 42 L12 42 Z" />
    <path d="M12 20 L16 9 L32 9 L36 20" />
    <path d="M24 25 L24 37 M18 31 L30 31" />
  </Glyph>
)
const scaleOil: Draw = () => (
  <Glyph>
    <path d="M6 14 L16 24 L26 14 L36 24 L44 16" />
    <path d="M6 26 L16 36 L26 26 L36 36 L44 28" />
    <path d="M12 6 L20 6 M30 6 L38 6 M14 44 L34 44" stroke-width="2" />
  </Glyph>
)
const coldCloth: Draw = () => (
  <Glyph>
    <path d="M6 8 L42 8 L42 26 L35 31 L28 26 L21 31 L14 26 L6 31 Z" />
    <path d="M14 36 L14 44 M24 38 L24 45 M34 36 L34 44" />
  </Glyph>
)
const whetstone: Draw = () => (
  <Glyph>
    <path d="M4 32 L36 32 L44 24 L44 34 L36 42 L4 42 Z" />
    <path d="M10 24 L34 5 L38 13 Z" fill="currentColor" stroke="none" />
  </Glyph>
)
const lampOil: Draw = () => (
  <Glyph>
    <path d="M14 18 L34 18 L38 42 L10 42 Z M18 18 L24 8 L30 18" />
    <path d="M24 24 L29 33 L24 38 L19 33 Z" fill="currentColor" stroke="none" />
    <path d="M4 14 L10 17 M44 14 L38 17" stroke-width="2" />
  </Glyph>
)

export const GOOD_GLYPHS: Readonly<Record<GoodId, Draw>> = paintedAll({
  'good.salve': salve,
  // 집게 끝에 문 숯
  'good.emberLump': () => (
    <Glyph>
      <path d="M17 9 L31 7 L40 18 L36 32 L20 34 L10 22 Z" />
      <path d="M25 13 L21 21 L28 23 L24 30" />
      <path d="M12 42 L36 42" stroke-dasharray="6 4" />
    </Glyph>
  ),
  'good.scaleOil': scaleOil,
  'good.coldCloth': coldCloth,
  'good.whetstone': whetstone,
  // 체에서 떨어지는 재
  'good.washAsh': () => (
    <Glyph>
      <path d="M5 8 L43 8 L36 22 L12 22 Z" />
      <path
        d="M14 29 L14 31 M24 28 L24 31 M34 29 L34 31 M19 37 L19 39 M29 37 L29 39"
        stroke-width="4"
      />
      <path d="M10 45 L38 45" stroke-width="2" />
    </Glyph>
  ),
  'good.lampOil': lampOil,
  // 종에 묶인 끈
  'good.returnCord': () => (
    <Glyph>
      <path d="M17 4 L31 4 L36 20 L12 20 Z" />
      <path d="M24 20 L24 27 C10 27 10 40 22 38 C34 36 36 28 27 32 C18 37 26 46 38 43" />
    </Glyph>
  ),
  'material.ironScale': () => (
    <Glyph>
      <path d="M6 12 L20 5 L26 16 L12 24 Z" />
      <path d="M24 26 L38 18 L44 30 L30 38 Z" />
      <path d="M8 34 L18 30 L22 40 L12 44 Z" stroke-width="2" />
    </Glyph>
  ),
  'material.charResin': () => (
    <Glyph>
      <path d="M6 6 L42 6 L36 16 L12 16 Z" />
      <path d="M24 16 L24 24 L32 33 L28 42 L20 42 L16 33 L24 24" />
    </Glyph>
  ),
  'material.slagGlass': () => (
    <Glyph>
      <path d="M18 4 L30 12 L26 44 L10 34 Z" />
      <path d="M18 4 L18 26 L10 34 M18 26 L26 44" stroke-width="2" />
      <path d="M33 24 L42 30 L36 44 L30 40" />
    </Glyph>
  ),
  'material.ridgeSalt': () => (
    <Glyph>
      <path d="M24 4 L38 12 L38 28 L24 36 L10 28 L10 12 Z" />
      <path d="M10 12 L24 20 L38 12 M24 20 L24 36" stroke-width="2" />
      <path d="M6 44 L42 44" stroke-dasharray="4 5" />
    </Glyph>
  ),
  'material.foremanCore': () => (
    <Glyph>
      <path d="M24 3 L42 15 L42 33 L24 45 L6 33 L6 15 Z" />
      <path d="M24 14 L33 24 L24 34 L15 24 Z" fill="currentColor" stroke="none" />
    </Glyph>
  ),
})

export const EFFECT_GLYPHS: Readonly<Record<EffectId, Draw>> = paintedAll({
  // 구멍 난 판에서 새는 불
  'ailment.burn': () => (
    <Glyph>
      <path d="M12 42 C2 30 14 24 13 10 C23 14 22 22 27 24 C29 18 28 12 26 6 C39 13 45 32 34 42 Z" />
      <path d="M24 42 L18 35 L24 28 L30 35 Z" fill="currentColor" stroke="none" />
    </Glyph>
  ),
  // 서리가 앉은 쇠막대
  'ailment.chill': () => (
    <Glyph>
      <path d="M24 4 L24 44 M7 14 L41 34 M41 14 L7 34" />
      <path d="M18 8 L24 13 L30 8 M18 40 L24 35 L30 40" stroke-width="2.5" />
    </Glyph>
  ),
  // 발목에 단 쇠공
  'ailment.slow': () => (
    <Glyph>
      <circle cx="32" cy="32" r="11" fill="currentColor" stroke="none" />
      <path d="M6 6 L18 6 L18 16 L6 16 Z M14 16 L17 23 L23 25" />
    </Glyph>
  ),
  // 갈라진 판
  'ailment.cracked': () => (
    <Glyph>
      <path d="M7 6 L21 6 L26 18 L19 26 L25 42 L7 42 Z" />
      <path d="M29 6 L41 6 L41 42 L33 42 L27 26 L34 18 Z" />
    </Glyph>
  ),
  // 흘러내리는 기름
  'ailment.soaked': () => (
    <Glyph>
      <path d="M4 8 L44 8 L44 18 L37 18 L37 32 L30 32 L30 18 L23 18 L23 42 L15 42 L15 18 L4 18 Z" />
      <path d="M34 38 L34 43" stroke-width="5" />
    </Glyph>
  ),
  // 겹쳐 세운 두 판
  'boon.barrier': () => (
    <Glyph>
      <path d="M14 4 L42 4 L42 32 L34 38" />
      <path d="M6 12 L34 12 L34 34 L20 45 L6 34 Z" />
    </Glyph>
  ),
  // 둘레에 도는 불씨
  'boon.emberCloak': NEW_SKILL_GLYPHS['skill.emberCloak'],
  'boon.fullForge': painted('skill.fullForge'),
  'boon.salve': salve,
  'boon.scaleOil': scaleOil,
  'boon.coldCloth': coldCloth,
  'boon.whetstone': whetstone,
  'boon.lampOil': lampOil,
  // 바이스에 물린 막대
  'boon.steadyHands': () => (
    <Glyph>
      <path d="M4 10 L16 10 L16 38 L4 38 M44 10 L32 10 L32 38 L44 38" />
      <path d="M24 5 L24 43" stroke-width="6" />
    </Glyph>
  ),
  // 여덟 눈금과 큰 하나
  'boon.ninthStroke': () => (
    <Glyph>
      <path d="M6 8 L6 20 M14 8 L14 20 M22 8 L22 20 M30 8 L30 20 M6 28 L6 40 M14 28 L14 40 M22 28 L22 40 M30 28 L30 40" />
      <path d="M40 6 L40 42" stroke-width="7" />
    </Glyph>
  ),
  'boon.sparkEye': () => (
    <Glyph>
      <path d="M3 24 L15 12 L33 12 L45 24 L33 36 L15 36 Z" />
      <path
        d="M24 15 L27 21 L33 24 L27 27 L24 33 L21 27 L15 24 L21 21 Z"
        fill="currentColor"
        stroke="none"
      />
    </Glyph>
  ),
  // 이름쇠가 거는 것은 그 이름쇠의 그림이다
  'boon.gatheredForce': painted('unique.gatheredForce'),
  'boon.oldName': painted('unique.oldName'),
  'boon.nightSoles': painted('unique.nightSoles'),
  'boon.fourthRing': painted('unique.fourthRing'),
  'temper.hard': TEMPER_GLYPHS.hard,
  'temper.tough': TEMPER_GLYPHS.tough,
  'temper.keen': TEMPER_GLYPHS.keen,
})

/** 화면에 보이는 적의 상태만 있다 */
export const FOE_GLYPHS: Readonly<Partial<Record<FoeEffectId, Draw>>> = paintedAll({
  'mark.cracked': EFFECT_GLYPHS['ailment.cracked'],
  'status.slow': EFFECT_GLYPHS['ailment.slow'],
  'status.burning': EFFECT_GLYPHS['ailment.burn'],
  'status.wet': () => (
    <Glyph>
      <path d="M17 5 L28 21 A11.5 11.5 0 1 1 6 21 Z" />
      <path d="M36 22 L43 33 A7.5 7.5 0 1 1 29 33 Z" fill="currentColor" stroke="none" />
    </Glyph>
  ),
  // 넘어진 종
  'status.groggy': () => (
    <Glyph>
      <path d="M12 14 L20 8 L42 20 L34 42 L10 28 Z" />
      <path d="M8 36 L4 42 M18 40 L16 46" />
    </Glyph>
  ),
  // 울리는 종의 떨림
  'status.stun': () => (
    <Glyph>
      <path d="M17 12 L31 12 L36 34 L12 34 Z M24 34 L24 40" />
      <path d="M7 14 L4 24 L7 34 M41 14 L44 24 L41 34" />
    </Glyph>
  ),
})

/** 벼린 단의 갈래 */
export const MasteryGlyph = ({ id }: { id: MasteryId }) => <Art id={id} class="glyph" />

export const PASSIVE_GLYPHS: Readonly<Record<PassiveId, Draw>> = paintedAll({
  // 결이 겹친 두꺼운 가죽
  'passive.callus': () => (
    <Glyph>
      <path d="M8 14 L24 6 L40 14 L40 34 L24 42 L8 34 Z" />
      <path d="M14 20 L24 15 L34 20 M14 28 L24 23 L34 28" stroke-width="2.5" />
    </Glyph>
  ),
  // 고르게 부푼 풀무 주름
  'passive.evenBreath': () => (
    <Glyph>
      <path d="M6 6 L42 6 M6 42 L42 42" stroke-width="4" />
      <path d="M12 6 L6 15 L12 24 L6 33 L12 42 M36 6 L42 15 L36 24 L42 33 L36 42" />
      <path d="M18 24 L30 24" />
    </Glyph>
  ),
  // 쇠의 결과 자
  'passive.keenEye': () => (
    <Glyph>
      <path d="M6 10 L42 10 L42 26 L6 26 Z" />
      <path d="M14 10 L18 18 L15 26 M28 10 L24 18 L29 26" stroke-width="2" />
      <path d="M6 36 L42 36 M12 32 L12 40 M24 32 L24 40 M36 32 L36 40" />
    </Glyph>
  ),
  'passive.sparkEye': EFFECT_GLYPHS['boon.sparkEye'],
  // 길게 뻗은 갈고랑쇠
  'passive.longArm': () => (
    <Glyph>
      <path d="M4 44 L32 16" stroke-width="4" />
      <path d="M28 12 L36 20 L43 13 L40 5 L32 6" />
    </Glyph>
  ),
  // 마개를 막은 병
  'passive.bottleCraft': () => (
    <Glyph>
      <path d="M17 12 L31 12 L31 18 L39 26 L39 44 L9 44 L9 26 L17 18 Z" />
      <path d="M18 5 L30 5" stroke-width="5" />
      <path d="M14 32 L34 32" stroke-dasharray="5 3" />
    </Glyph>
  ),
})

/** 고르게 할 수 있다는 표시. 속이 찬 마름모다 */
export const PointMark = () => (
  <svg class="point-mark" viewBox="0 0 12 12" aria-hidden="true">
    <path d="M6 0 L12 6 L6 12 L0 6 Z" fill="currentColor" />
  </svg>
)
/** 끼운 자리의 모서리에 찍는 이름쇠의 마름모 */
export const NamedMark = () => (
  <svg class="named-mark" viewBox="0 0 12 12" aria-hidden="true">
    <path d="M6 1 L11 6 L6 11 L1 6 Z" fill="none" stroke="currentColor" stroke-width="2" />
  </svg>
)
