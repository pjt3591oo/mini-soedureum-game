// 장비와 못골의 그림. 칠한 그림(tools/art/icons)이 있으면 그것을, 없으면 선으로 그린 기호를 보인다.
import type { ComponentChildren } from 'preact'
import { UNIQUES } from '../data/uniques.ts'
import type { GearSlotId } from '../shared/growthIds.ts'
import { DEFAULT_JOB } from '../shared/jobs.ts'
import { Art, artOf } from './art.tsx'
import type { GearItem } from './gear.ts'
import { HEAD_GLYPHS } from './icons.tsx'
import { headArt, jobNow } from './jobs.tsx'

const Glyph = ({ children, view = 48 }: { children: ComponentChildren; view?: number }) => (
  <svg
    class="glyph"
    viewBox={`0 0 ${view} ${view}`}
    fill="none"
    stroke="currentColor"
    stroke-width="3"
    aria-hidden="true"
  >
    {children}
  </svg>
)

const SLOT_GLYPHS: Readonly<Record<Exclude<GearSlotId, 'slot.head'>, () => ComponentChildren>> = {
  // 목에 거는 끈, 허리끈, 가운데 주머니
  'slot.apron': () => (
    <Glyph view={96}>
      <path d="M34 26 L34 14 L40 8 L56 8 L62 14 L62 26" />
      <path d="M32 26 L64 26 L68 46 L80 52 L80 84 L74 90 L22 90 L16 84 L16 52 L28 46 Z" />
      <path d="M16 52 L4 60 M80 52 L92 60" />
      <path d="M36 60 L60 60 L60 76 L36 76 Z" stroke-width="2" />
    </Glyph>
  ),
  // 목이 긴 장갑과 그 앞의 집게
  'slot.tongGloves': () => (
    <Glyph view={96}>
      <path d="M22 90 L22 58 L10 46 L16 38 L28 46 L28 16 L36 12 L44 16 L44 12 L52 8 L60 12 L60 58 L56 64 L56 90 Z" />
      <path d="M44 16 L44 40 M22 74 L56 74" stroke-width="2" />
      <path d="M70 90 L70 44 L84 26 L78 10 M84 90 L84 44 L70 26 L76 10" />
    </Glyph>
  ),
  // 얼굴이 드러난 두건. 어깨까지 덮는 자락과 턱끈
  'slot.hood': () => (
    <Glyph view={96}>
      <path d="M48 6 C28 7 20 24 22 50 L10 80 L30 90 L48 82 L66 90 L86 80 L74 50 C76 24 68 7 48 6 Z" />
      <path d="M48 24 C36 25 33 38 35 54 L48 64 L61 54 C63 38 60 25 48 24 Z" />
      <path d="M22 50 L35 54 M74 50 L61 54 M48 64 L42 74 M48 64 L54 74" stroke-width="2" />
    </Glyph>
  ),
  // 목을 죔쇠로 조이고 코에 쇠를 덧댄 장화 한 짝
  'slot.boots': () => (
    <Glyph view={96}>
      <path d="M26 8 L58 8 L56 46 L78 56 Q88 62 88 76 L22 76 L26 46 Z" />
      <path d="M18 76 L90 76 L90 87 L56 87 L56 82 L46 82 L46 87 L18 87 Z" />
      <path d="M26 20 L58 20 M26 46 L56 46 M70 53 Q62 62 66 76" stroke-width="2" />
      <path d="M24 28 L40 28 L40 40 L24 40 Z M40 34 L58 34" stroke-width="2" />
    </Glyph>
  ),
  // 죔쇠를 채운 띠에 주머니와 작은 집게를 걸었다
  'slot.belt': () => (
    <Glyph view={96}>
      <path d="M36 22 L4 14 L4 32 L36 40 M60 22 L92 14 L92 32 L60 40" />
      <path d="M36 14 L60 14 L60 48 L36 48 Z M36 31 L52 31" />
      <path d="M8 40 L32 46 L32 78 L20 86 L8 78 Z M8 54 L20 62 L32 58" />
      <path d="M68 46 L82 68 L76 88 M82 42 L68 68 L74 88" />
    </Glyph>
  ),
  // 자루를 쥐고 누르는 쇠도장과 그 밑에 찍힌 자국
  'slot.seal': () => (
    <Glyph view={96}>
      <path d="M40 22 A11 11 0 1 1 56 22 L53 40 L72 46 L72 60 L24 60 L24 46 L43 40 Z" />
      <path d="M24 53 L72 53" stroke-width="2" />
      <path d="M12 70 L84 70 L84 90 L12 90 Z" stroke-width="2" stroke-dasharray="7 5" />
      <path d="M34 80 L62 80 M48 75 L48 85" stroke-width="4" />
    </Glyph>
  ),
  // 끈에 꿰어 목에 거는 나무패. 이름을 세 획으로 새겼다
  'slot.nameTag': () => (
    <Glyph view={96}>
      <path d="M30 34 L40 24 L56 24 L66 34 L66 90 L30 90 Z" />
      <path d="M48 36 C30 22 30 6 48 5 C66 6 66 22 48 36" stroke-width="2" />
      <path d="M40 48 L56 48 M48 48 L48 80 M40 64 L56 64 M40 80 L56 80" />
    </Glyph>
  ),
}

