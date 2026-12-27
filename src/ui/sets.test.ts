import { expect, test } from 'vitest'
import { SET_IDS, SETS } from '../data/sets.ts'
import { SKILLS } from '../data/skills.ts'
import { SKILL_BRANCHES } from '../shared/growthIds.ts'
import type { SkillId } from '../shared/ids.ts'
import type { Item } from '../shared/types.ts'
import { isBetter as simBetter } from '../sim/growth/gear.ts'
import { bulkCells } from '../sim/growth/sift.ts'
import { createNewSave } from '../sim/save/schema.ts'
import type { RunView } from '../sim/view.ts'
import { artOf } from './art.tsx'
import { itemName } from './gear.ts'
import { sayIfAny } from './pondStrings.ko.ts'
import { BULK, isBetter, salvageMany } from './tidy/tidyModel.ts'

const item = (over: Partial<Item> = {}): Item => ({
  ...{ slot: 'slot.apron', tier: 'blackIron', itemLevel: 1, affixes: [] },
  ...over,
})

test('벌마다 이름, 두 효과, 문장, 부위의 그림이 있다', () => {
  for (const set of SET_IDS) {
    for (const key of [set, `${set}.piece`, `${set}.2`, `${set}.4`])
      expect(sayIfAny(key)).toBeTruthy()
    expect(artOf(set), set).toBeTruthy()
    for (const slot of SETS[set].slots) {
      const looks = slot === 'slot.head' ? ['head.broad', 'head.pick', 'head.twin'] : [slot]
      for (const look of looks) expect(artOf(`${set}.${look}`), `${set}.${look}`).toBeTruthy()
    }
  }
  expect(itemName(item({ tier: 'quenchSteel', set: 'set.twiceQuenched' }))).toBe(
    '두 번 담근 앞치마',
  )
})

test('스킬마다 짧은 이름이 네 자를 넘지 않고, 갈래 셋에 이름과 효과와 그림이 있다', () => {
  for (const id of Object.keys(SKILLS) as SkillId[]) {
    const short = sayIfAny(`${id}.short`)
    expect(short, id).toBeTruthy()
    expect(short?.length, id).toBeLessThanOrEqual(4)
    for (const branch of SKILL_BRANCHES) {
      expect(sayIfAny(`branch.${id}.${branch}`), `${id}.${branch}`).toBeTruthy()
      expect(sayIfAny(`branch.${id}.${branch}.effect`), `${id}.${branch}`).toBeTruthy()
      expect(artOf(`branch.${id}.${branch}`), `${id}.${branch}`).toBeTruthy()
    }
  }
})

test('나은 것과 한꺼번에 분해할 칸의 셈이 sim과 같다', () => {
  const { equipped } = createNewSave(1)
  const affix = { id: 'affix.armor', value: 1 } as unknown as Item['affixes'][number]
  const bag = [
    item(),
    item({ itemLevel: 9 }),
    item({ tier: 'brass', affixes: [affix] }),
    item({ slot: 'slot.belt' }),
    item({ locked: true }),
    item({ tier: 'quenchSteel', set: 'set.longChain' }),
    item({ tier: 'quenchSteel' }),
    null,
  ]
  const run = { equipped, bag, growth: { worn: {} } } as unknown as RunView
  for (const each of bag) if (each) expect(isBetter(run, each)).toBe(simBetter(run as never, each))
  for (const upTo of BULK) {
    expect(salvageMany(run, upTo).indices).toEqual(bulkCells(run as never, upTo))
  }
})
