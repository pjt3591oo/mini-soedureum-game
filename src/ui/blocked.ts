// 막힌 길의 까닭. 닫힌 문과 그을음 둑에 다가서면 한 줄로 알린다. 까닭을 모르면 길을 잘못 든 줄 안다.
import { PIT_RACKS } from '../data/chimes.ts'
import { perStage, stageHere } from '../data/world/stages/index.ts'
import type { Vec2 } from '../shared/types.ts'
import type { SimView } from '../sim/view.ts'
import type { KeyTail } from './pondStrings.ko.ts'

export type BlockId = KeyTail<'block'>
export interface Block {
  id: BlockId
  /** 글에 넣을 수. 쓰지 않는 글이면 0이다 */
  count: number
}

/** 문의 가운데와 둑의 변에서 이만큼 안이면 앞에 선 것이다(m) */
const GATE_NEAR = 11
const BANK_NEAR = 5
const RACK_NEAR = 3.5

/** 굴의 시렁. 첫 시렁은 제단이 끝나야 쓴다고 따로 알린다 */
const RACKS = perStage(({ layout }) =>
  (layout.usables ?? []).filter(({ kind, poi }) => kind === 'rack' && PIT_RACKS.includes(poi)),
)

const gapTo = (a: Readonly<Vec2>, b: Readonly<Vec2>, at: Readonly<Vec2>) => {
  const [dx, dz] = [b.x - a.x, b.z - a.z]
  const share = ((at.x - a.x) * dx + (at.z - a.z) * dz) / (dx * dx + dz * dz)
  const t = Math.min(Math.max(share, 0), 1)
  return Math.hypot(a.x + dx * t - at.x, a.z + dz * t - at.z)
}
/** 다각형의 변까지의 거리 */
const edgeGap = (polygon: readonly Vec2[], at: Readonly<Vec2>) =>
  Math.min(...polygon.map((to, i) => gapTo(polygon.at(i - 1) ?? to, to, at)))

export function blockOf({ run, world, player, boss }: SimView): Block | null {
  if (!run || boss) return null
  const { gates, banks } = stageHere().layout
  for (const { id, kind, at, yard, opens } of gates) {
    if (world.gates[id] !== false) continue
    if (Math.hypot(at.x - player.x, at.z - player.z) > GATE_NEAR) continue
    // 꺾은 도편수의 터는 다시 닫히지 않으므로, 닫혀 있으면 다른 쐐기를 든 것이다
    if (yard && run.wedge !== 'none') return { id: 'yard', count: 0 }
    if (opens.need !== 'cleared') continue
    return { id: kind === 'wedgeGate' ? 'wedge' : 'boss', count: 0 }
  }
  for (const { id, polygon, clearsAt } of banks) {
    // 안뜰의 둑은 담장 안에 있다. 문이 대신 알린다
    if (id === 'bank.courtyard' || edgeGap(polygon, player) > BANK_NEAR) continue
    const count = 3 - clearsAt - run.wedgesDriven
    if (count > 0) return { id: 'bank', count }
  }
  // 쓸 수 있으면 그 말이 먼저 뜬다. 여기까지 오면 굴의 적이 남은 것이다
  const isShut = RACKS().some(
    ({ poi, x, z }) =>
      !run.done.includes(poi) && Math.hypot(x - player.x, z - player.z) < RACK_NEAR,
  )
  return isShut && !run.use ? { id: 'rack', count: 0 } : null
}
