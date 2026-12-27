// 레벨에 따른 수치의 식(03의 2절, 4절, 5.1절).

/** W. 장착한 메머리의 아이템 레벨로 잰 뾰족메 약공격 1타 */
export const basePower = (level: number, itemLevel: number, damageAffix = 0) =>
  10 * (1 + 0.04 * (itemLevel - 1)) * (1 + 0.06 * (level - 1) + damageAffix)

/** 집게장갑의 생명까지 더한 최대 생명 */
export const playerHealth = (level: number, itemLevel: number) =>
  100 * (1 + 0.08 * (level - 1)) + 8 + itemLevel

/** 기본 앞치마의 방어 */
export const armorOf = (itemLevel: number) => 10 + 2 * itemLevel

/** 방어가 막는 비율 */
export const armorReduction = (armor: number, enemyLevel: number) =>
  armor / (50 + 10 * enemyLevel + armor)

export const enemyHealth = (healthMul: number, level: number) =>
  healthMul * 4 * basePower(level, level)

/** D. 공격 계수에 곱하는 적의 기본 피해 */
export const enemyDamage = (level: number) => 13 * (1 + 0.08 * (level - 1))

/** 능력치를 나누는 플레이어의 W. 적의 식은 `basePower`를 그대로 쓴다(spec/growth.md의 1절) */
export const heroPower = (level: number, itemLevel: number, might: number, damageAffix = 0) =>
  10 * (1 + 0.04 * (itemLevel - 1)) * (1 + 0.02 * (level - 1) + 0.02 * might + damageAffix)

/** 능력치를 나누는 플레이어의 최대 생명. 집게장갑의 생명까지 더했다 */
export const heroHealth = (level: number, itemLevel: number, grit: number) =>
  100 + 4 * (level - 1) + 3 * grit + 8 + itemLevel
