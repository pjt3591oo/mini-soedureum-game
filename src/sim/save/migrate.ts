// 옛 저장을 지금 형식으로 한 단계씩 올린다(06의 12.5절).
import { SAVE_VERSION } from './schema.ts'

/** 버전 n의 자료를 n+1로 바꾸는 순수 함수. 받은 자료를 고치지 않고, 읽을 수 없으면 던진다 */
export type Migration = (old: Readonly<Record<string, unknown>>) => Record<string, unknown>

/** `MIGRATIONS[n]`은 버전 n에서 올린다. 생성점 번호가 바뀌는 단계는 `world.deadElites`를 비운다 */
export const MIGRATIONS: Readonly<Record<number, Migration>> = {}

export function migrate(
  old: Readonly<Record<string, unknown>>,
  from: number,
  steps: Readonly<Record<number, Migration>> = MIGRATIONS,
  target: number = SAVE_VERSION,
): Record<string, unknown> {
  let data: Record<string, unknown> = { ...old }
  for (let version = from; version < target; version++) {
    const step = steps[version]
    if (!step) throw new Error(`버전 ${version}에서 올리는 단계가 없다`)
    data = { ...step(data), version: version + 1 }
  }
  return data
}
