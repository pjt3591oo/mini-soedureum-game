// 적의 종류마다 바닥에 드리우는 그림자의 윤곽(04의 7.3절). 서 있는 자세의 덩이를 원으로 놓는다.
import { ACTOR_HEIGHT, createOutline, type ShadowBlob, type ShadowOutline } from './bellShadow.ts'

const blob = (x: number, z: number, radius: number, height: number): ShadowBlob => ({
  x,
  z,
  radius,
  height: Math.min(height, ACTOR_HEIGHT),
})

/** 솟은 왼어깨와 뿔, 처진 오른팔, 바닥에 끌리는 왼주먹, 등의 탕구 */
const SHAMBLER = [
  blob(0, 0, 0.2, 0.6),
  blob(0.04, -0.04, 0.26, 0.86),
  blob(0, -0.38, 0.17, 1),
  blob(0.05, -0.57, 0.07, 0.98),
  blob(-0.18, -0.46, 0.08, 1),
  blob(0.06, 0.3, 0.15, 0.7),
  blob(0.3, 0.34, 0.09, 0.45),
  blob(0.2, -0.56, 0.13, 0.42),
  blob(-0.32, 0.1, 0.08, 0.96),
]

/** 앞에 세운 원판이 넓은 활꼴을 만들고, 그 뒤로 오른어깨의 덩이와 탕구가 솟는다 */
const LIDBEARER = [
  blob(-0.08, 0, 0.24, 0.6),
  blob(-0.08, 0, 0.3, 0.92),
  blob(-0.05, 0.36, 0.15, 1),
  blob(-0.15, 0.44, 0.05, 1),
  blob(-0.36, -0.13, 0.08, 0.95),
  ...Array.from({ length: 11 }, (_, i) => {
    const z = 0.108 * (i - 5)
    return blob(0.45, z, 0.075, 0.62 + 0.38 * Math.sqrt(1 - (z / 0.6) ** 2))
  }),
]

/** 낮고 긴 화살촉. 벌어진 뒷다리와 등판이 뒤를, 뿔이 앞을 잡는다 */
const LUNGER = [
  blob(0.72, 0, 0.07, 0.62),
  blob(0.5, 0, 0.14, 0.72),
  blob(0.18, 0, 0.27, 0.92),
  blob(-0.28, 0, 0.33, 1),
  blob(-0.55, 0.3, 0.16, 0.6),
  blob(-0.55, -0.3, 0.16, 0.6),
  blob(0.42, 0.34, 0.08, 0.45),
  blob(0.42, -0.34, 0.08, 0.45),
  blob(-0.95, 0, 0.08, 0.5),
]

/** 뾰족한 머리에서 뒤로 넓어지는 삼각형. 두 자락이 낮게 끌린다 */
const CHAR_MOTHER = [
  blob(0.2, 0, 0.3, 1),
  blob(0, 0, 0.62, 1),
  blob(0, 0, 0.9, 0.5),
  ...[-1, 1].flatMap((side) => [
    blob(0.35, 0.6 * side, 0.13, 1),
    blob(-0.7, 0.3 * side, 0.45, 0.6),
    blob(-1.3, 0.45 * side, 0.46, 0.35),
    blob(-1.8, 0.55 * side, 0.4, 0.2),
  ]),
]

/** 어깨도 가는 몸. 앞으로 뻗은 침 다발과 등의 가시가 가는 선을 남긴다 */
const NEEDLER = [
  blob(0, 0, 0.13, 1),
  blob(0, 0.17, 0.09, 1),
  blob(0, -0.17, 0.09, 1),
  ...[0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map((x) => blob(x, 0.22, 0.09 - 0.05 * x, 1)),
]

/** 어느 쪽에서 보아도 넓은 네모. 두 주먹이 양옆에 처진다 */
const LUMP = [
  blob(0, 0, 0.56, 1),
  ...[-1, 1].flatMap((side) => [
    blob(0.18, 0.36 * side, 0.36, 1),
    blob(-0.2, 0.36 * side, 0.36, 1),
    blob(0, 0.74 * side, 0.18, 1),
    blob(0.16, 0.94 * side, 0.24, 0.62),
  ]),
]

/** 솥의 둥근 그림자 앞으로 작은 머리와 국자가 나온다 */
const CAULDRON_KEEPER = [
  blob(-0.6, 0, 1.15, 1),
  blob(0.45, 0, 0.55, 1),
  blob(0.92, 0, 0.24, 1),
  blob(0.8, 0.84, 0.18, 1),
  blob(1.2, 0.86, 0.4, 0.6),
  blob(0.45, -1.05, 0.2, 1),
]

/** 뒤가 넓고 앞이 좁은 주름에서 긴 관이 나온다. 관은 앞을 볼 때의 것이고 좌우로 돌아도 그대로 둔다 */
const GREAT_BELLOWS = [
  blob(-1.1, 0, 1.25, 1),
  blob(-0.9, 0.75, 0.6, 1),
  blob(-0.9, -0.75, 0.6, 1),
  blob(0.1, 0, 1.05, 1),
  blob(1, 0, 0.75, 0.95),
  blob(1.8, 0, 0.5, 0.75),
  ...[2.4, 2.9, 3.4, 3.9].map((x) => blob(x, 0, 0.4, 0.6)),
]

/** 둥근 추에서 앞으로 자란 윗몸과 늘어진 두 팔. 자루는 추의 뒤에 선다 */
const BELL_TONGUE = [
  blob(-0.3, 0, 0.7, 1),
  blob(0.3, 0, 0.45, 1),
  blob(0.7, 0, 0.42, 1),
  blob(0.6, 0.5, 0.2, 1),
  blob(0.6, -0.5, 0.2, 1),
  blob(1.15, 0, 0.22, 1),
]

/**
 * 더 높은 덩이의 원 안에 다 든 덩이를 뺀다. 어느 쪽에서 보아도 먼 쪽 거리와 그림자의 끝이 그 덩이를 넘지 못해
 * 맵이 같다
 */
const outlineOf = (blobs: readonly ShadowBlob[]): ShadowOutline =>
  createOutline(
    blobs.filter(
      (a) =>
        !blobs.some(
          (b) =>
            b !== a &&
            b.height >= a.height &&
            b.radius > a.radius &&
            Math.hypot(b.x - a.x, b.z - a.z) + a.radius <= b.radius,
        ),
    ),
  )

const SHAPES: Record<string, ShadowOutline> = {
  'enemy.shambler': outlineOf(SHAMBLER),
  'enemy.lidbearer': outlineOf(LIDBEARER),
  'enemy.lunger': outlineOf(LUNGER),
  'boss.charMother': outlineOf(CHAR_MOTHER),
  'enemy.needler': outlineOf(NEEDLER),
  'enemy.lump': outlineOf(LUMP),
  'boss.cauldronKeeper': outlineOf(CAULDRON_KEEPER),
  'boss.greatBellows': outlineOf(GREAT_BELLOWS),
  'boss.bellTongue': outlineOf(BELL_TONGUE),
}
/** 방패가 깨진 뚜껑지기. 원판의 활꼴이 빠진다 */
const BARE = outlineOf(LIDBEARER.slice(0, 5))

/** 아직 윤곽이 없는 적은 비틀쇠로 본다 */
export const actorShadow = (id: string, shield = true): ShadowOutline =>
  id === 'enemy.lidbearer' && !shield ? BARE : (SHAPES[id] ?? SHAPES['enemy.shambler'])
