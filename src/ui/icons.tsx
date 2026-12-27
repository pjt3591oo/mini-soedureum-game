// 그림의 표. 칠한 그림(art.tsx)이 있으면 그것을, 없으면 아래의 단색 기호(04의 8.6·10.2·14.6·14.8절). 기호는 48칸 안에 3칸 굵기의 선으로 그리고 글자색을 따른다.
import type { ComponentChildren } from 'preact'
import type { EngravingId, HeadId, RattleId, SkillId } from '../shared/ids.ts'
import { JOB_IDS, JOB_SKILLS } from '../shared/jobs.ts'
import { Art, artOf } from './art.tsx'
import { NEW_RATTLE_GLYPHS, NEW_SKILL_GLYPHS, painted, paintedAll } from './skillIcons.tsx'

function Glyph({ children, view = 48 }: { children: ComponentChildren; view?: number }) {
  return (
    <svg
      class="glyph"
      viewBox={`0 0 ${view} ${view}`}
      fill="none"
      stroke="currentColor"
      stroke-width="3"
      stroke-linejoin="miter"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

/** 식은 쇠에 붙은 불. 열기 쇠자의 머리에 놓는다 */
export const HeatGlyph = painted('hud.heat', () => (
  <Glyph>
    <path d="M25 4 C29 14 39 18 39 30 C39 39 32 45 24 45 C16 45 9 39 9 30 C9 23 14 20 16 13 C19 17 21 19 21 23 C25 18 26 11 25 4 Z" />
    <path d="M24 45 C19 42 18 36 24 29 C30 36 29 42 24 45 Z" fill="currentColor" stroke="none" />
  </Glyph>
))
/** 모를 깎은 심장 */
export const LifeGlyph = painted('hud.life', () => (
  <Glyph>
    <path d="M24 43 L7 25 L7 14 L14 7 L20 7 L24 12 L28 7 L34 7 L41 14 L41 25 Z" />
    <path d="M12 24 L19 24 L22 18 L27 31 L30 24 L36 24" stroke-width="2.5" />
  </Glyph>
))

/** 못물병. `fill`은 찬 비율이다 */
export function FlaskGlyph({ full }: { full: boolean }) {
  const id = full ? 'hud.flask' : 'hud.flaskEmpty'
  if (artOf(id)) return <Art id={id} class={full ? 'flask full' : 'flask'} />
  const outline = 'M9 2 L15 2 L15 8 L21 14 L21 30 L3 30 L3 14 L9 8 Z'
  return (
    <svg class={full ? 'flask full' : 'flask'} viewBox="0 0 24 32" aria-hidden="true">
      {full && <path class="water" d="M5 17 L8 15.5 L12 17 L16 15.5 L19 17 L19 28 L5 28 Z" />}
      <path class="glass" d={outline} />
      <path class="glass" d="M7 2 L17 2" />
    </svg>
  )
}

/** 몸을 낮추고 앞으로 내닫는 사람. 차오르는 동안 아래에서부터 진해진다 */
export function RollGlyph({ fill }: { fill: number }) {
  const body = painted('hud.roll', () => (
    <Glyph view={44}>
      <circle cx="33" cy="12" r="5.5" fill="currentColor" stroke="none" />
      <path d="M27 17 L16 27 L27 32 L24 42 M16 27 L9 35 L1 34" stroke-width="5" />
      <path d="M25 20 L32 27 L40 25" stroke-width="4" />
      <path d="M3 10 L18 10 M1 18 L13 18" stroke-width="2.5" />
    </Glyph>
  ))()
  return (
    <span class={fill >= 1 ? 'roll ready' : 'roll'} style={{ '--fill': fill }}>
      <span class={fill >= 1 ? undefined : 'unfilled'}>{body}</span>
      <span class="filling">{body}</span>
    </span>
  )
}

/** 뜨임: 굳셈은 물결, 질김은 방울, 날섬은 끊긴 선 */
export const TEMPER_GLYPHS: Readonly<Record<string, () => ComponentChildren>> = paintedAll(
  {
    hard: () => (
      <Glyph>
        <path d="M4 17 Q11 8 18 17 T32 17 T46 17" stroke-width="4" />
        <path d="M4 31 Q11 22 18 31 T32 31 T46 31" stroke-width="4" />
      </Glyph>
    ),
    tough: () => (
      <Glyph>
        <path d="M24 5 L37 26 A14.5 14.5 0 1 1 11 26 Z" stroke-width="4" />
        <path d="M18 31 A7 7 0 0 0 25 37" />
      </Glyph>
    ),
    keen: () => (
      <Glyph>
        <path
          d="M5 14 L16 14 M22 14 L33 14 M39 14 L44 14 M5 24 L10 24 M16 24 L27 24 M33 24 L44 24 M5 34 L16 34 M22 34 L33 34 M39 34 L44 34"
          stroke-width="4"
        />
      </Glyph>
    ),
  },
  (kind) => `temper.${kind}`,
)

export const SKILL_GLYPHS: Readonly<Partial<Record<SkillId, () => ComponentChildren>>> = paintedAll(
  {
    ...NEW_SKILL_GLYPHS,
    // 직업의 고유 스킬은 옛 기호가 없다
    ...Object.fromEntries(JOB_IDS.flatMap((job) => JOB_SKILLS[job]).map((id) => [id, () => null])),
    // 내리친 자리에서 번지는 끊긴 고리 셋
    'skill.ringIron': () => (
      <Glyph>
        <circle cx="24" cy="24" r="4" fill="currentColor" stroke="none" />
        <circle cx="24" cy="24" r="9.5" stroke-dasharray="13 6.9" transform="rotate(20 24 24)" />
        <circle cx="24" cy="24" r="15" stroke-dasharray="23 8.4" transform="rotate(-30 24 24)" />
        <circle cx="24" cy="24" r="20.5" stroke-dasharray="33 9.94" transform="rotate(5 24 24)" />
      </Glyph>
    ),
    // 부채꼴 풀무와 앞으로 나가는 바람 셋
    'skill.bellowsBreath': () => (
      <Glyph>
        <path d="M3 24 L22 7 L22 41 Z" />
        <path d="M10 24 L22 15 M10 24 L22 33" stroke-width="2" />
        <path d="M27 14 L40 9 M28 24 L46 24 M27 34 L40 39" />
      </Glyph>
    ),
    // 한 점에서 퍼진 짧은 줄 다섯
    'skill.sparkCast': () => (
      <Glyph>
        <path d="M8 18 L14 24 L8 30 L2 24 Z" fill="currentColor" stroke="none" />
        <path d="M17 14 L26 4 M22 18 L38 10 M22 24 L46 24 M22 30 L38 38 M17 34 L26 44" />
      </Glyph>
    ),
    // 모루와, 그 위에서 꺾여 나가는 화살
    'skill.anvilStance': () => (
      <Glyph>
        <path d="M4 27 L42 27 L38 34 L30 35 L30 39 L36 44 L12 44 L18 39 L18 35 Z" />
        <path d="M6 5 L22 20 L39 6 M29 5 L40 5 L40 16" />
      </Glyph>
    ),
  },
)

/** 메머리의 도면. 위에서 본 T자다 */
export const HEAD_GLYPHS: Readonly<Record<HeadId, () => ComponentChildren>> = paintedAll(
  {
    'head.broad': () => (
      <Glyph view={96}>
        <path d="M43 50 L43 90 L53 90 L53 50" />
        <path d="M18 10 L78 10 L84 16 L84 44 L78 50 L18 50 L12 44 L12 16 Z" />
        <path d="M24 10 L24 50 M72 10 L72 50" stroke-width="2" />
      </Glyph>
    ),
    'head.pick': () => (
      <Glyph view={96}>
        <path d="M43 42 L43 90 L53 90 L53 42" />
        <path d="M84 14 L84 40 L78 42 L36 42 L4 31 L36 15 L78 12 Z" />
        <path d="M74 12 L74 42 M36 15 L36 42" stroke-width="2" />
      </Glyph>
    ),
    'head.twin': () => (
      <Glyph view={96}>
        <path d="M43 30 L43 66 M53 30 L53 66" />
        <path d="M26 8 L66 8 L72 14 L72 24 L66 30 L26 30 L20 24 L20 14 Z" />
        <path d="M30 66 L70 66 L76 72 L76 82 L70 88 L30 88 L24 82 L24 72 Z" />
        <path d="M62 8 L62 30 M34 66 L34 88" stroke-width="2" />
      </Glyph>
    ),
  },
  (head) => `${head}.blackIron`,
)

/** 방울의 윤곽은 계열을 따른다. 달굼은 아래가 벌어졌고, 담금은 추가 나왔고, 뜨임은 둘이 겹쳤다 */
export const RATTLE_GLYPHS: Readonly<Partial<Record<RattleId, () => ComponentChildren>>> =
  paintedAll({
    ...NEW_RATTLE_GLYPHS,
    'rattle.downbeat': () => (
      <Glyph view={96}>
        <path d="M40 16 A8 8 0 1 1 56 16 L56 20 L40 20 Z" />
        <path d="M36 20 L60 20 L66 34 L68 56 L86 76 L10 76 L28 56 L30 34 Z" />
        <path d="M36 88 L36 82 M48 88 L48 82" stroke-width="2" />
        <path d="M60 90 L60 80" stroke-width="7" />
      </Glyph>
    ),
    'rattle.twiceQuench': () => (
      <Glyph view={96}>
        <path d="M40 14 A8 8 0 1 1 56 14 L56 18 L40 18 Z" />
        <path d="M34 18 L62 18 L72 32 L74 62 L22 62 L24 32 Z" />
        <path d="M22 44 L74 44" stroke-dasharray="8 5" stroke-width="2" />
        <path d="M48 62 L48 74" />
        <path d="M48 73 L57 82 L48 91 L39 82 Z" fill="currentColor" />
      </Glyph>
    ),
    'rattle.spreadingTemper': () => (
      <Glyph view={96}>
        <path d="M26 14 A7 7 0 1 1 40 14 L40 18 L26 18 Z" />
        <path d="M22 18 L44 18 L52 30 L54 58 L10 58 L14 30 Z" />
        <path d="M57 36 L70 36 L80 48 L84 80 L38 80 L40 62" />
        <path d="M57 32 A7 7 0 1 1 70 32" />
        <path d="M58 88 L64 88" stroke-width="5" />
      </Glyph>
    ),
    // 끈으로 조인 주머니와 한쪽으로 새는 바람 세 줄
    'rattle.ashWindPouch': () => (
      <Glyph view={96}>
        <path d="M22 30 L16 14 L28 20 L36 10 L44 20 L56 14 L50 30" />
        <path d="M20 30 L52 30" stroke-width="5" />
        <path d="M22 34 L12 56 L14 78 L24 88 L48 88 L58 78 L60 56 L50 34" />
        <path d="M68 48 L84 48 L90 42 M68 60 L92 60 M68 72 L80 72 L86 78" stroke-width="2" />
      </Glyph>
    ),
    // 솥 전에 박힌 쇠와 거기 걸린 굵은 고리, 끓어오르는 방울 셋
    'rattle.boilingLug': () => (
      <Glyph view={96}>
        <path d="M6 22 L32 22 M64 22 L90 22" stroke-width="5" />
        <path d="M32 10 L64 10 L64 34 L32 34 Z" />
        <path d="M34 34 L20 48 L20 70 L34 86 L62 86 L76 70 L76 48 L62 34" />
        <path d="M40 46 L32 54 L32 66 L40 74 L56 74 L64 66 L64 54 L56 46 Z" />
        <path d="M44 66 L44 62 M52 60 L52 54" stroke-width="5" />
      </Glyph>
    ),
    // 두 판 사이에 접힌 주름과 아래로 난 주둥이
    'rattle.bellowsLung': () => (
      <Glyph view={96}>
        <path d="M14 10 L82 10" stroke-width="5" />
        <path d="M22 12 L10 23 L22 34 L10 45 L22 56 L10 67 L22 76 M74 12 L86 23 L74 34 L86 45 L74 56 L86 67 L74 76" />
        <path d="M22 34 L74 34 M22 56 L74 56" stroke-width="2" />
        <path d="M14 78 L82 78" stroke-width="5" />
        <path d="M40 80 L43 92 L53 92 L56 80" />
      </Glyph>
    ),
  })

const ENGRAVINGS: readonly EngravingId[] = [
  'engraving.afterglow',
  'engraving.strongFire',
  'engraving.deepQuench',
  'engraving.wideQuench',
  'engraving.longTemper',
  'engraving.layeredTemper',
  'engraving.longBoil',
  'engraving.evenBoil',
  'engraving.whiteMastery',
  'engraving.redMastery',
]
/** 문양은 옛 기호가 없어, 그림이 없으면 비어 있다 */
export const ENGRAVING_ART = Object.fromEntries(
  ENGRAVINGS.map((id) => [id, painted(id)]),
) as Readonly<Record<EngravingId, () => ComponentChildren>>
