// 모든 곡(06의 15.1절). 고르는 것은 director.ts, 치는 것은 player.ts다.
import { FIGHT_TUNES } from './fightTunes.ts'
import { PLACE_TUNES } from './placeTunes.ts'
import type { Score, TuneId } from './types.ts'

export const SCORES: Readonly<Record<TuneId, Score>> = { ...PLACE_TUNES, ...FIGHT_TUNES }
