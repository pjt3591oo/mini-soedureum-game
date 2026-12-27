// 넓힌 성장의 명령 가운데 장비, 가방, 물건의 가지. 값은 명령마다 스스로 다시 본다.
import type { GrowthCommand } from '../../shared/growth.ts'
import type { RejectReason } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import type { RunState } from '../pond/run.ts'
import {
  lockItem,
  moveItem,
  salvageMany,
  salvageTiers,
  setAutoSalvage,
  sortBag,
  unequip,
} from './bagWork.ts'
import { raiseTier, reforge } from './forge.ts'
import { consumeGood, consumeQuick, craftGood, setQuick } from './goodsWork.ts'
import { setLootFilter } from './sift.ts'

const TYPES = [
  ...(['unequip', 'moveItem', 'lockItem', 'sortBag', 'salvageMany', 'reforge'] as const),
  ...(['raiseTier', 'craftGood', 'setQuick', 'useQuick', 'useGood'] as const),
  ...(['setAutoSalvage', 'setLootFilter', 'salvageTiers'] as const),
]
export type ItemCommand = Extract<GrowthCommand, { type: (typeof TYPES)[number] }>

export const isItemCommand = (command: GrowthCommand): command is ItemCommand =>
  TYPES.some((type) => type === command.type)

export function applyItem(
  ctx: SimContext,
  run: RunState,
  command: ItemCommand,
): RejectReason | null {
  switch (command.type) {
    case 'unequip':
      return unequip(ctx, run, command.slot)
    case 'moveItem':
      return moveItem(ctx, run, command.from, command.to)
    case 'lockItem':
      return lockItem(ctx, run, command.at, command.locked)
    case 'sortBag':
      return sortBag(ctx, run, command.by, command.in)
    case 'salvageMany':
      return salvageMany(ctx, run, command.indices)
    case 'setAutoSalvage':
      return setAutoSalvage(run, command.upTo)
    case 'setLootFilter':
      return setLootFilter(ctx, run, command.show)
    case 'salvageTiers':
      return salvageTiers(ctx, run, command.upTo)
    case 'reforge':
      return reforge(ctx, run, command.at, command.affix)
    case 'raiseTier':
      return raiseTier(ctx, run, command.at)
    case 'craftGood':
      return craftGood(ctx, run, command.good, command.count)
    case 'setQuick':
      return setQuick(run, command.slot, command.good)
    case 'useQuick':
      return consumeQuick(ctx, run, command.slot)
    case 'useGood':
      return consumeGood(ctx, run, command.good)
  }
}