/** 크기와 자리는 기호가 쓰던 `.glyph`의 규칙을 그대로 따른다 */
const Drawn = ({ id, children }: { id: string; children: ComponentChildren }) =>
  artOf(id) ? <Art id={id} class="glyph" /> : children

/** 이름쇠는 저마다의 그림이고, 나머지는 부위와 등급의 그림이다 */
export const GearGlyph = ({ item }: { item: GearItem }) => {
  const { slot, head = 'head.pick', tier, unique, set } = item
  // 이름을 아직 모르는 이름쇠는 담금강의 그림을 빌린다
  const grade = tier === 'named' ? 'quenchSteel' : tier
  const plain = slot === 'slot.head' ? headArt(head, grade) : `${slot}.${grade}`
  const piece = set && `${set}.${slot === 'slot.head' ? head : slot}`
  // 주인이 없는 이름쇠 무기의 그림은 메다. 다른 직업은 제 무기의 그림을 쓴다. 직업의 것은 누가 봐도 제 그림이다
  const owned = unique !== undefined && UNIQUES[unique].job !== undefined
  const isOwn = slot !== 'slot.head' || owned || jobNow.value === DEFAULT_JOB
  return (
    <Drawn id={unique && isOwn && artOf(unique) ? unique : piece && artOf(piece) ? piece : plain}>
      {slot === 'slot.head' ? HEAD_GLYPHS[head]() : SLOT_GLYPHS[slot]()}
    </Drawn>
  )
}

/** 깨진 쇠의 조각 둘 */
export const ScrapGlyph = () => (
  <Drawn id="scrap">
    <Glyph>
      <path d="M6 30 L14 12 L28 8 L32 22 L20 36 Z" />
      <path d="M28 40 L36 26 L44 32 L40 42 Z" />
    </Glyph>
  </Drawn>
)

export const BellGlyph = () => (
  <Drawn id="bell">
    <Glyph view={96}>
      <path d="M40 14 A8 8 0 1 1 56 14 L56 18 L40 18 Z" />
      <path d="M34 18 L62 18 L70 34 L74 62 L84 76 L12 76 L22 62 L26 34 Z" />
      <path d="M22 62 L74 62" stroke-width="2" />
      <path d="M42 76 L42 86 L54 86 L54 76" />
    </Glyph>
  </Drawn>
)

/** 받침에 박힌 쐐기. 넓은 머리와 좁은 끝, 받침의 두 턱 */
export const WedgeGlyph = () => (
  <Drawn id="wedge">
    <Glyph view={96}>
      <path d="M30 10 L66 10 L62 22 L54 78 L42 78 L34 22 Z" />
      <path d="M34 22 L62 22" stroke-width="2" />
      <path d="M48 32 L48 62" stroke-width="2" />
      <path d="M8 54 L30 54 L36 88 L8 88 Z M88 54 L66 54 L60 88 L88 88 Z" />
    </Glyph>
  </Drawn>
)

/** 닫힌 고리와 네모 몸통(04의 8.6절) */
export const LockGlyph = () => (
  <Drawn id="lock">
    <Glyph>
      <path d="M14 22 L14 14 L20 7 L28 7 L34 14 L34 22" />
      <path d="M8 22 L40 22 L40 42 L8 42 Z" />
    </Glyph>
  </Drawn>
)

/** 오르고 내림. 색이 아니라 뾰족한 쪽과 속이 찬 것으로 구별한다 */
export const ChangeGlyph = ({ up }: { up: boolean }) => (
  <svg class="change" viewBox="0 0 12 12" aria-hidden="true">
    {up ? (
      <path d="M6 1 L11.5 11 L0.5 11 Z" fill="currentColor" />
    ) : (
      <path d="M6 10 L1.6 2 L10.4 2 Z" fill="none" stroke="currentColor" stroke-width="1.6" />
    )}
  </svg>
)
