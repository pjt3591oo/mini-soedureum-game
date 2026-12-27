// 스킬의 갈래 일흔둘의 그림. 고르기 전에 무엇이 달라지는지 읽힌다.
// 어느 그림이나 같은 말을 쓴다: 놋쇠 앞치마를 두른 것이 나, 눈이 붉은 검은 덩이가 적, 빛나는 것이 스킬이 하는 일이다.
import {
  burn,
  carve,
  cord,
  flame,
  form,
  type HeatId,
  halo,
  type Icons,
  move,
  scene,
  sparks,
} from '../paint.ts'
import {
  arc,
  blaze,
  chain,
  crack,
  disc,
  drop,
  FORGE,
  floor,
  hammer,
  QUENCH,
  rays,
  STEEL,
  streak,
  TEMPER,
} from './skills.ts'

type Point = readonly [number, number]
type Tone = readonly [string, string]
const SOUND: Tone = ['#0f2c28', '#3f7f6e']
const each = <T>(list: readonly T[], draw: (one: T, i: number) => string) => list.map(draw).join('')

// ── 누구 ──
/** 나. 놋쇠 앞치마와 가죽 어깨, 어깨에 멘 메 */
const me = ([x, y]: Point, scale = 1, flip = false) =>
  move(
    cord('M150 176L196 92', 9, 'wood') +
      form('M172 74L212 92L200 116L160 98Z', 'steel', 1) +
      form(
        'M96 122C104 104 152 104 160 122L172 172L164 220H140L128 196L116 220H92L84 172Z',
        'leather',
        2,
      ) +
      form('M108 122H148L154 198H102Z', 'brass', 1) +
      form(disc([128, 84], 25), 'flesh', 1) +
      form('M102 82C100 52 156 52 154 82L146 72H110Z', 'darkLeather', 1),
    { x: x - 128, y: y - 214, scale: 0.62 * scale, flip },
  )
/** 적. 웅크린 검은 덩이와 붉은 눈 */
const foe = ([x, y]: Point, scale = 1, flip = false) =>
  halo([x, y - 58 * scale], 62 * scale, 'red', 0.55) +
  move(
    form(
      'M70 220C58 176 66 122 98 100L92 74L116 90H140L164 74L158 100C190 122 198 176 186 220H152L128 200L104 220Z',
      'coal',
      2,
    ) + burn('M102 122L122 130L104 136ZM154 122L134 130L152 136Z', 'red'),
    { x: x - 128, y: y - 214, scale: 0.6 * scale, flip },
  )
const foes = (scale: number, ...at: Point[]) => each(at, (one, i) => foe(one, scale, i % 2 === 1))

// ── 바닥에 누운 것과 표시 ──
const FLAT = 0.46
/** 바닥의 고리 */
const ring = (at: Point, r: number, wide: number, id: HeatId) =>
  burn(arc(at, r, 180, 361, wide * 0.8, FLAT) + arc(at, r, 0, 181, wide, FLAT), id)
/** 바닥의 웅덩이 */
const pool = ([x, y]: Point, r: number, id: HeatId) =>
  burn(disc([x, y], r, r * FLAT), id) + burn(disc([x, y], r * 0.6, r * 0.6 * FLAT), 'white')
/** 바닥의 부채. 각은 오른쪽이 0이다 */
const fan = ([x, y]: Point, r: number, from: number, to: number, id: HeatId, power = 0.5) => {
  const edge = Array.from({ length: 13 }, (_, i) => {
    const angle = ((from + ((to - from) * i) / 12) * Math.PI) / 180
    return `${(x + Math.cos(angle) * r).toFixed(1)} ${(y + Math.sin(angle) * r * FLAT * 1.4).toFixed(1)}`
  })
  return `<g opacity="${power}">${burn(`M${x} ${y}L${edge.join('L')}Z`, id)}</g>`
}
/** 가는 쪽을 가리키는 굵은 화살 */
const arrow = ([x1, y1]: Point, [x2, y2]: Point, wide: number, id: HeatId) => {
  const long = Math.hypot(x2 - x1, y2 - y1)
  const [ux, uy] = [(x2 - x1) / long, (y2 - y1) / long]
  const at = (along: number, side: number) =>
    `${(x1 + ux * along - uy * side).toFixed(1)} ${(y1 + uy * along + ux * side).toFixed(1)}`
  const neck = long - wide * 1.5
  return burn(
    `M${at(0, -wide * 0.2)}L${at(neck, -wide * 0.4)}L${at(neck, -wide)}L${at(long, 0)}L${at(neck, wide)}L${at(neck, wide * 0.4)}L${at(0, wide * 0.2)}Z`,
    id,
  )
}
/** 휘어 도는 화살. 돌아오거나 맴도는 것 */
const turnArrow = (at: Point, r: number, from: number, to: number, wide: number, id: HeatId) => {
  const end = (to * Math.PI) / 180
  const tip: Point = [at[0] + Math.cos(end) * r, at[1] + Math.sin(end) * r * FLAT]
  const lean = Math.sign(to - from)
  const [tx, ty] = [-Math.sin(end) * lean, Math.cos(end) * FLAT * lean]
  const long = Math.hypot(tx, ty)
  const [ux, uy] = [tx / long, ty / long]
  const head = wide * 1.5
  return burn(
    `${arc(at, r, from, to, wide, FLAT)}M${tip[0] + ux * head * 1.4} ${tip[1] + uy * head * 1.4}L${tip[0] - uy * head} ${tip[1] + ux * head}L${tip[0] + uy * head} ${tip[1] - ux * head}Z`,
    id,
  )
}
/** 시간. 찬 만큼이 이어지는 길이다 */
const dial = ([x, y]: Point, r: number, share: number, id: HeatId) =>
  form(disc([x, y], r), 'darkIron', 1) +
  burn(arc([x, y], r * 0.68, -90, -90 + 360 * share, r * 0.42), id) +
  cord(
    `M${x} ${y}L${x + Math.sin(share * Math.PI * 2) * r * 0.6} ${y - Math.cos(share * Math.PI * 2) * r * 0.6}`,
    r * 0.16,
    'steel',
  )
