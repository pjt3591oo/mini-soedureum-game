// 여섯 스테이지의 표식. 검은 바탕에 칠한 그림이다. 찬 빛은 왼쪽 위에서, 잉걸의 빛은 오른쪽 아래에서 든다.
import type { ComponentChildren } from 'preact'
import type { StageId } from '../../shared/stages.ts'

/** 물방아 바퀴와 못물 */
const POND = (
  <>
    <path d="M8 66 Q28 58 48 65 T90 62 L84 82 Q48 92 14 80 Z" fill="url(#sg-water)" />
    <path d="M52 20 L84 32 L80 70 L56 70 Z" fill="url(#sg-dark)" />
    <path d="M48 22 L70 8 L90 32 L84 36 L70 18 L52 28 Z" fill="url(#sg-wood)" />
    <circle cx="40" cy="46" r="25" fill="none" stroke="url(#sg-wood)" stroke-width="7" />
    <path
      d="M40 21 V71 M15 46 H65 M22 28 L58 64 M58 28 L22 64"
      stroke="url(#sg-wood)"
      stroke-width="4.5"
    />
    <path
      d="M40 14 V22 M40 70 V78 M8 46 H16 M64 46 H72 M17 23 L23 29 M57 63 L63 69 M63 23 L57 29 M23 63 L17 69"
      stroke="#4a3a28"
      stroke-width="8"
    />
    <circle cx="40" cy="46" r="6" fill="url(#sg-iron)" />
    <path d="M20 31 Q28 20 41 19" stroke="#e6dcc0" stroke-width="2" fill="none" opacity=".75" />
    <path
      d="M14 73 Q30 67 46 73 M52 78 Q66 72 80 75"
      stroke="#b9d3cf"
      stroke-width="2"
      fill="none"
      opacity=".7"
    />
    <path d="M72 46 h6 v9 h-6 Z" fill="#ffb05a" />
  </>
)
/** 타다 남은 줄기 셋과 밑동의 잉걸 */
const CHAR_WOOD = (
  <>
    <path d="M8 80 Q30 70 50 76 T90 78 L82 88 H14 Z" fill="url(#sg-ash)" />
    <path d="M18 80 L22 38 L15 24 L25 32 L29 14 L32 40 L30 80 Z" fill="url(#sg-dark)" />
    <path d="M70 80 L68 44 L78 26 L73 28 L70 14 L64 36 L58 80 Z" fill="url(#sg-dark)" />
    <path
      d="M38 82 L42 46 L30 30 L43 37 L45 8 L52 34 L66 22 L55 45 L60 82 Z"
      fill="url(#sg-char)"
    />
    <path d="M44 72 L47 50 L50 62 L53 46 L55 74 Z" fill="url(#sg-ember)" />
    <path
      d="M42 46 L45 12 M23 76 L25 40"
      stroke="#c9c4b8"
      stroke-width="1.8"
      opacity=".7"
      fill="none"
    />
    <path d="M36 82 Q48 74 62 82 Z" fill="url(#sg-ember)" />
    <circle cx="66" cy="54" r="1.8" fill="#ffb35c" />
    <circle cx="34" cy="60" r="1.4" fill="#ff8f3a" />
    <circle cx="60" cy="38" r="1.3" fill="#ff8f3a" />
  </>
)
/** 굳은 찌끼 더미와 기운 굴뚝, 흘러내린 쇳물 */
const SLAG_FLAT = (
  <>
    <path d="M56 70 L60 14 L74 14 L80 70 Z" fill="url(#sg-rust)" />
    <path d="M57 14 H77 V21 H57 Z M58 38 H78 V43 H58 Z" fill="url(#sg-iron)" />
    <path d="M66 12 Q58 4 66 0 Q82 -2 88 8 Q78 4 74 12 Z" fill="#6c6458" opacity=".7" />
    <path d="M6 82 L18 54 L30 44 L44 50 L58 68 L70 62 L90 82 Z" fill="url(#sg-slag)" />
    <path d="M18 54 L30 44 L36 60 L24 70 Z" fill="#a58a62" opacity=".55" />
    <path d="M34 50 L42 60 L39 68 L50 74 L56 84 L40 84 L36 72 L30 62 Z" fill="url(#sg-ember)" />
    <path d="M62 18 L60 66" stroke="#d9b98c" stroke-width="2" opacity=".6" />
  </>
)
/** 바람 부는 두 봉우리와 눈 */
const COLD_RIDGE = (
  <>
    <path d="M4 82 L28 34 L36 42 L56 10 L76 46 L92 82 Z" fill="url(#sg-rock)" />
    <path d="M56 10 L48 24 L52 32 L46 40 L52 52 L44 82 H92 L76 46 Z" fill="#1d242c" opacity=".7" />
    <path d="M56 10 L42 32 L48 30 L46 40 L54 30 L58 38 L62 26 L70 34 Z" fill="url(#sg-snow)" />
    <path d="M28 34 L18 54 L25 49 L28 57 L33 46 L38 50 L36 42 Z" fill="url(#sg-snow)" />
    <path
      d="M4 60 Q22 52 36 60 T66 58 M20 72 Q40 64 58 71 T92 66"
      stroke="#cfdde6"
      stroke-width="2.2"
      fill="none"
      opacity=".55"
    />
    <path d="M70 70 h7 v8 h-7 Z" fill="#ffb05a" />
  </>
)
/** 아래로 꺼진 계단과 등 하나 */
const SUNKEN_STREET = (
  <>
    <path
      d="M12 84 V34 Q14 10 46 8 Q78 10 82 34 V84 H70 V38 Q68 22 46 20 Q26 22 24 38 V84 Z"
      fill="url(#sg-stone)"
    />
    <path d="M24 84 V38 Q26 22 46 20 Q68 22 70 38 V84 Z" fill="#07090c" />
    <path d="M24 84 H70 V76 H24 Z" fill="url(#sg-step)" />
    <path d="M28 74 H66 V67 H28 Z" fill="url(#sg-step)" opacity=".8" />
    <path d="M32 65 H62 V59 H32 Z" fill="url(#sg-step)" opacity=".6" />
    <path d="M36 57 H58 V52 H36 Z" fill="url(#sg-step)" opacity=".4" />
    <circle cx="47" cy="40" r="17" fill="url(#sg-glow)" />
    <path d="M47 20 V30" stroke="#6d6457" stroke-width="2" />
    <path d="M41 32 L47 28 L53 32 L51 46 H43 Z" fill="url(#sg-iron)" />
    <path d="M44 34 H50 L49 44 H45 Z" fill="#ffc879" />
    <path d="M15 40 Q17 16 45 11" stroke="#d5dde2" stroke-width="2" fill="none" opacity=".6" />
  </>
)
/** 도가니의 불 위에 매달린 큰 종 */
const GREAT_FOUNDRY = (
  <>
    <path d="M10 14 H86 V22 H10 Z" fill="url(#sg-iron)" />
    <path d="M14 22 H22 V84 H14 Z M74 22 H82 V84 H74 Z" fill="url(#sg-dark)" />
    <path d="M42 20 H54 V32 H42 Z" fill="url(#sg-iron)" />
    <ellipse cx="48" cy="82" rx="34" ry="8" fill="url(#sg-ember)" />
    <path
      d="M48 28 Q64 28 66 46 Q67 60 77 70 L74 76 H22 L19 70 Q29 60 30 46 Q32 28 48 28 Z"
      fill="url(#sg-brass)"
    />
    <path d="M31 50 H65 M25 65 H71" stroke="#2c1c0c" stroke-width="2.6" opacity=".8" />
    <path d="M36 42 Q38 32 47 31" stroke="#fff0c2" stroke-width="2.6" fill="none" opacity=".8" />
    <path d="M57 50 L53 57 L60 62 L56 71" stroke="#ff9a40" stroke-width="2" fill="none" />
    <path d="M42 76 H54 L51 84 H45 Z" fill="url(#sg-iron)" />
  </>
)

