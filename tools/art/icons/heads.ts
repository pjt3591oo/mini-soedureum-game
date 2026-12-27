// 메머리 셋과 등급 넷. 자루까지 온전한 메로 그린다.
import {
  circ,
  dark,
  type Grade,
  graded,
  lit,
  rivets,
  scratch,
  solid,
  within,
} from '../itemBrush.ts'
import {
  beam,
  burn,
  carve,
  cord,
  form,
  halo,
  type Icons,
  move,
  type SkinId,
  thing,
} from '../paint.ts'

/** 곧게 선 자루. 감은 가죽과 끝쇠까지 */
export function haft(
  { wood, strap, trim }: { wood: SkinId; strap: SkinId; trim: SkinId },
  { x = 128, top = 100, end = 236, width = 18 } = {},
): string {
  const wrap = end - 72
  let winds = ''
  for (let y = wrap + 8; y < end - 14; y += 13)
    winds += `M${x - width * 0.62} ${y + 5}L${x + width * 0.62} ${y - 4}`
  const half = width * 0.86
  return (
    cord(`M${x} ${top}V${end - 8}`, width, wood, 1) +
    scratch(`M${x - 3} ${top + 6}V${wrap - 6}`, 0.35) +
    cord(`M${x} ${wrap + 4}V${end - 16}`, width * 1.36, strap, 1) +
    carve(winds, 3) +
    form(`M${x - half} ${wrap - 6}H${x + half}V${wrap + 5}H${x - half}Z`, trim, 0) +
    form(
      `M${x - half} ${end - 14}H${x + half}L${x + half * 1.2} ${end}L${x + half * 0.5} ${end + 9}H${x - half * 0.5}L${x - half * 1.2} ${end}Z`,
      trim,
      1,
    )
  )
}

const BROAD = 'M50 44L90 37H166L206 44V106L166 114H90L50 106Z'
function broad(grade: Grade) {
  const { at, main, trim } = grade
  const face = 'M54 34L34 29Q24 52 25 75Q24 99 34 122L54 117Q60 76 54 34Z'
  const collar =
    at < 2
      ? 'M106 30H150L154 38V114L150 122H106L102 114V38Z'
      : 'M98 26L128 17L158 26L164 40V112L156 124L128 133L100 124L92 112V40Z'
  return thing(
    move(
      haft(grade, { top: 104, end: 240, width: 20 }) +
        solid(
          BROAD,
          main,
          2,
          dark('M50 104L90 112H166L206 104', 22, 0.6, 7) +
            lit('M56 52L92 46H164L200 52', 7, 0.55, 3) +
            (at === 0 ? scratch('M66 60l16 9M178 88l14-10M72 90l9 4') : ''),
        ) +
        form(face, main, 1) +
        move(form(face, main, 1), { flip: true }) +
        (at > 0
          ? form('M66 40L78 38V113L66 110Z', trim, 0) + form('M178 38L190 40V110L178 113Z', trim, 0)
          : '') +
        form(collar, trim, 1) +
        (at === 0 ? carve('M112 52L144 100M144 52L112 100', 4) : '') +
        (at === 1
          ? rivets('iron', 6, [116, 48], [140, 48], [116, 104], [140, 104]) +
            carve('M116 76H140', 5)
          : '') +
        (at === 2
          ? carve('M128 38L146 75L128 112L110 75ZM128 56V94', 4) +
            rivets('gold', 4.5, [102, 44], [154, 44], [102, 107], [154, 107])
          : '') +
        (at === 3
          ? within(
              BROAD,
              beam('M52 88Q60 76 68 88T84 88M172 88Q180 76 188 88T204 88', 4, 'frost'),
            ) +
            beam('M128 36L148 75L128 114L108 75Z', 5, 'frost') +
            burn('M128 62L136 75L128 88L120 75Z', 'white')
          : '') +
        (at === 2
          ? halo([224, 75], 40, 'ember', 0.7) +
            burn('M222 40Q229 58 228 75Q229 92 222 110L215 106Q219 76 215 44Z', 'ember')
          : '') +
        (at === 3
          ? burn('M224 36Q231 58 230 75Q231 94 224 114L218 108Q222 76 218 42Z', 'frost')
          : ''),
      { turn: 40, x: -15, y: 10, scale: 0.92 },
    ),
  )
}

