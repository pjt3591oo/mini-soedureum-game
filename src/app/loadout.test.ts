import { expect, test } from 'vitest'
import { DEFAULT_LOADOUT, LOADOUT_HEADS, LOADOUT_RATTLES } from '../data/loadout.ts'
import { loadLoadout, loadoutCommands, saveLoadout } from './loadout.ts'
import { createArenaStage } from './session.ts'

const storeOf = (first: string | null = null) => {
  let value = first
  return {
    getItem: () => value,
    setItem: (_: string, next: string) => {
      value = next
    },
  }
}

test('고른 조합을 다시 읽는다', () => {
  const store = storeOf()
  const chosen = { head: 'head.twin', rattle: 'rattle.twiceQuench' } as const
  saveLoadout(store, chosen)
  expect(loadLoadout(store)).toEqual(chosen)
})

test.each([null, '', 'null', '[]', '{"head":"head.axe","rattle":3}'])(
  '%j이면 기본 조합으로 시작한다',
  (saved) => {
    expect(loadLoadout(storeOf(saved))).toEqual(DEFAULT_LOADOUT)
  },
)

test('저장이 막혀도 던지지 않는다', () => {
  const store = {
    getItem: () => null,
    setItem: () => {
      throw new Error('가득 찼다')
    },
  }
  expect(() => saveLoadout(store, DEFAULT_LOADOUT)).not.toThrow()
})

test('화면에 있는 조합은 모두 멈춘 채로 바꿔 낄 수 있다', () => {
  const { sim } = createArenaStage(1, 'low')
  for (const head of LOADOUT_HEADS) {
    for (const rattle of LOADOUT_RATTLES) {
      sim.applyPaused(loadoutCommands({ head, rattle }))
      expect(sim.view.player.head).toBe(head)
      expect(sim.view.player.wornRattles).toEqual([rattle])
    }
  }
})
