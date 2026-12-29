// 시험과 봇이 쓰는 스테이지의 땅. 무대(app/pondStage.ts)처럼 문설주를 더한다.
import { STAGE_MAPS } from '../../src/data/world/stages/index.ts'
import { moduleAt } from '../../src/data/world/structures.ts'
import type { StageId } from '../../src/shared/stages.ts'
import { type GeneratedWorld, generateWorld } from '../../src/sim/world/generate.ts'
import { solidsOf } from '../../src/sim/world/place.ts'
import { buildColliderIndex } from '../../src/sim/world/spatialHash.ts'

export function createStageWorld(id: StageId): GeneratedWorld {
  const { layout, terrains } = STAGE_MAPS[id]
  const made = generateWorld(layout, { terrains })
  const frames = layout.gates.flatMap(({ kind, at, facing }) => {
    const across = facing + (kind === 'coldGate' ? Math.PI / 2 : -Math.PI / 2)
    return solidsOf({ ...moduleAt('gateFrame', at, across), y: made.heightAt(at.x, at.z) })
  })
  const colliders = [...made.colliders, ...frames]
  return { ...made, colliders, queryColliders: buildColliderIndex(colliders) }
}
