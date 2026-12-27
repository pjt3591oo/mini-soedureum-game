// 예고, 장판, 투사체의 칸(06의 6.2·6.3절).
import type { SkillBranch, UniqueId } from '../shared/growthIds.ts'
import type { FieldKind, HazardId, SkillId } from '../shared/ids.ts'
import type { JobFieldData, JobSkillId } from '../shared/jobs.ts'
import type { EntityRef, Shape, Vec2 } from '../shared/types.ts'
import type {
  BranchFieldData,
  FieldData,
  FoeFieldData,
  HazardData,
  MothData,
  ProjectileData,
} from './view.ts'

const NO_SHAPE: Shape = { kind: 'circle', radius: 0 }

/** 진행 중인 예고. `elapsed`가 `total`에 닿은 세계 틱에 한 번 판정하고 지운다 */
export class HazardState implements HazardData {
  alive = false
  gen = 0
  attack: HazardId = 'attack.shamblerSwipe'
  /** null은 터 전체다. 재바람만 그렇다 */
  shape: Shape | null = NO_SHAPE
  x = 0
  z = 0
  facing = 0
  ground = false
  elapsed = 0
  total = 1
  /** 방어를 빼기 전의 피해 */
  damage = 0
  /** 되울림처럼 주인이 죽고 남은 예고면 null */
  owner: EntityRef | null = null
  /** 주인이 없는 예고만, 때리는 적의 레벨을 여기 적는다 */
  declare level?: number
  /** 고리 모양이면 비어 있는 안쪽의 반경. 칸을 비울 때 지운다 */
  declare inner?: number
}

export class FieldState implements FieldData {
  alive = false
  gen = 0
  kind: FieldKind = 'fireFurrow'
  owner: 'player' | 'enemy' = 'player'
  x = 0
  z = 0
  facing = 0
  shape: Shape = NO_SHAPE
  /** 놓은 틱. 효력은 다음 틱부터다(06의 6.4절) */
  startedAt = 0
  /** 남은 세계 틱과 처음의 틱 */
  left = 0
  total = 1
  /** `everyTicks`마다 이만큼의 피해를 준다. 0이면 주지 않는다 */
  damage = 0
  everyTicks = 0

  get left01(): number {
    return this.left / this.total
  }

  /** 불이 붙고 있는 기름 자리에만 있다(combat/oil.ts) */
  declare litLeft?: number
}

/** 그을음나방 한 마리. 움직임은 ai/moths.ts가 한다 */
export class MothState implements MothData {
  readonly id = 'enemy.sootMoths'
  alive = false
  gen = 0
  /** 떼가 든 적의 칸 */
  swarm = 0
  /** 떼의 중심을 도는 각과, 도는 반경과 높이의 위상(라디안) */
  turn = 0
  weave = 0
  x = 0
  y = 0
  z = 0
  facing = 0
  px = 0
  py = 0
  pz = 0
  pfacing = 0
}

/** 땅이나 몸에 남아 도는 고유 스킬(combat/jobSkills/jobFields.ts) */
export class JobFieldState implements JobFieldData {
  alive = false
  gen = 0
  skill: JobSkillId = 'skill.fireWall'
  heated = false
  branch: SkillBranch | null = null
  x = 0
  z = 0
  facing = 0
  radius = 0
  left = 0
  total = 1
  /** W의 배수. 단계와 장비의 몫은 칠 때 곱한다 */
  power = 0
  /** 놓을 때 낀 이름쇠가 바꾼 것. 바꾸지 않았으면 없다 */
  declare unique?: UniqueId
}

/** 갈래 c가 땅이나 몸에 남긴 것(combat/branches.ts) */
export class BranchFieldState implements BranchFieldData {
  alive = false
  gen = 0
  skill: SkillId = 'skill.ringIron'
  heated = false
  x = 0
  z = 0
  facing = 0
  radius = 0
  left = 0
  total = 1
  count = 0
  /** W의 배수. 단계와 장비의 몫은 칠 때 곱한다 */
  power = 0
  /** 이미 맞은 적. `at`은 맞은 때의 나이다 */
  met: { index: number; gen: number; at: number }[] = []
  /** 곧 터질 자리(얼음 조각, 화덕의 불길) */
  due: { left: number; x: number; z: number }[] = []
  declare to?: Vec2
  /** 못이 박힌 적 */
  declare target?: EntityRef
  /** 이름쇠가 이미 늘린 틱 */
  declare stretched?: number
}

/** 적이 땅에 남긴 것(ai/foeFields.ts) */
export class FoeFieldState implements FoeFieldData {
  alive = false
  gen = 0
  kind: FoeFieldData['kind'] = 'ratEmber'
  x = 0
  z = 0
  radius = 0
  left = 0
  total = 1
  level = 1
  /** 밟은 플레이어를 태우는, 방어를 빼기 전의 피해 */
  damage = 0
}

/** 날아가는 침(ai/projectiles.ts) */
export class ProjectileState implements ProjectileData {
  alive = false
  gen = 0
  id = ''
  radius = 0
  x = 0
  y = 0
  z = 0
  facing = 0
  px = 0
  py = 0
  pz = 0
  pfacing = 0

  /** 쏜 적의 레벨과 방어를 빼기 전의 피해, 남은 세계 틱. 처음 쏠 때 생겨 쏘는 적이 없던 방의 해시가 그대로다 */
  declare level: number
  declare damage: number
  declare left: number
  /** 침에만 있다. 쏜 적 */
  declare owner: EntityRef | null
  /** 불똥에만 있다. 달군 형이라 멈춘 자리에 불고랑을 남긴다 */
  declare heated?: boolean
  /** 불덩이와 끌날에만 있다. 쏠 때의 갈래와 W의 배수, 이미 맞은 적이다 */
  declare branch?: SkillBranch | null
  declare power?: number
  declare met?: EntityRef[]
  /** 돌아오는 끌날 */
  declare back?: boolean
  /** 이름쇠가 갈라낸 작은 것. 칸을 비울 때 지운다 */
  declare split?: true
}
