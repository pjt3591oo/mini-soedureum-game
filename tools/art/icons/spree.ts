// 몰아치기의 단 그림. 단이 오를수록 모루 위에 메가 늘고 쇳바람이 감긴다. 불길은 그리지 않는다.
import { carve, type Icons, move, sparks, thing } from '../paint.ts'
import { anvil, arc, hammer, rivet, veil } from './skills.ts'

const base = move(anvil('iron'), { y: 58, scale: 0.86 })
const left = move(hammer(), { x: -18, y: -22, turn: -14, scale: 0.7 })
const right = move(hammer(), { x: 18, y: -22, turn: 14, scale: 0.7, flip: true })
/** 메를 따라 감긴 바람. 식은 쇠의 잿빛이다 */
const wind = (reach: number, from: number, to: number, wide: number) =>
  veil(arc([128, 118], reach, from, to, wide), '#c9d3df', 0.62)

export const icons: Icons = {
  'spree.0': () => thing(move(anvil('iron'), { y: 6 })),
  'spree.1': () => thing(base + right + sparks([128, 122], 60, 7, 'straw', 3)),
  'spree.2': () => thing(base + left + right + sparks([128, 118], 76, 11, 'straw', 5)),
  'spree.3': () =>
    thing(
      wind(108, 186, 300, 13) +
        wind(108, 6, 118, 13) +
        base +
        left +
        right +
        sparks([128, 118], 92, 15, 'straw', 7),
    ),
  'spree.4': () =>
    thing(
      wind(112, 150, 322, 17) +
        wind(112, -30, 142, 17) +
        wind(88, 200, 340, 8) +
        move(anvil('brass'), { y: 58, scale: 0.86 }) +
        carve('M96 192H160', 3) +
        left +
        right +
        rivet([128, 236], 7) +
        sparks([128, 112], 108, 20, 'white', 9),
    ),
}
