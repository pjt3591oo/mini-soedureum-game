// 동시 발음의 규칙(06의 15.3절). 무엇을 울리고 무엇을 끊을지만 정한다.
import { CUE_PRIORITIES, type CueId, SOUND_CUES } from '../data/soundCues.ts'
import { nextInt, type RngState } from '../shared/rng.ts'

export const VOICE_LIMIT = 24

interface Voice {
  cue: CueId
}

const rankOf = ({ cue }: Voice) => CUE_PRIORITIES.indexOf(SOUND_CUES[cue].priority)

/**
 * 새 소리의 자리를 만든다. `voices`는 오래된 것부터이고, 돌려준 것을 끊어야 한다.
 * 모두 새 소리보다 급하면 null이다.
 */
export function makeRoom<V extends Voice>(voices: readonly V[], cue: CueId): V[] | null {
  const same = voices.filter((voice) => voice.cue === cue)
  const { most } = SOUND_CUES[cue]
  if (same.length >= most) return same.slice(0, same.length - most + 1)
  if (voices.length < VOICE_LIMIT) return []
  const least = voices.reduce((low, voice) => (rankOf(voice) < rankOf(low) ? voice : low))
  return rankOf(least) > rankOf({ cue }) ? null : [least]
}

/**
 * 같은 소리의 벌을 고른다. 바로 앞에 울린 벌은 피한다. 아직 만들지 않은 벌이면 첫 벌이다.
 * 난수는 소리만 쓰는 스트림이라 큐를 고르는 차례를 건드리지 않는다
 */
export function createTakePicker(rng: RngState) {
  const last = new Map<string, number>()
  return (key: string, takes: number, isMade: (take: number) => boolean): number => {
    if (takes <= 1) return 0
    const before = last.get(key)
    let take = nextInt(rng, before === undefined ? takes : takes - 1)
    if (before !== undefined && take >= before) take += 1
    if (!isMade(take)) take = 0
    last.set(key, take)
    return take
  }
}
