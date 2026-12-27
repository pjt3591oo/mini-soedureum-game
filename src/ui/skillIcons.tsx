// 새 스킬 여덟과 나머지 방울 여섯의 기호. icons.tsx가 제 표에 펼쳐 넣는다. 규칙은 icons.tsx와 같다.
import type { ComponentChildren } from 'preact'
import type { LearnedSkillId } from '../shared/growthIds.ts'
import type { RattleId, SkillId } from '../shared/ids.ts'
import { Art, artOf } from './art.tsx'

type Draw = () => ComponentChildren

/** 칠한 그림이 있으면 그림을, 없으면 옛 기호를 그린다. 크기는 둘 다 `.glyph`를 따른다 */
export const painted = (id: string, fallback: Draw = () => null): Draw =>
  artOf(id) ? () => <Art id={id} class="glyph" /> : fallback
/** 표 하나를 통째로 잇는다. 그림의 이름이 열쇠와 다르면 `nameOf`가 알린다 */
export const paintedAll = <T extends Readonly<Partial<Record<string, Draw>>>>(
  table: T,
  nameOf = (key: string) => key,
): T =>
  Object.fromEntries(
    Object.entries(table).map(([key, draw]) => [key, painted(nameOf(key), draw)]),
  ) as T

const Glyph = ({ children, view = 48 }: { children: ComponentChildren; view?: number }) => (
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

/** 스킬은 움직임을 그린다. 장비의 그림은 물건의 옆모습이라 서로 갈린다 */
export const NEW_SKILL_GLYPHS: Readonly<
  Record<LearnedSkillId | Extract<SkillId, 'skill.runnerHook' | 'skill.echoStake'>, Draw>
> = {
  // 갈고리와 곧은 사슬
  'skill.runnerHook': () => (
    <Glyph>
      <path d="M3 24 L10 24 M14 24 L21 24" stroke-width="5" />
      <path d="M24 24 L34 24 M30 8 L42 14 L44 28 L34 38 L24 36" />
      <path d="M24 36 L31 31 M24 36 L31 43" />
    </Glyph>
  ),
  // 땅에 박힌 말뚝과 양옆의 호
  'skill.echoStake': () => (
    <Glyph>
      <path d="M19 5 L29 5 L29 30 L24 42 L19 30 Z" />
      <path d="M12 14 A14 14 0 0 0 12 34 M36 14 A14 14 0 0 1 36 34" />
      <path d="M5 9 A22 22 0 0 0 5 39 M43 9 A22 22 0 0 1 43 39" stroke-width="2" />
    </Glyph>
  ),
  // 앞세운 메와 뒤로 끌린 자국
  'skill.hammerRush': () => (
    <Glyph>
      <path d="M28 8 L42 8 L42 40 L28 40 Z" />
      <path d="M28 24 L14 24" stroke-width="5" />
      <path d="M3 13 L20 13 M3 35 L20 35 M3 24 L8 24" />
    </Glyph>
  ),
  // 쇠에 박히는 못
  'skill.pinNail': () => (
    <Glyph>
      <path d="M12 5 L36 5" stroke-width="5" />
      <path d="M20 8 L20 26 L24 38 L28 26 L28 8" />
      <path d="M4 32 L15 32 L11 43 M44 32 L33 32 L37 43" />
    </Glyph>
  ),
  // 바가지에서 쏟아진 쇳물
  'skill.slagThrow': () => (
    <Glyph>
      <path d="M4 8 L22 4 L26 14 L12 20 Z M4 8 L2 4" />
      <path d="M26 14 C36 14 38 22 37 30" />
      <path d="M14 38 L24 33 L42 33 L46 38 L40 44 L18 44 Z" fill="currentColor" stroke="none" />
    </Glyph>
  ),
  // 둘레로 튀는 물
  'skill.quenchSplash': () => (
    <Glyph>
      <path d="M12 32 L16 43 L32 43 L36 32 Z" />
      <path d="M24 28 L24 16 M16 28 L10 18 M32 28 L38 18" />
      <path
        d="M24 3 L28 10 L24 13 L20 10 Z M5 7 L10 12 L7 16 L3 13 Z M43 7 L38 12 L41 16 L45 13 Z"
        fill="currentColor"
        stroke="none"
      />
    </Glyph>
  ),
  'skill.emberCloak': () => (
    <Glyph>
      <path d="M24 14 L32 24 L24 34 L16 24 Z" />
      <path
        d="M24 2 L28 7 L24 11 L20 7 Z M24 37 L28 41 L24 46 L20 41 Z M7 19 L12 24 L7 29 L2 24 Z M41 19 L46 24 L41 29 L36 24 Z"
        fill="currentColor"
        stroke="none"
      />
    </Glyph>
  ),
  // 물결 위에 더한 표
  'skill.addedTemper': () => (
    <Glyph>
      <path d="M3 26 Q10 17 17 26 T31 26 T45 26 M3 39 Q10 30 17 39 T31 39 T45 39" />
      <path d="M24 3 L24 17 M17 10 L31 10" stroke-width="4" />
    </Glyph>
  ),
}

/** 방울의 윤곽은 계열을 따른다(icons.tsx). 달굼은 아래가 벌어졌고, 담금은 추가 나왔고, 뜨임은 둘이 겹쳤다 */
export const NEW_RATTLE_GLYPHS: Readonly<Partial<Record<RattleId, Draw>>> = {
  // 벌어진 종 안에 남은 불씨
  'rattle.emberIron': () => (
    <Glyph view={96}>
      <path d="M40 16 A8 8 0 1 1 56 16 L56 20 L40 20 Z" />
      <path d="M36 20 L60 20 L66 34 L68 56 L86 76 L10 76 L28 56 L30 34 Z" />
      <path d="M48 32 L58 48 L48 64 L38 48 Z" fill="currentColor" stroke="none" />
      <path d="M30 86 L66 86" stroke-width="5" />
    </Glyph>
  ),
  // 벌어진 종과 되돌아 나가는 호
  'rattle.counterRing': () => (
    <Glyph view={96}>
      <path d="M40 14 A8 8 0 1 1 56 14 L56 18 L40 18 Z" />
      <path d="M38 18 L58 18 L62 32 L64 50 L76 66 L20 66 L32 50 L34 32 Z" />
      <path d="M18 78 Q48 92 78 78 M8 60 L18 78 L30 72" />
    </Glyph>
  ),
  // 추가 나온 종에 금이 간 첫 울림
  'rattle.firstCry': () => (
    <Glyph view={96}>
      <path d="M40 14 A8 8 0 1 1 56 14 L56 18 L40 18 Z" />
      <path d="M34 18 L62 18 L70 32 L72 58 L24 58 L26 32 Z" />
      <path d="M50 18 L44 32 L54 42 L48 58" stroke-width="2" />
      <path d="M48 62 L55 71 L48 80 L41 71 Z" fill="currentColor" />
      <path d="M12 66 L4 74 M84 66 L92 74 M22 80 L16 90 M74 80 L80 90" />
    </Glyph>
  ),
  // 추 대신 길게 늘어진 사슬
  'rattle.farChain': () => (
    <Glyph view={96}>
      <path d="M40 10 A8 8 0 1 1 56 10 L56 14 L40 14 Z" />
      <path d="M34 14 L62 14 L70 26 L72 46 L24 46 L26 26 Z" />
      <path d="M44 50 L52 50 L52 62 L44 62 Z M44 66 L52 66 L52 78 L44 78 Z" />
      <path d="M38 82 L58 82 L48 94 Z" fill="currentColor" stroke="none" />
    </Glyph>
  ),
  // 겹친 두 종이 서로 거꾸로 달렸다
  'rattle.reverseQuench': () => (
    <Glyph view={96}>
      <path d="M18 10 L38 10 L44 24 L48 50 L8 50 L12 24 Z" />
      <path d="M58 86 L78 86 L84 72 L88 46 L54 46 L56 72 Z" />
      <path d="M28 54 L28 64 M68 42 L68 32" stroke-width="5" />
    </Glyph>
  ),
  // 종 두 겹 아래에 매단 숫돌
  'rattle.oldTemperStone': () => (
    <Glyph view={96}>
      <path d="M28 8 L56 8 L64 22 L66 42 L18 42 L20 22 Z" />
      <path d="M66 22 L74 26 L80 50 L40 50" />
      <path d="M48 50 L48 60" />
      <path d="M20 62 L76 62 L84 72 L76 88 L20 88 L12 78 Z" />
      <path d="M28 74 L62 74" stroke-width="2" />
    </Glyph>
  ),
}
