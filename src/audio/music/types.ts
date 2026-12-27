// 악보와 연주기의 모양(06의 15.1절). 악보는 순수 데이터이고, 고르는 것과 치는 것을 나눈다.
import type { SimEvent } from '../../shared/types.ts'
import type { SimView } from '../../sim/view.ts'
import type { SoundPlace } from '../soundscape.ts'
import type { InstrumentId } from '../synth/instruments.ts'

/** 제목 / 다섯 지역 / 굴 / 가라앉은 거리 / 도편수 셋 / 옛 종지기 / 종의 혀의 두 막 / 쐐기 의식 / 엔딩과 결과 */
export const TUNE_IDS = [
  ...(['title', 'pond', 'wood', 'slag', 'ridge', 'yard', 'pit', 'street'] as const),
  ...(['charMother', 'cauldronKeeper', 'greatBellows', 'tongueOne', 'tongueTwo'] as const),
  ...(['oldRinger', 'wedge', 'ending'] as const),
] as const
export type TuneId = (typeof TUNE_IDS)[number]

/**
 * 따로 여닫는 겹. 모든 곡이 다 갖지는 않는다.
 * base 바탕 화음 / melody 가락 / pulse 잔잔한 움직임 / battle 보통 전투 / peril 정예, 제단의 끝 파도, 보스의
 * 뒤 막 / wedgeOne~Three 박은 쐐기마다 쌓이는 종
 */
export const LAYERS = [
  ...(['base', 'melody', 'pulse', 'battle', 'peril'] as const),
  ...(['wedgeOne', 'wedgeTwo', 'wedgeThree'] as const),
] as const
export type LayerId = (typeof LAYERS)[number]
export type LayerLevels = Readonly<Record<LayerId, number>>

export interface ScoreNote {
  /** 곡의 처음부터 센 박 */
  readonly beat: number
  /** 길이(박) */
  readonly beats: number
  /** 북과 쇠는 0 */
  readonly midi: number
  /** 0~1 */
  readonly gain: number
}

export interface ScorePart {
  readonly instrument: InstrumentId
  readonly layer: LayerId
  readonly gain: number
  /** −1~1 */
  readonly pan: number
  /** 음악의 방으로 보내는 양 0~1 */
  readonly wet: number
  /** 시작과 끝을 여닫는 초. 켜는 악기에 쓴다 */
  readonly attack: number
  readonly release: number
  /** `beat` 순서 */
  readonly notes: readonly ScoreNote[]
}

export interface Score {
  readonly id: TuneId
  /** 1분의 박. 박은 `ScoreNote.beat`의 단위다 */
  readonly bpm: number
  readonly beatsPerBar: number
  readonly bars: number
  /** 돌아갈 마디. null이면 한 번만 친다 */
  readonly loopTo: number | null
  readonly parts: readonly ScorePart[]
}

/** 지금 울려야 할 것 */
export interface MusicPlan {
  /** null이면 고요하다 */
  readonly tune: TuneId | null
  readonly layers: LayerLevels
  /** 곡이 바뀌는 때. `bar`는 치던 곡의 다음 마디, `now`는 바로 */
  readonly at: 'bar' | 'now'
  /** 앞의 곡이 사라지는 초 */
  readonly fade: number
}

/** 화면의 자리. `title`은 제목 화면이다 */
export type MusicScene = 'title' | 'game'

export interface MusicInput {
  readonly scene: MusicScene
  /** 제목 화면이면 null이어도 된다 */
  readonly view: SimView | null
  readonly events: readonly SimEvent[]
  /** 선 자리. 비탈 너머면 null이고 앞의 곡을 잇는다. `windZone`은 오지 않는다 */
  readonly place: SoundPlace | null
}

/** 뷰를 계획으로 바꾼다. AudioContext를 모르므로 Node에서 검사한다. 시간은 `view.time.tick`으로만 센다 */
export interface MusicDirector {
  read(input: MusicInput): MusicPlan
}

export interface NoteClip {
  readonly buffer: AudioBuffer
  /** 이어 켜는 음의 되풀이 구간(초) */
  readonly hold: { readonly from: number; readonly to: number } | null
}

/** 악보를 앞서 예약해 친다. 스스로 타이머를 갖지 않는다. 엔진이 깨어 있는 동안 0.1초마다 `tick`을 부른다 */
export interface MusicPlayer {
  setPlan(plan: MusicPlan): void
  tick(): void
  /** 예약한 것까지 모두 짧게 줄여 끈다 */
  stop(): void
  /** 지금 울리거나 예약된 음의 수 */
  readonly voiceCount: number
}

export interface MusicOut {
  /** 음악 갈래의 마른 길과, 음악의 방으로 가는 길 */
  readonly dry: AudioNode
  readonly wet: AudioNode
  /** `noteKey`로 찾는다. 아직 만들지 않았으면 undefined이고 그 음은 건너뛴다 */
  clip(key: string): NoteClip | undefined
}

export type CreateMusicDirector = () => MusicDirector
export type CreateMusicPlayer = (context: BaseAudioContext, out: MusicOut) => MusicPlayer
