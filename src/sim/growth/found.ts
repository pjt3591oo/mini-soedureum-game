// 모음집: 한 번이라도 손에 넣은 이름쇠와 벌의 부위. 팔거나 녹여도 남는다. 없는 저장은 지금 가진 것으로 채운다.
import { pieceOf, SET_IDS, SET_PIECES, SETS } from '../../data/sets.ts'
import { UNIQUE_IDS } from '../../data/uniques.ts'
import type { CodexData, FoundSave } from '../../shared/growth.ts'
import type { SetPieceId, UniqueId } from '../../shared/growthIds.ts'
import type { DeepReadonly, Item } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import type { RunState } from '../pond/run.ts'

type Held = DeepReadonly<Pick<RunState, 'equipped' | 'bag' | 'growth'>>
const itemsOf = ({ equipped, bag, growth }: Held) => [
  ...[...Object.values(equipped), ...bag],
  ...[...Object.values(growth.worn), ...growth.stash],
]

export const pieceIdOf = ({ set, slot }: DeepReadonly<Item>): SetPieceId | null =>
  set ? pieceOf(set, slot) : null

/** 지금 가진 벌의 부위 */
export const piecesOf = (run: Held): SetPieceId[] =>
  itemsOf(run).flatMap((item) => (item?.set ? [pieceOf(item.set, item.slot)] : []))

const inOrder = (uniques: ReadonlySet<UniqueId>, pieces: ReadonlySet<SetPieceId>): FoundSave => ({
  uniques: UNIQUE_IDS.filter((id) => uniques.has(id)),
  pieces: SET_PIECES.flatMap(({ id }) => (pieces.has(id) ? [id] : [])),
})

/** 회차를 열 때 가진 것을 모두 적는다. 아무것도 없으면 칸도 없다 */
export function fillFound(run: RunState): void {
  const items = itemsOf(run)
  const { found } = run.growth
  const next = inOrder(
    new Set([...(found?.uniques ?? []), ...items.flatMap((item) => item?.unique ?? [])]),
    new Set([...(found?.pieces ?? []), ...piecesOf(run)]),
  )
  if (next.uniques.length + next.pieces.length > 0) run.growth.found = next
}

/** 장비 하나가 손에 들어왔다. 처음이면 적고 알린다 */
export function noteFound(ctx: SimContext, run: RunState, item: DeepReadonly<Item>): void {
  const { unique } = item
  const piece = pieceIdOf(item)
  const { uniques = [], pieces = [] } = run.growth.found ?? {}
  const isNew = (unique && !uniques.includes(unique)) || (piece && !pieces.includes(piece))
  if (!isNew) return
  run.growth.found = inOrder(
    new Set([...uniques, ...(unique ? [unique] : [])]),
    new Set([...pieces, ...(piece ? [piece] : [])]),
  )
  const { x, z } = ctx.state.player
  ctx.emit({ type: 'foundFirst', ...(unique && { unique }), ...(piece && { piece }), x, z })
}

export const codexOf = (found: DeepReadonly<FoundSave> | undefined): CodexData => ({
  uniques: UNIQUE_IDS.map((id) => ({ id, found: !!found?.uniques.includes(id) })),
  sets: SET_IDS.map((id) => ({
    id,
    pieces: SETS[id].slots.map((slot) => ({
      slot,
      found: !!found?.pieces.includes(pieceOf(id, slot)),
    })),
  })),
})
