// 숲에서 새로 나는 사건의 먼지와 재와 불똥(02의 10.1절, 01의 14.4절). 넓게 밝히는 것은 없다.
import type { SimEvent } from '../../shared/types.ts'
import type { ParticleBurst } from '../types.ts'

export interface Puff {
  kind: ParticleBurst['kind']
  /** 사건 뒤의 틱 */
  after: number
  /** 땅에서의 높이(m) */
  up: number
  radius: number
  count: number
  lifeTicks: number
}

const puff = (
  kind: Puff['kind'],
  after: number,
  up: number,
  radius: number,
  count: number,
  lifeTicks: number,
): Puff => ({ kind, after, up, radius, count, lifeTicks })

const PUFFS: Partial<Record<SimEvent['type'], readonly Puff[]>> = {
  // 나방은 떼로 죽어 한 마리의 것이 작다
  mothKilled: [puff('ash', 0, 1.1, 0.5, 5, 40), puff('spark', 0, 1.1, 0.4, 2, 22)],
  mothTouched: [puff('smoke', 0, 1.1, 0.4, 2, 36)],
  attackCut: [puff('ash', 0, 1, 0.9, 9, 36), puff('dust', 0, 0.2, 0.9, 5, 30)],
  heatBlownOut: [puff('smoke', 0, 1.2, 0.5, 4, 54), puff('ash', 0, 0.8, 1.4, 16, 54)],
  // 몸속의 불이 치밀어 오르고 재와 연기가 솟는다. 빛은 swells.ts가 천천히 켠다
  bossPhase: [
    // 몸이 커서 허리 높이에서 뿜으면 가려진다. 어깨 위에서 솟아 둘레로 쏟아진다
    puff('ash', 0, 3, 3.4, 40, 90),
    puff('dust', 0, 0.15, 4.4, 30, 60),
    puff('spark', 2, 3.4, 4.4, 34, 60),
    puff('spark', 14, 3.8, 3.2, 24, 64),
    puff('smoke', 6, 3.2, 1.5, 14, 84),
  ],
  // 끓는 솥귀의 헛김. 김이 폭발 반경까지 깔리고 한 박자 뒤 안쪽에서 다시 솟는다
  fizzleBurst: [
    puff('steam', 0, 0.3, 4, 34, 64),
    puff('dust', 0, 0.12, 4, 24, 44),
    puff('spark', 2, 0.5, 3.6, 24, 40),
    puff('steam', 10, 0.8, 2.2, 14, 60),
  ],
  bossGroggy: [puff('dust', 18, 0.15, 2.2, 18, 54), puff('rustChip', 0, 1.6, 1.8, 14, 44)],
  // 쓰러지는 동작은 78틱이다. 무너지는 때와 땅에 닿는 때에 나누어 인다
  bossSlain: [puff('ash', 40, 1.2, 2.2, 26, 90), puff('dust', 70, 0.15, 2.8, 22, 64)],
  // 종판이 식는다. 닿은 쇠허물이나 나방이 열을 앗아 김이 오른다
  bellPlateCooled: [puff('steam', 0, 0.9, 0.9, 4, 44), puff('smoke', 0, 1.4, 0.5, 3, 54)],
  // 한 장이 다 찼다. 빛은 greatBell.ts가 천천히 올린다
  bellPlateFilled: [puff('spark', 0, 1.6, 1.4, 22, 50), puff('dust', 0, 0.12, 1.4, 10, 48)],
  // 추가 떠나는 자리
  pendulumSwung: [puff('dust', 0, 0.12, 1.8, 14, 50), puff('rustChip', 0, 0.3, 1.2, 8, 36)],
  wedgeSeated: [puff('dust', 0, 0.3, 0.7, 7, 36), puff('rustChip', 0, 0.6, 0.6, 5, 30)],
  wedgeDriven: [
    puff('dust', 0, 0.15, 2.2, 18, 60),
    puff('rustChip', 0, 0.7, 1.4, 14, 44),
    puff('spark', 0, 0.6, 1.1, 12, 40),
  ],
}

const NONE: readonly Puff[] = []
export const forestPuffs = (event: SimEvent): readonly Puff[] => PUFFS[event.type] ?? NONE