function pick(grade: Grade) {
  const { at, main, trim } = grade
  const beak = 'M128 40Q78 40 46 62Q24 78 8 112Q42 92 74 92Q100 92 128 100Z'
  const butt = 'M124 42H180L186 36H214L220 46V96L214 106H186L180 100H124Z'
  return thing(
    move(
      haft(grade, { top: 92, end: 242, width: 17 }) +
        solid(
          beak,
          main,
          1,
          dark('M16 112Q44 90 76 91Q100 91 130 100', 18, 0.65, 6) +
            lit('M26 86Q56 50 124 48', 6, 0.75, 2.4),
        ) +
        solid(butt, main, 1, dark('M124 100H220', 16, 0.55, 6)) +
        carve('M186 40V102', 3) +
        (at === 0 ? scratch('M60 74l18-8M196 58l12 8M58 84l10-3') : '') +
        (at > 0 ? form('M74 50L88 45V92L74 92Z', trim, 0) : '') +
        form(
          at < 2 ? 'M104 32H150V108H104Z' : 'M100 28L127 16L154 28V108L127 122L100 108Z',
          trim,
          1,
        ) +
        (at === 0 ? carve('M112 70H142', 5) : '') +
        (at === 1 ? rivets('iron', 6, [115, 46], [139, 46], [115, 94], [139, 94]) : '') +
        (at === 2
          ? carve('M127 38V102M112 54L127 68L142 54M112 76L127 90L142 76', 4) +
            form('M192 30H208V112H192Z', trim, 0)
          : '') +
        (at === 3
          ? beam('M96 80Q74 74 56 84T22 102', 4, 'frost') +
            beam('M127 36V104M112 56L127 70L142 56', 4.5, 'frost') +
            form('M180 34L198 14L206 36ZM180 108L198 128L206 106Z', trim, 0)
          : '') +
        (at === 2
          ? halo([24, 100], 44, 'ember', 0.8) +
            burn('M8 112Q22 84 42 68L48 80Q30 92 8 112Z', 'ember')
          : '') +
        (at === 3 ? burn('M4 116Q18 88 36 74L42 82Q26 94 4 116Z', 'frost') : ''),
      { turn: 38, x: -2, y: 6, scale: 0.97 },
    ),
  )
}

/** 작은 메 하나. 쌍메는 둘을 엇건다 */
function small(grade: Grade, front: boolean) {
  const { at, main, trim } = grade
  const head = 'M72 50L90 40H166L184 50V84L166 94H90L72 84Z'
  return (
    haft(grade, { top: 78, end: 238, width: 15 }) +
    solid(head, main, 1, dark('M72 90H184', 14, 0.55, 5) + lit('M80 52H176', 5, 0.55, 2)) +
    form('M74 40L62 34Q56 50 57 67Q56 84 62 100L74 94Z', at === 1 ? trim : main, 0) +
    form('M182 40L194 34Q200 50 199 67Q200 84 194 100L182 94Z', at === 1 ? trim : main, 0) +
    form(at < 2 ? 'M112 34H144V102H112Z' : 'M108 32L128 22L148 32V102L128 112L108 102Z', trim, 1) +
    (at === 0 ? carve('M120 58H136M120 76H136', 4) : '') +
    (at === 1 ? rivets('iron', 5, [128, 50], [128, 84]) : '') +
    (at === 2
      ? carve('M128 42L138 67L128 92L118 67Z', 4) +
        (front ? halo([194, 67], 30, 'ember', 0.8) : '') +
        burn('M193 44Q198 67 193 90L187 86Q190 67 187 48Z', 'ember')
      : '') +
    (at === 3
      ? beam('M128 40V94M118 54L128 64L138 54', 4, 'frost') +
        burn('M194 38Q200 67 194 96L188 90Q192 67 188 44Z', 'frost') +
        burn('M62 38Q56 67 62 96L68 90Q64 67 68 44Z', 'frost')
      : '')
  )
}
const twin = (grade: Grade) =>
  thing(
    move(small(grade, false), { turn: -36, x: -24, y: 12, scale: 0.84 }) +
      `<g style="filter:blur(5px)" opacity=".6"><path d="M84 206L190 70" stroke="#000" stroke-width="26"/></g>` +
      move(small(grade, true), { turn: 36, x: 24, y: 12, scale: 0.84 }) +
      (grade.at > 0 ? form(circ(128, 172, 12), grade.trim, 1) + carve('M122 172H134', 4) : ''),
  )

export const icons: Icons = {
  ...graded('head.broad', broad),
  ...graded('head.pick', pick),
  ...graded('head.twin', twin),
}