/** 더한다 */
const plus = ([x, y]: Point, r: number, id: HeatId) =>
  burn(
    `M${x - r * 0.3} ${y - r}h${r * 0.6}v${r * 0.7}h${r * 0.7}v${r * 0.6}h${-r * 0.7}v${r * 0.7}h${-r * 0.6}v${-r * 0.7}h${-r * 0.7}v${-r * 0.6}h${r * 0.7}Z`,
    id,
  )
const heart = ([x, y]: Point, scale: number) =>
  move(
    burn('M128 176L82 128C64 104 82 78 106 84L128 104L150 84C174 78 192 104 174 128Z', 'red') +
      burn('M96 102C104 92 116 98 118 106L108 118C98 118 92 110 96 102Z', 'white'),
    { x: x - 128, y: y - 128, scale },
  )
const shield = ([x, y]: Point, scale: number) =>
  move(
    form('M128 60L190 78V130C190 168 162 192 128 206C94 192 66 168 66 130V78Z', 'steel', 2) +
      carve('M128 74V190M80 116H176', 5),
    { x: x - 128, y: y - 128, scale },
  )

// ── 연장과 던지는 것 ──
/** 내리치는 메. 닿는 자리가 (x, y)다 */
const slam = ([x, y]: Point, scale = 0.5, turn = 158) =>
  move(hammer(), { x: x - 128 + 14, y: y - 128 - 62 * scale * 1.4, turn, scale })
const ball = ([x, y]: Point, r: number, tail: Point) =>
  flame(streak([x + tail[0], y + tail[1]], [x, y], r * 2), 'ember') +
  burn(disc([x, y], r * 0.7), 'white')
const spark = ([x, y]: Point, r = 10) =>
  halo([x, y], r * 3, 'ember') + burn(disc([x, y], r), 'white')
/** 날 하나. 끝이 오른쪽을 본다 */
const blade = ([x, y]: Point, turn: number, scale = 1) =>
  move(form('M60 128L96 112H172L212 128L172 144H96Z', 'steel', 1) + carve('M100 128H196', 4), {
    x: x - 128,
    y: y - 128,
    turn,
    scale: scale * 0.5,
  })
const nail = ([x, y]: Point, scale = 1) =>
  move(
    form('M112 84H144L138 180L128 214L118 180Z', 'steel', 1) +
      form('M92 62H164V88H92Z', 'steel', 1),
    { x: x - 128, y: y - 128 - 80 * scale * 0.7, scale: scale * 0.7 },
  )
const stake = ([x, y]: Point, scale = 1) =>
  move(
    form('M106 60H150L144 190L128 218L112 190Z', 'darkIron', 1) +
      form('M94 40H162V72H94Z', 'brass', 1) +
      burn('M120 90L128 80L136 90V140H120Z', 'spirit'),
    { x: x - 128, y: y - 128 - 84 * scale * 0.7, scale: scale * 0.7 },
  )
const weight = ([x, y]: Point, scale = 1) =>
  move(
    form('M96 88H160L186 128L160 172H96L70 128Z', 'iron', 2) +
      form('M112 70H144V92H112Z', 'brass', 0) +
      carve('M96 104V156M160 104V156', 5),
    { x: x - 128, y: y - 128, scale: 0.5 * scale },
  )
const boom = (at: Point, r: number, id: HeatId = 'ember', seed = 3) =>
  halo(at, r * 1.7, id) +
  burn(rays(at, r * 0.25, r, 11, r * 0.13, seed), id) +
  burn(disc(at, r * 0.32), 'white')
const splash = (at: Point, scale = 1) =>
  each(
    [
      [-34, -18, 9],
      [-16, -38, 11],
      [6, -50, 12],
      [26, -34, 10],
      [42, -14, 8],
    ] as const,
    ([dx, dy, r]) => form(drop([at[0] + dx * scale, at[1] + dy * scale], r * scale), 'water', 0),
  )
const ice = ([x, y]: Point, scale = 1) =>
  move(
    form('M128 40L152 120L140 212H112L104 116Z', 'salt', 1) +
      form('M84 104L110 156L108 212H86L70 160ZM176 92L188 158L172 212H148L150 152Z', 'glass', 1),
    { x: x - 128, y: y - 128 - 84 * scale * 0.5, scale: scale * 0.5 },
  )
