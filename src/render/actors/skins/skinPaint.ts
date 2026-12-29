// 모형마다 칠을 읽는 법과 한 화면에 설 수 있는 수
import type { SkinPaint } from '../../materials/character.ts'
import type { SkinId } from './skinList.ts'
import type { SkinModel } from './skinStore.ts'
import { FOE_SKINS } from './wardrobe.ts'

/** 칠의 밝기. 원본이 유난히 밝거나 어두운 것만 적는다 */
const GAIN: Partial<Record<SkinId, number>> = {}
/** 용암이 흐르는 몸과 등을 멘 몸 */
const EMBER: Partial<Record<SkinId, number>> = { lump: 1.6, guide: 0.9 }

export const paintOf = ({ id, color, detail }: SkinModel): SkinPaint => ({
  ...{ color, detail, gain: GAIN[id] ?? 1, ember: EMBER[id] ?? 0 },
})

const CROWDS = new Set(
  Object.entries(FOE_SKINS).flatMap(([id, skins]) => (id.startsWith('boss.') ? [] : skins)),
)
/** 떼로 나오는 적은 `enemies`만큼, 나머지는 한둘이다 */
export const skinRoom = (id: SkinId, enemies: number): number => (CROWDS.has(id) ? enemies : 2)