const ART: Readonly<Record<StageId, ComponentChildren>> = {
  'stage.pond': POND,
  'stage.charWood': CHAR_WOOD,
  'stage.slagFlat': SLAG_FLAT,
  'stage.coldRidge': COLD_RIDGE,
  'stage.sunkenStreet': SUNKEN_STREET,
  'stage.greatFoundry': GREAT_FOUNDRY,
}

/** [밝은 쪽, 가운데, 어두운 쪽] */
const PAINTS = {
  water: ['#8fb0ac', '#365358', '#101c20'],
  wood: ['#b89468', '#644a30', '#1e140c'],
  iron: ['#a4abb2', '#4c5259', '#14161a'],
  dark: ['#5c5b5a', '#2a2827', '#0b0a0a'],
  char: ['#7d7872', '#2b2725', '#0d0a09'],
  ash: ['#b9b3a8', '#68635c', '#26231f'],
  rust: ['#b78460', '#643f2a', '#1f120c'],
  slag: ['#93805f', '#4d3f2e', '#17110b'],
  ember: ['#ffd889', '#ff8a2e', '#93260a'],
  rock: ['#93a1ad', '#4a545e', '#171c22'],
  snow: ['#ffffff', '#c3d3de', '#7b93a6'],
  stone: ['#a5adb2', '#525a60', '#191d21'],
  step: ['#8e989e', '#444c52', '#1b2024'],
  brass: ['#f0cf86', '#96682a', '#2d1a08'],
} as const

/** 칠의 색과 붓 자국. 표식마다 똑같은 것을 들고 있어 이름이 겹쳐도 그림은 같다 */
const Paints = () => (
  <defs>
    {Object.entries(PAINTS).map(([name, [light, mid, dark]]) => (
      <linearGradient key={name} id={`sg-${name}`} x1=".1" y1="0" x2=".85" y2="1">
        <stop offset="0" stop-color={light} />
        <stop offset=".45" stop-color={mid} />
        <stop offset="1" stop-color={dark} />
      </linearGradient>
    ))}
    <radialGradient id="sg-glow">
      <stop offset="0" stop-color="#ffb45e" stop-opacity=".85" />
      <stop offset="1" stop-color="#ff7a1e" stop-opacity="0" />
    </radialGradient>
    <filter id="sg-brush" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="3" seed="7" result="n" />
      <feDisplacementMap in="SourceGraphic" in2="n" scale="4" result="rough" />
      <feColorMatrix
        in="n"
        values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.6 0 0 0 -.62"
        result="stain"
      />
      <feComposite in="stain" in2="rough" operator="in" result="onPaint" />
      <feMerge>
        <feMergeNode in="rough" />
        <feMergeNode in="onPaint" />
      </feMerge>
    </filter>
  </defs>
)

/** 이름 곁에 놓이는 그림이라 읽어 주지 않는다 */
export function StageGlyph({ id }: { id: StageId }) {
  return (
    <svg class="stage-glyph" viewBox="0 -4 96 96" fill="none" aria-hidden="true">
      <Paints />
      <g filter="url(#sg-brush)">{ART[id]}</g>
    </svg>
  )
}
