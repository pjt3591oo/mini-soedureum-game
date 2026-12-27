// 시험과 봇이 쓰는 못골. 무대(app/pondStage.ts)처럼 문설주를 더한다. 문설주는 길의 폭 안에 서서 생성기가 놓지 않는다.
import { moduleAt } from '../../src/data/world/structures.ts'
import { VALLEY_LAYOUT } from '../../src/data/world/valleyLayout.ts'
import { VALLEY_TERRAINS } from '../../src/data/world/valleyTerrain.ts'
import { type GeneratedWorld, generateWorld } from '../../src/sim/world/generate.ts'
import { solidsOf } from '../../src/sim/world/place.ts'
import { buildColliderIndex } from '../../src/sim/world/spatialHash.ts'

export function createPondWorld(): GeneratedWorld {
  const made = generateWorld(VALLEY_LAYOUT, { terrains: VALLEY_TERRAINS })
  // 무대와 같은 쪽으로 돌린다. 반대로 돌리면 문설주의 자리가 소수점 끝에서 달라 화면의 판과 봇의 판이 갈린다
  const frames = VALLEY_LAYOUT.gates.flatMap(({ kind, at, facing }) => {
    const across = facing + (kind === 'coldGate' ? Math.PI / 2 : -Math.PI / 2)
    return solidsOf({ ...moduleAt('gateFrame', at, across), y: made.heightAt(at.x, at.z) })
  })
  const colliders = [...made.colliders, ...frames]
  return { ...made, colliders, queryColliders: buildColliderIndex(colliders) }
}