const steam = (path: string, power = 0.75) =>
  `<g opacity="${power}">${flame(path, 'frost', 0.7)}${flame(path, 'ash', 0.8)}</g>`
const cloud = ([x, y]: Point, r: number, power = 0.7) =>
  steam(
    disc([x - r * 0.6, y], r * 0.5) +
      disc([x, y - r * 0.3], r * 0.62) +
      disc([x + r * 0.6, y], r * 0.5),
    power,
  )
/** 옆에서 본 불담. 밑변의 가운데가 (x, y)다 */
const wall = (at: Point, wide: number, high: number, seed = 3) =>
  flame(blaze(at, wide, high, Math.max(3, Math.round(wide / 28)), seed), 'ember') +
  flame(
    blaze(
      [at[0], at[1] + 2],
      wide * 0.86,
      high * 0.55,
      Math.max(3, Math.round(wide / 32)),
      seed + 4,
    ),
    'white',
  )
/** 뜨임의 띠 셋 */
const tempers = ([x, y]: Point, highs: readonly number[]) =>
  each(highs, (high, i) => {
    const left = x + (i - 1) * 44 - 16
    return (
      form(`M${left - 4} ${y - 128}h40v132h-40Z`, 'darkIron', 0) +
      burn(`M${left} ${y - high}h32v${high}h-32Z`, (['straw', 'violet', 'frost'] as const)[i])
    )
  })

const ground = (tone: Tone, body: string, at: Point = [128, 140]) =>
  scene(
    tone[0],
    tone[1],
    // 바닥을 눌러 두어야 빛나는 화살과 검은 적이 함께 떠오른다
    `${floor(72)}<path d="M-14 66H270V270H-14Z" fill="${tone[0]}" opacity=".62"/>${body}`,
    at,
  )
const EMBER: Tone = ['#2b0d0a', '#8a3514']

