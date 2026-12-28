// 직업 고르기의 한 장면을 화면(ui)과 그리기(render)가 함께 읽는 모양. app이 둘을 잇는다.
import type { JobId } from './jobs.ts'

/** 화면에서 인물 하나가 차지하는 자리. 창의 너비와 높이를 1로 잰다 */
export interface JobSpot {
  x: number
  top: number
  bottom: number
  /** 반폭 */
  half: number
}

export interface JobStage {
  choose(job: JobId): void
  /** 마우스가 가리킨 사람을 살짝 밝힌다 */
  point(job: JobId | null): void
  /** 글이 덮는 아래쪽의 몫 0~1. 발이 그 위에 오게 화각을 맞춘다 */
  reserve(bottom: number): void
  /** 그릴 때마다 `JOB_IDS`의 차례로 자리를 알린다. 첫 부름이 곧 준비가 끝난 때다. 배열을 다시 쓴다 */
  follow(listener: (spots: readonly JobSpot[]) => void): void
  /** 자원을 모두 풀고 게임의 장면으로 돌아간다 */
  close(): void
}

export interface JobStageOptions {
  job: JobId
  /** 움직임을 줄인다. 카메라와 인물이 옮겨 다니지 않는다 */
  calm: boolean
}
export type OpenJobStage = (options: JobStageOptions) => JobStage
