// 실행 중에 바뀌는 시설의 상태(04의 9.2절). 무대가 sim의 뷰에서 옮겨 적고 worldProps.ts가 프레임마다 읽는다.
import type { Structure } from '../../data/world/structures.ts'
import type { ColliderView } from '../../sim/world/world.ts'
import type { RenderWorld } from '../types.ts'

/** 키는 구조물의 `key`다. 적히지 않은 것은 놓인 때의 상태로 그린다 */
export interface PropStates {
  /** sim의 시계. 문이 열리는 움직임을 센다 */
  readonly tick: number
  /** 문의 id마다 열렸는가 */
  readonly gates: Readonly<Record<string, boolean>>
  /** 모델의 상태 이름(build/pondMesh.ts의 `states`). 문의 id에는 문짝에 번진 열을 적는다 */
  readonly states: Readonly<Record<string, string>>
}

/** 시설의 상태가 바뀌는 월드. 부를 때마다 지금의 상태를 준다. 결과는 다음에 부를 때까지만 쓴다 */
export interface StatefulWorld extends RenderWorld {
  readonly readProps?: () => PropStates
  /** 구조물이 막는 자리. 굴에 들어설 때 그 자리에서 지은 것에 쓴다. 없으면 굴에는 그림자가 없다 */
  readonly solidsOf?: (structure: Structure) => readonly ColliderView[]
}
