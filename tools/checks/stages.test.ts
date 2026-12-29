// 여섯 스테이지의 지도. 하나만 볼 때는 `pnpm exec vitest run tools/checks/stages.test.ts -t stage.pond`.
import { describe, expect, it } from 'vitest'
import { STAGE_MAPS } from '../../src/data/world/stages/index.ts'
import { STAGE_IDS } from '../../src/shared/stages.ts'
import { checkStage, walkable } from './stageRules.ts'
import { createStageWorld } from './stageWorld.ts'

describe.each(STAGE_IDS)('%s', (id) => {
  it('지도가 규칙을 지킨다', () => {
    const world = createStageWorld(id)
    const { layout } = STAGE_MAPS[id]
    const foes = world.spawns.reduce((sum, { members }) => sum + members.length, 0)
    console.info(
      `${id}: 걷는 땅 ${walkable(world)} m², 지점 ${layout.pois.length}, 무리 ${world.spawns.length}, 적 ${foes}`,
    )
    expect(checkStage(id, world)).toEqual([])
  }, 60_000)
})
