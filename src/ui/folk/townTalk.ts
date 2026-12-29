// 둘째 스테이지부터의 마을 사람이 하는 말의 모양. 글은 마을마다 `<town>.ko.ts`에 있고 `npcStrings.ko.ts`가 모은다.
import type { TownKey } from '../../shared/ids.ts'

/** 줄 하나가 한 번에 하는 말이다. 두 문장까지이고 첫 줄은 만나자마자 한다 */
export interface TownTalk {
  /** 이 스테이지를 깨기 전 */
  first: readonly string[]
  /** 이 스테이지를 깬 뒤. 마지막 스테이지는 깨는 것이 엔딩이라 없다 */
  cleared?: readonly string[]
  /** 엔딩을 본 뒤 */
  end: readonly string[]
}
export type TownTalks<Town extends TownKey> = Readonly<
  Record<`npc.${Town}${'Elder' | 'Smith' | 'Grocer' | 'Keeper'}`, TownTalk>
>
