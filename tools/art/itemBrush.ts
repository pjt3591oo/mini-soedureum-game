// 물건 그림이 함께 쓰는 붓. paint.ts의 덩어리 위에 면의 그늘, 바느질, 리벳, 닳은 자리를 얹는다.
import { form, type Icon, move, type SkinId } from './paint.ts'

let made = 0
/** 덩어리 안에만 칠한다. 같은 조각을 두 번 놓으려면 두 번 그린다. 잘라 내는 틀의 이름이 겹치면 안 된다 */
export function within(path: string, body: string): string {
  if (!body) return ''
  made += 1
  return `<defs><clipPath id="in${made}"><path d="${path}" clip-rule="evenodd"/></clipPath></defs><g clip-path="url(#in${made})">${body}</g>`
}
export const soft = (path: string, width: number, color: string, power: number, blur = 3) =>
  `<g style="filter:blur(${blur}px)" opacity="${power}"><path d="${path}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/></g>`
/** 번진 면 */
export const wash = (path: string, color: string, power: number, blur = 6) =>
  `<g style="filter:blur(${blur}px)" opacity="${power}"><path d="${path}" fill="${color}"/></g>`
export const dark = (path: string, width: number, power = 0.6, blur = 3) =>
  soft(path, width, '#050304', power, blur)
export const lit = (path: string, width: number, power = 0.5, blur = 2) =>
  soft(path, width, '#fff1d8', power, blur)
/** 접힌 골. 어두운 골 옆에 밝은 등이 선다 */
export const fold = (path: string, width = 8, power = 0.6) =>
  dark(path, width, power, 2.6) +
  move(lit(path, width * 0.5, power * 0.55, 1.8), { x: -width * 0.75, y: -1 })
export const solid = (path: string, id: SkinId, depth: 0 | 1 | 2, inner = '') =>
  form(path, id, depth) + within(path, inner)
export const circ = (x: number, y: number, r: number, ry = r) =>
  `M${x - r} ${y}a${r} ${ry} 0 1 0 ${r * 2} 0a${r} ${ry} 0 1 0 ${-r * 2} 0Z`
export const rivets = (id: SkinId, r: number, ...at: (readonly [number, number])[]) =>
  at.map(([x, y]) => form(circ(x, y, r), id, 0)).join('')
export const stitch = (path: string, color = '#e3c08c', width = 3) =>
  `<g fill="none" stroke-linecap="round"><path d="${path}" stroke="#0a0605" stroke-opacity=".7" stroke-width="${width + 2.4}" stroke-dasharray="7 7"/><path d="${path}" stroke="${color}" stroke-width="${width}" stroke-dasharray="7 7"/></g>`
/** 그림자가 고인 구멍 */
export const hole = (path: string, color = '#050507') => `<path d="${path}" fill="${color}"/>`
/** 가는 긁힘 */
export const scratch = (path: string, power = 0.55) =>
  `<path d="${path}" fill="none" stroke="#fff4e0" stroke-opacity="${power}" stroke-width="1.8" stroke-linecap="round"/>`
/** 왼쪽을 그려 오른쪽에 비춘다 */
export const twice = (draw: Icon) => draw() + move(draw(), { flip: true })

/** 등급이 고르는 재질. `at`은 0에서 3까지 오르고, 덧댄 쇠와 새김이 이를 따른다 */
export interface Grade {
  at: 0 | 1 | 2 | 3
  main: SkinId
  trim: SkinId
  strap: SkinId
  cloth: SkinId
  wood: SkinId
}
export const GRADES = {
  blackIron: {
    at: 0,
    main: 'darkIron',
    trim: 'darkIron',
    strap: 'darkLeather',
    cloth: 'cloth',
    wood: 'wood',
  },
  redCopper: {
    at: 1,
    main: 'iron',
    trim: 'copper',
    strap: 'leather',
    cloth: 'leather',
    wood: 'wood',
  },
  brass: { at: 2, main: 'steel', trim: 'brass', strap: 'redLeather', cloth: 'hide', wood: 'wood' },
  quenchSteel: {
    at: 3,
    main: 'blueSteel',
    trim: 'steel',
    strap: 'blueLeather',
    cloth: 'blueLeather',
    wood: 'darkLeather',
  },
} as const satisfies Record<string, Grade>
/** 등급 넷의 그림 */
export const graded = (name: string, draw: (grade: Grade) => string): Record<string, Icon> =>
  Object.fromEntries(
    Object.entries(GRADES).map(([tier, grade]) => [
      `${name}.${tier}`,
      // 흑철은 바탕도 칸도 어둡다. 윤곽이 묻히지 않을 만큼 밝힌다
      () =>
        grade.at === 0 ? `<g style="filter:brightness(1.28)">${draw(grade)}</g>` : draw(grade),
    ]),
  )
