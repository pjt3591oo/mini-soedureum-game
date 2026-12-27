// 큰풀무의 정의(02의 10.3절, 03의 11절). 틱과 m, 공격 계수는 D의 배수, 열기는 0.1 단위다.
import type { BellowsAttackId } from '../shared/ids.ts'
import type { BossAttackDef, YardDef } from './bosses.ts'
import type { EnemyDef } from './enemies.ts'

export const GREAT_BELLOWS_BODY = {
  /** 04의 10.2절 */
  radius: 1.6,
  speed: 0,
  /** 248W. 비틀쇠의 4W에 대한 배수다 */
  healthMul: 62,
  turnDegPerSec: 0,
  attacks: [],
  frontShield: false,
  plates: 3,
  quenchable: true,
  immune: ['status.stun', 'status.displaced', 'status.lured'],
  staggerTicks: { light: 0, heavy: 0 },
  boss: true,
  rooted: true,
  // 몸에서 주둥이까지의 관. 어귀에서 곧장 온 손이 가장 먼저 닿는 곳이라 때리고 담글 수 있다. 굵기는 04의 0.6에 여유를 뒀다
  neck: { length: 3.7, radius: 0.5 },
} as const satisfies EnemyDef

// 회수와 쉼은 바람과 멎음의 순환이 정한다(ai/greatBellows.ts)
export const BELLOWS_ATTACKS = {
  /** 해는 열기에만 준다. 예고하는 동안에도 부는 동안에도 부채꼴이 돈다 */
  'attack.coldBlast': {
    id: 'attack.coldBlast',
    shape: { kind: 'sector', radius: 28, degrees: 60 },
    windupTicks: 54,
    strikeTicks: 480,
    recoverTicks: 0,
    restTicks: 0,
    ground: false,
    damageMul: 0,
  },
  'attack.gust': {
    id: 'attack.gust',
    shape: { kind: 'lane', length: 20, width: 3 },
    windupTicks: 60,
    strikeTicks: 0,
    recoverTicks: 0,
    restTicks: 0,
    ground: true,
    damageMul: 1.2,
    knockback: 3,
  },
  'attack.bellowsPress': {
    id: 'attack.bellowsPress',
    shape: { kind: 'circle', radius: 5 },
    windupTicks: 66,
    strikeTicks: 6,
    recoverTicks: 0,
    restTicks: 0,
    ground: true,
    damageMul: 2.2,
  },
} as const satisfies Record<BellowsAttackId, BossAttackDef>

export const GREAT_BELLOWS = {
  medium: 'water',
  yardRadius: 22,
  yardEdge: { enter: 1.5, leave: 4 },
  /** 첫 바람이 불기까지 */
  firstRestTicks: 180,
  /** 북쪽 끝에 박혀 있다. 가운데가 (736, 90), 몸통이 (736, 74)다 */
  stand: { x: 0, z: -16 },
  blowTicks: 480,
  stillTicks: 240,
  /** 몸통의 가운데에서 주둥이까지(m) */
  nozzle: 4,
  /** 막마다 주둥이가 플레이어를 좇는 빠르기(도/초) */
  turnDegPerSec: [20, 28],
  /** 찬바람 안에서 초당 잃는 열기 */
  coolPerSec: 180,
  /** 돌풍을 판정하는 때. 바람이 분 뒤의 틱이고 막마다 다르다. 마지막 것은 멎기 직전이다 */
  gustAt: [[479], [240, 479]],
  /** 돌풍을 `streak`번 잇달아 맞으면 다음 돌풍 `rests`번을 쉰다. 한 번 비키면 처음부터 센다 */
  gustMercy: { streak: 4, rests: 24 },
  /** 주름 찍기를 판정하는 때. 멎은 뒤의 틱이다 */
  pressAt: 180,
  /** 모루 뒤의 바람 그늘. 바람이 부는 쪽으로 뻗는다 */
  lee: { kind: 'lane', length: 4, width: 2.4 },
  /** 2막에 어귀 쪽에서 오는 비틀쇠. 2막의 첫 바람에 오고 그 뒤로 `every`번째 바람마다 온다 */
  helpers: { count: 3, every: 2 },
  // 아래는 문서에 없는 값이다
  /** 산 비틀쇠가 이만큼을 넘지 않게 부른다. 가장자리에서 안쪽으로 들어온 거리와 서로의 사이(m) */
  helperRoom: { most: 6, inside: 2, apart: 1.6 },
  /** 주둥이는 몸이 보는 쪽(남)에서 좌우로 이만큼까지만 돈다 */
  swingDegrees: 90,
  /** 그로기가 끝난 뒤 다음 바람까지 */
  againTicks: 114,
  /** 때리는 판정에 쓰는 모루의 반경(m) */
  anvilRadius: 0.8,
} as const satisfies YardDef & Record<string, unknown>