export const icons: Icons = {
  // ── 울리는 쇠: 더 넓게 / 두 번 / 앞으로 달려가는 물결 ──
  'branch.skill.ringIron.a': () =>
    ground(
      SOUND,
      ring([128, 172], 116, 20, 'spirit') +
        ring([128, 172], 70, 9, 'spirit') +
        foes(0.72, [44, 150], [214, 150]) +
        me([128, 190], 0.9) +
        arrow([172, 214], [236, 232], 12, 'white') +
        arrow([84, 214], [20, 232], 12, 'white'),
    ),
  'branch.skill.ringIron.b': () =>
    ground(
      SOUND,
      ring([128, 178], 102, 17, 'spirit') +
        ring([128, 146], 102, 17, 'white') +
        ring([128, 178], 56, 9, 'spirit') +
        me([128, 196], 0.95),
    ),
  'branch.skill.ringIron.c': () =>
    ground(
      SOUND,
      burn(
        arc([20, 176], 84, -52, 52, 18, 0.9) +
          arc([20, 176], 134, -46, 46, 20, 0.9) +
          arc([20, 176], 186, -40, 40, 22, 0.9),
        'spirit',
      ) +
        foe([170, 170], 0.75) +
        me([44, 226], 0.95) +
        arrow([92, 212], [246, 212], 15, 'white'),
    ),
  // ── 풀무 숨: 넓은 부채 / 더운 숨 / 들숨 ──
  'branch.skill.bellowsBreath.a': () =>
    ground(
      FORGE,
      fan([128, 226], 160, -164, -16, 'ember', 0.8) +
        foes(0.66, [44, 128], [128, 108], [212, 128]) +
        me([128, 244], 0.85) +
        arrow([84, 178], [28, 156], 11, 'white') +
        arrow([172, 178], [228, 156], 11, 'white'),
    ),
  'branch.skill.bellowsBreath.b': () =>
    ground(
      FORGE,
      flame(blaze([170, 214], 130, 150, 5, 4), 'ember') +
        me([64, 226], 1.05) +
        flame(blaze([170, 214], 84, 92, 4, 7), 'white') +
        plus([206, 52], 30, 'white'),
    ),
  'branch.skill.bellowsBreath.c': () =>
    ground(
      FORGE,
      fan([54, 206], 210, -44, 44, 'ember', 0.5) +
        foes(0.72, [196, 156], [220, 222]) +
        me([44, 230], 1) +
        arrow([176, 120], [92, 152], 15, 'white') +
        arrow([176, 226], [96, 204], 15, 'white'),
    ),
  // ── 불똥 털기: 일곱 / 모아서 / 둘레를 돈다 ──
  'branch.skill.sparkCast.a': () =>
    ground(
      FORGE,
      each(
        [
          [20, 134],
          [44, 88],
          [84, 58],
          [128, 46],
          [172, 58],
          [212, 88],
          [236, 134],
        ] as Point[],
        (at) => flame(streak([128, 190], at, 18), 'ember', 0.8) + spark(at, 11),
      ) + me([128, 240], 0.95),
    ),
  'branch.skill.sparkCast.b': () =>
    ground(
      FORGE,
      me([44, 226], 1) +
        foe([204, 198], 1.05) +
        each(
          [
            [166, 116],
            [172, 146],
            [164, 176],
          ] as Point[],
          (at) => flame(streak([70, 158], at, 20), 'ember', 0.9) + spark(at, 11),
        ),
    ),
  'branch.skill.sparkCast.c': () =>
    ground(
      FORGE,
      turnArrow([128, 160], 104, 190, 336, 11, 'ember') +
        spark([42, 132], 11) +
        spark([128, 110], 11) +
        me([128, 206], 1) +
        turnArrow([128, 160], 104, 14, 158, 13, 'ember') +
        spark([222, 184], 13) +
        spark([98, 208], 13),
    ),
  // ── 모루 버티기: 때가 길다 / 크게 갚는다 / 부르고 터뜨린다 ──
  'branch.skill.anvilStance.a': () =>
    ground(
      STEEL,
      foe([214, 206], 0.85, true) +
        me([84, 226], 1.05) +
        shield([132, 172], 0.52) +
        dial([196, 62], 40, 0.72, 'frost'),
    ),
  'branch.skill.anvilStance.b': () =>
    ground(
      STEEL,
      me([62, 226], 1) +
        shield([104, 176], 0.5) +
        arrow([122, 160], [206, 116], 24, 'ember') +
        boom([204, 128], 56) +
        foe([218, 222], 0.85, true),
    ),
  'branch.skill.anvilStance.c': () =>
    ground(
      STEEL,
      ring([128, 178], 62, 16, 'ember') +
        foes(0.62, [36, 128], [220, 128], [28, 240], [228, 240]) +
        me([128, 206], 0.95) +
        arrow([54, 108], [92, 134], 11, 'white') +
        arrow([202, 108], [164, 134], 11, 'white') +
        arrow([54, 218], [90, 200], 11, 'white') +
        arrow([202, 218], [166, 200], 11, 'white'),
    ),
  // ── 나루지기 갈고리: 길다 / 세다 / 내가 날아간다 ──
  'branch.skill.runnerHook.a': () =>
    ground(
      STEEL,
      foe([226, 130], 0.66, true) +
        chain([58, 190], [206, 92], 10, 9) +
        burn('M192 84L226 74L214 106L204 98Z', 'white') +
        me([40, 236], 0.95) +
        arrow([108, 206], [232, 176], 13, 'frost'),
    ),
  'branch.skill.runnerHook.b': () =>
    ground(
      STEEL,
      chain([70, 176], [170, 140], 6, 12) +
        foe([192, 226], 1.1, true) +
        me([48, 232], 1) +
        boom([176, 134], 58) +
        burn(crack([184, 160], 60, 56, 10, 3) + crack([184, 160], 120, 50, 9, 6), 'white'),
    ),
  'branch.skill.runnerHook.c': () =>
    ground(
      STEEL,
      flame('M10 210C40 100 110 50 178 84L166 108C110 84 62 126 34 218Z', 'ember', 0.9) +
        chain([150, 104], [214, 160], 5, 9) +
        foe([216, 236], 0.9, true) +
        me([132, 132], 0.92) +
        arrow([176, 86], [214, 142], 15, 'white') +
        boom([214, 164], 34),
    ),
  // ── 메아리 말뚝: 오래 / 넓게 / 둘을 잇는다 ──
  'branch.skill.echoStake.a': () =>
    ground(
      SOUND,
      ring([92, 206], 72, 13, 'spirit') +
        stake([92, 210], 1.25) +
        dial([194, 76], 44, 0.86, 'spirit'),
    ),
  'branch.skill.echoStake.b': () =>
    ground(
      SOUND,
      ring([128, 172], 116, 18, 'spirit') +
        ring([128, 172], 76, 11, 'spirit') +
        ring([128, 172], 40, 8, 'white') +
        foes(0.6, [40, 150], [216, 150]) +
        stake([128, 180], 1),
    ),
  'branch.skill.echoStake.c': () =>
    ground(
      SOUND,
      burn('M52 126L204 126L204 142L52 142Z', 'ember') +
        chain([52, 134], [204, 134], 9, 10) +
        flame(blaze([128, 148], 120, 60, 5, 6), 'ember', 0.9) +
        stake([46, 216], 1.15) +
        stake([210, 216], 1.15) +
        foe([128, 238], 0.8),
    ),
  // ── 메 돌진: 멀리 / 되짚는다 / 밀고 간다 ──
  'branch.skill.hammerRush.a': () =>
    ground(
      EMBER,
      flame(streak([-10, 190], [140, 190], 50), 'ember', 0.8) +
        me([62, 214], 0.95) +
        arrow([92, 176], [250, 176], 25, 'white') +
        burn(
          'M60 228h20v12h-20ZM112 228h20v12h-20ZM164 228h20v12h-20ZM216 228h20v12h-20Z',
          'ember',
        ),
    ),
  'branch.skill.hammerRush.b': () =>
    ground(
      EMBER,
      arrow([40, 128], [240, 128], 17, 'ember') +
        foe([196, 194], 0.75) +
        me([108, 204], 0.9) +
        arrow([240, 218], [30, 218], 17, 'white'),
    ),
  'branch.skill.hammerRush.c': () =>
    ground(
      EMBER,
      flame(streak([-20, 178], [90, 178], 56), 'ember', 0.8) +
        me([52, 220], 1) +
        burn(arc([44, 172], 72, -52, 52, 17), 'white') +
        foes(0.72, [142, 176], [146, 232], [186, 204]) +
        form('M222 90H262V250H222Z', 'stone', 2) +
        burn(rays([220, 170], 10, 46, 9, 5, 4), 'white') +
        arrow([110, 116], [208, 116], 14, 'white'),
    ),
  // ── 못 박기: 오래간다 / 줄줄이 / 터지고 옮는다 ──
  'branch.skill.pinNail.a': () =>
    ground(STEEL, foe([92, 234], 1.15) + nail([92, 152], 1) + dial([198, 72], 42, 0.9, 'ember')),
  'branch.skill.pinNail.b': () =>
    ground(
      STEEL,
      fan([12, 200], 250, -20, 20, 'frost', 0.35) +
        foes(0.72, [62, 226], [130, 226], [198, 226]) +
        nail([62, 170], 0.75) +
        nail([130, 170], 0.75) +
        nail([198, 170], 0.75),
    ),
  'branch.skill.pinNail.c': () =>
    ground(
      STEEL,
      foe([68, 232], 0.95) +
        boom([70, 150], 66) +
        nail([68, 154], 0.7) +
        foe([208, 220], 0.85, true) +
        turnArrow([138, 128], 72, 210, 326, 13, 'white') +
        nail([208, 160], 0.62),
    ),
  // ── 쇳물 끼얹기: 넓게 / 짙게 / 세 번 튄다 ──
  'branch.skill.slagThrow.a': () =>
    ground(
      FORGE,
      pool([128, 182], 118, 'ember') +
        foes(0.62, [62, 176], [192, 176]) +
        arrow([128, 206], [128, 250], 11, 'white') +
        arrow([170, 190], [240, 204], 11, 'white') +
        arrow([86, 190], [16, 204], 11, 'white'),
    ),
  'branch.skill.slagThrow.b': () =>
    ground(
      FORGE,
      pool([128, 206], 76, 'ember') +
        foe([128, 216], 0.95) +
        flame(blaze([128, 226], 140, 130, 6, 5), 'ember', 0.85) +
        flame(blaze([128, 230], 92, 64, 4, 8), 'white'),
    ),
  'branch.skill.slagThrow.c': () =>
    ground(
      FORGE,
      flame(
        `${arc([48, 204], 42, 190, 350, 12, 1.6)}${arc([126, 204], 38, 190, 350, 12, 1.5)}${arc([200, 204], 34, 190, 350, 12, 1.4)}`,
        'ember',
      ) +
        boom([88, 206], 34, 'ember', 2) +
        boom([164, 206], 38, 'ember', 5) +
        boom([232, 206], 42, 'ember', 7) +
        spark([126, 146], 13),
    ),
  // ── 물 끼얹기: 느려진다 / 씻는다 / 언 땅 ──
  'branch.skill.quenchSplash.a': () =>
    ground(
      QUENCH,
      pool([128, 210], 96, 'frost') +
        foe([128, 220], 1.05) +
        splash([128, 128], 1.3) +
        cord('M84 212C100 196 156 196 172 212', 10, 'salt'),
    ),
  'branch.skill.quenchSplash.b': () =>
    ground(
      QUENCH,
      me([94, 226], 1.1) +
        splash([94, 86], 1.2) +
        heart([200, 98], 0.72) +
        plus([206, 186], 24, 'white'),
    ),
  'branch.skill.quenchSplash.c': () =>
    ground(
      QUENCH,
      form(disc([128, 190], 116, 54), 'glass', 0) +
        carve('M40 184L96 172L128 200L176 168L220 192M96 172L88 142M128 200L120 238', 4) +
        ice([54, 194], 0.9) +
        foe([128, 208], 0.8) +
        ice([206, 200], 1.1) +
        ice([154, 238], 0.7),
    ),
  // ── 불씨 두르기: 단단하다 / 옮는다 / 익어서 터진다 ──
  'branch.skill.emberCloak.a': () =>
    ground(
      EMBER,
      burn(arc([128, 172], 78, 180, 360, 15, FLAT), 'ember') +
        me([128, 226], 1.15) +
        flame(arc([128, 176], 84, 0, 180, 30, FLAT), 'ember') +
        shield([196, 84], 0.55),
    ),
  'branch.skill.emberCloak.b': () =>
    ground(
      EMBER,
      me([62, 226], 1) +
        flame(arc([62, 180], 60, 0, 180, 26, FLAT), 'ember') +
        foe([196, 226], 1) +
        flame(blaze([196, 200], 90, 110, 4, 3), 'ember', 0.85) +
        arrow([104, 132], [160, 132], 13, 'white'),
    ),
  'branch.skill.emberCloak.c': () =>
    ground(
      EMBER,
      halo([128, 166], 130, 'ember') +
        burn(rays([128, 168], 60, 126, 17, 9, 4), 'ember') +
        me([128, 220], 1.05) +
        each(
          [
            [38, 60],
            [82, 40],
            [128, 32],
            [174, 40],
            [218, 60],
          ] as Point[],
          (at) => spark(at, 11),
        ),
    ),
  // ── 덧뜨임: 오래 / 고루 / 털어서 터뜨린다 ──
  'branch.skill.addedTemper.a': () =>
    ground(TEMPER, tempers([88, 226], [70, 118, 60]) + dial([200, 80], 42, 0.92, 'violet')),
  'branch.skill.addedTemper.b': () =>
    ground(
      TEMPER,
      tempers([128, 226], [98, 98, 98]) +
        each([84, 128, 172], (x) => arrow([x, 92], [x, 36], 14, 'white')),
    ),
  'branch.skill.addedTemper.c': () =>
    ground(
      TEMPER,
      boom([54, 100], 54, 'straw', 2) +
        boom([128, 72], 58, 'violet', 4) +
        boom([202, 100], 54, 'frost', 6) +
        me([128, 236], 1),
    ),

  // ── 뛰어 내리치기 ──
  'branch.skill.leapSlam.a': () =>
    ground(
      EMBER,
      ring([128, 186], 116, 21, 'ember') +
        ring([128, 186], 70, 10, 'ember') +
        foes(0.6, [38, 172], [218, 172]) +
        slam([128, 190], 0.62),
    ),
  'branch.skill.leapSlam.b': () =>
    ground(
      EMBER,
      ring([128, 206], 96, 17, 'ember') +
        ring([128, 166], 96, 15, 'white') +
        slam([128, 200], 0.6) +
        burn('M196 40h12v52h-12ZM218 40h12v52h-12Z', 'white'),
    ),
  'branch.skill.leapSlam.c': () =>
    ground(
      EMBER,
      flame(
        `${arc([44, 200], 38, 190, 350, 12, 1.8)}${arc([122, 200], 40, 190, 350, 13, 1.9)}${arc([198, 200], 38, 190, 350, 14, 2)}`,
        'ember',
      ) +
        ring([84, 212], 30, 10, 'ember') +
        ring([160, 212], 32, 11, 'ember') +
        ring([228, 212], 40, 13, 'white') +
        slam([222, 208], 0.42) +
        me([122, 144], 0.7),
    ),
  // ── 김 터뜨리기 ──
  'branch.skill.steamBurst.a': () =>
    ground(QUENCH, cloud([128, 190], 104) + me([92, 226], 1.05) + heart([190, 108], 0.95)),
  'branch.skill.steamBurst.b': () =>
    ground(
      QUENCH,
      cloud([110, 184], 100) +
        foe([128, 226], 1.1) +
        splash([124, 108], 1.2) +
        burn(crack([128, 156], 60, 58, 10, 3) + crack([128, 156], 125, 54, 9, 6), 'white'),
    ),
  'branch.skill.steamBurst.c': () =>
    ground(
      QUENCH,
      cloud([128, 144], 100, 0.65) +
        me([128, 218], 1.05) +
        cloud([128, 212], 104, 0.6) +
        arrow([176, 128], [244, 128], 15, 'white') +
        dial([46, 60], 32, 0.7, 'frost'),
    ),
  // ── 온 불 벼림 ──
  'branch.skill.fullForge.a': () =>
    ground(
      EMBER,
      flame(blaze([92, 238], 140, 170, 6, 3), 'ember', 0.8) +
        me([92, 226], 1.05) +
        dial([200, 78], 44, 0.94, 'ember'),
    ),
  'branch.skill.fullForge.b': () =>
    ground(
      EMBER,
      me([48, 230], 1) +
        slam([104, 208], 0.44, 150) +
        burn(
          arc([92, 196], 48, -50, 50, 14, 0.9) +
            arc([92, 196], 88, -44, 44, 16, 0.9) +
            arc([92, 196], 130, -38, 38, 18, 0.9),
          'ember',
        ),
    ),
  'branch.skill.fullForge.c': () =>
    ground(
      EMBER,
      foe([204, 236], 0.8, true) +
        boom([204, 196], 40) +
        flame(blaze([84, 240], 140, 180, 6, 5), 'ember', 0.85) +
        me([84, 228], 1) +
        arrow([186, 160], [124, 108], 13, 'white') +
        plus([206, 64], 30, 'white'),
    ),
  // ── 불덩이 ──
  'branch.skill.fireball.a': () =>
    ground(
      FORGE,
      ball([196, 74], 24, [-92, 78]) +
        ball([222, 140], 24, [-120, 24]) +
        ball([202, 208], 24, [-100, -24]) +
        me([44, 224], 0.95),
    ),
  'branch.skill.fireball.b': () =>
    ground(
      FORGE,
      foes(0.8, [104, 222], [168, 222]) +
        flame(streak([10, 148], [216, 148], 48), 'ember') +
        burn(streak([20, 148], [212, 148], 20), 'white') +
        boom([224, 148], 46),
    ),
  'branch.skill.fireball.c': () =>
    ground(
      FORGE,
      boom([128, 142], 52) +
        ball([42, 64], 19, [58, 52]) +
        ball([214, 64], 19, [-58, 52]) +
        ball([42, 218], 19, [58, -50]) +
        ball([214, 218], 19, [-58, -50]),
    ),
  // ── 불담 ──
  'branch.skill.fireWall.a': () =>
    ground(
      FORGE,
      wall([128, 200], 252, 124) +
        arrow([112, 226], [18, 226], 12, 'white') +
        arrow([144, 226], [238, 226], 12, 'white'),
    ),
  'branch.skill.fireWall.b': () =>
    ground(
      FORGE,
      flame(blaze([128, 138], 190, 74, 7, 3), 'ember', 0.9) +
        foes(0.72, [96, 188], [160, 188]) +
        wall([42, 200], 62, 96, 5) +
        wall([214, 200], 62, 96, 8) +
        wall([128, 240], 170, 62, 6),
    ),
  'branch.skill.fireWall.c': () =>
    ground(
      FORGE,
      wall([54, 214], 70, 90, 3) +
        `<g opacity=".95">${wall([116, 216], 84, 140, 6)}</g>` +
        foe([204, 188], 0.72, true) +
        arrow([128, 222], [246, 222], 17, 'white'),
    ),
  // ── 불비 ──
  'branch.skill.emberRain.a': () =>
    ground(
      FORGE,
      ring([92, 206], 86, 11, 'ember') +
        each(
          [
            [40, 112],
            [84, 152],
            [126, 112],
            [60, 200],
            [118, 206],
          ] as Point[],
          (at) => ball(at, 13, [26, -50]),
        ) +
        dial([204, 74], 42, 0.92, 'ember'),
    ),
  'branch.skill.emberRain.b': () =>
    ground(
      FORGE,
      ring([128, 212], 56, 14, 'white') +
        ball([92, 150], 21, [26, -70]) +
        ball([134, 180], 25, [30, -90]) +
        ball([168, 128], 21, [26, -70]) +
        arrow([14, 212], [62, 212], 13, 'white') +
        arrow([242, 212], [194, 212], 13, 'white'),
    ),
  'branch.skill.emberRain.c': () =>
    ground(
      FORGE,
      ring([66, 204], 48, 8, 'ember') +
        ring([176, 204], 62, 14, 'ember') +
        ball([62, 176], 11, [16, -40]) +
        ball([144, 152], 16, [24, -66]) +
        ball([178, 188], 19, [28, -84]) +
        ball([212, 140], 16, [24, -66]) +
        arrow([54, 234], [206, 234], 13, 'white'),
    ),
  // ── 사슬 휘돌리기 ──
  'branch.skill.chainWhirl.a': () =>
    ground(
      STEEL,
      turnArrow([100, 190], 82, 200, 500, 14, 'frost') +
        me([100, 218], 0.95) +
        weight([176, 164], 1) +
        dial([204, 66], 40, 0.88, 'frost'),
    ),
  'branch.skill.chainWhirl.b': () =>
    ground(
      STEEL,
      ring([128, 178], 72, 15, 'frost') +
        foes(0.68, [32, 178], [224, 178]) +
        me([128, 206], 0.95) +
        weight([176, 206], 0.9) +
        arrow([42, 112], [98, 136], 14, 'white') +
        arrow([214, 112], [158, 136], 14, 'white'),
    ),
  'branch.skill.chainWhirl.c': () =>
    ground(
      STEEL,
      me([38, 228], 0.9) +
        arrow([66, 134], [140, 134], 13, 'white') +
        foe([188, 178], 0.7) +
        turnArrow([188, 180], 60, 200, 520, 15, 'frost') +
        weight([136, 196], 0.85) +
        weight([236, 164], 0.85),
    ),
  // ── 추 당기기 ──
  'branch.skill.weightPull.a': () =>
    ground(
      STEEL,
      ring([128, 178], 114, 10, 'frost') +
        foes(0.6, [36, 126], [220, 126], [36, 240], [220, 240]) +
        chain([58, 120], [108, 152], 4, 7) +
        chain([198, 120], [148, 152], 4, 7) +
        chain([58, 222], [104, 194], 4, 7) +
        chain([198, 222], [152, 194], 4, 7) +
        me([128, 208], 0.9),
    ),
  'branch.skill.weightPull.b': () =>
    ground(
      STEEL,
      foe([76, 224], 0.95) +
        foe([180, 224], 0.95, true) +
        boom([128, 150], 62) +
        arrow([18, 118], [82, 136], 14, 'white') +
        arrow([238, 118], [174, 136], 14, 'white'),
    ),
  'branch.skill.weightPull.c': () =>
    ground(
      STEEL,
      flame('M226 196C214 70 90 26 36 112L58 124C98 66 182 92 200 198Z', 'ember', 0.85) +
        arrow([62, 96], [26, 164], 16, 'white') +
        move(foe([128, 214], 0.75), { x: 0, y: -118, turn: -50 }) +
        me([140, 234], 1) +
        foe([224, 236], 0.72, true) +
        boom([28, 206], 36),
    ),
  // ── 쇠그물 ──
  'branch.skill.ironBind.a': () =>
    ground(STEEL, foe([90, 230], 1.1) + net([90, 178], 72) + dial([200, 74], 42, 0.9, 'frost')),
  'branch.skill.ironBind.b': () =>
    ground(
      STEEL,
      boom([128, 170], 104) +
        foe([128, 226], 0.95) +
        net([128, 176], 62) +
        sparks([128, 160], 110, 22, 'ember', 4),
    ),
  'branch.skill.ironBind.c': () =>
    ground(
      STEEL,
      foes(0.72, [48, 230], [208, 230], [128, 160]) +
        chain([62, 190], [112, 128], 5, 8) +
        chain([194, 190], [144, 128], 5, 8) +
        chain([80, 214], [178, 214], 6, 8) +
        burn(rays([48, 190], 8, 36, 8, 5, 3), 'red') +
        burn(rays([208, 190], 8, 36, 8, 5, 5), 'red') +
        burn(rays([128, 120], 8, 36, 8, 5, 7), 'red'),
    ),
  // ── 날 지나가기 ──
  'branch.skill.edgeDash.a': () =>
    ground(
      STEEL,
      burn(streak([-10, 130], [196, 130], 13), 'white') +
        foe([140, 232], 0.95) +
        burn(streak([96, 124], [188, 220], 11), 'white') +
        turnArrow([208, 66], 38, 40, 330, 13, 'frost') +
        me([48, 214], 0.85),
    ),
  'branch.skill.edgeDash.b': () =>
    ground(
      STEEL,
      me([212, 186], 0.85) +
        burn(streak([10, 150], [176, 150], 12), 'frost') +
        burn(streak([10, 206], [196, 222], 9) + streak([10, 238], [196, 196], 9), 'white') +
        foe([92, 216], 0.75) +
        burn(rays([92, 178], 10, 50, 9, 5, 3), 'frost'),
    ),
  'branch.skill.edgeDash.c': () =>
    ground(
      STEEL,
      burn(
        streak([20, 220], [118, 88], 17) +
          streak([126, 84], [160, 214], 17) +
          streak([168, 214], [238, 96], 17),
        'white',
      ) +
        foes(0.6, [62, 176], [142, 164], [210, 186]) +
        me([224, 116], 0.72),
    ),
  // ── 날 뿌리기 ──
  'branch.skill.bladeFan.a': () =>
    ground(
      STEEL,
      burn(
        streak([54, 130], [170, 92], 6) +
          streak([54, 168], [190, 168], 6) +
          streak([54, 204], [170, 240], 6),
        'frost',
      ) +
        blade([168, 98], -14, 0.9) +
        blade([198, 132], -6, 0.9) +
        blade([206, 168], 0, 0.9) +
        blade([198, 204], 6, 0.9) +
        blade([168, 236], 14, 0.9) +
        me([40, 226], 0.9),
    ),
  'branch.skill.bladeFan.b': () =>
    ground(
      STEEL,
      me([46, 228], 0.95) +
        arrow([90, 116], [204, 116], 9, 'frost') +
        blade([192, 96], 0, 0.95) +
        turnArrow([176, 160], 58, -80, 84, 13, 'white') +
        arrow([196, 212], [92, 212], 14, 'white') +
        blade([164, 236], 180, 0.95),
    ),
  'branch.skill.bladeFan.c': () =>
    ground(
      STEEL,
      burn(arc([128, 172], 100, 180, 360, 8, FLAT), 'frost') +
        blade([74, 132], -24, 0.85) +
        blade([182, 132], 24, 0.85) +
        me([128, 212], 0.95) +
        turnArrow([128, 172], 100, 10, 160, 10, 'frost') +
        blade([204, 206], 140, 0.95) +
        blade([92, 220], 190, 0.95),
    ),
  // ── 칼춤 ──
  'branch.skill.edgeFlurry.a': () =>
    ground(
      STEEL,
      foe([128, 232], 1.05) +
        burn(
          each([0, 1, 2, 3, 4, 5], (i) =>
            streak([18 + i * 20, 74 + i * 14], [142 + i * 18, 132 + i * 16], 7),
          ) +
            each([0, 1, 2, 3], (i) =>
              streak([238 - i * 24, 72 + i * 16], [122 - i * 18, 158 + i * 14], 7),
            ),
          'white',
        ) +
        plus([216, 44], 24, 'frost'),
    ),
  'branch.skill.edgeFlurry.b': () =>
    ground(
      STEEL,
      foes(0.62, [36, 158], [220, 158]) +
        burn(arc([128, 176], 112, 180, 360, 20, FLAT), 'frost') +
        me([128, 210], 1) +
        burn(arc([128, 180], 114, 0, 180, 36, FLAT), 'white'),
    ),
  'branch.skill.edgeFlurry.c': () =>
    ground(
      STEEL,
      foe([186, 232], 0.95, true) +
        burn(streak([110, 110], [236, 218], 14) + streak([240, 110], [128, 214], 14), 'white') +
        turnArrow([84, 100], 58, 160, 460, 15, 'frost') +
        plus([84, 98], 21, 'white') +
        me([64, 236], 0.85),
    ),
}

/** 몸에 두른 쇠그물 */
function net([x, y]: Point, r: number): string {
  const lines = [-0.62, 0, 0.62]
  return each(lines, (at) =>
    [
      cord(`M${x - r} ${y + at * r - r * 0.35}L${x + r} ${y + at * r + r * 0.35}`, 7, 'steel'),
      cord(`M${x - r} ${y + at * r + r * 0.35}L${x + r} ${y + at * r - r * 0.35}`, 7, 'steel'),
    ].join(''),
  )
}
