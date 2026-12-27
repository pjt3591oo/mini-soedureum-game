// 무리마다의 주인공(02의 9.8절). 졸개의 자리와 수와 순번은 그대로 두고 무엇이 설지만 정한다.
// 가까운 무리끼리는 다른 배역을 받는다. 처음 만나는 무리와 홀로 선 뚜껑지기에는 졸개가 없어 그대로다.
import type { EnemyId } from '../../shared/ids.ts'

type Name =
  | 'mudHopper'
  | 'gaffer'
  | 'charHound'
  | 'logThrower'
  | 'slagCrab'
  | 'spewer'
  | 'frostBell'
  | 'galeKite'
  | 'castGuard'
  | 'sledger'
  | 'shambler'
  | 'lunger'
  | 'needler'
  | 'lidbearer'
  | 'sparker'
/** `fill`은 졸개의 몫(비), `whole`은 졸개의 자리 하나를 받아 온전하게 서는 적이다 */
interface Cast {
  fill: Readonly<Partial<Record<Name, number>>>
  whole?: readonly EnemyId[]
}

const CASTS = {
  // ── 못골. 앞의 셋은 튐쇠와 뚜껑지기를 배우기 전이다 ──
  firstHops: { fill: { mudHopper: 7, gaffer: 2, shambler: 1 } },
  firstGaffs: { fill: { gaffer: 4, mudHopper: 4, shambler: 2 } },
  hoppers: { fill: { mudHopper: 8, gaffer: 1, lunger: 1 } },
  gaffers: { fill: { gaffer: 5, mudHopper: 2, lunger: 2, lidbearer: 1 } },
  pondMix: { fill: { mudHopper: 4, gaffer: 3, lunger: 2, shambler: 1 } },
  springs: { fill: { lunger: 4, mudHopper: 4, gaffer: 2 } },
  // ── 숯막 숲 ──
  hounds: {
    fill: { charHound: 10, logThrower: 2, lunger: 2, shambler: 2 },
    whole: ['enemy.charHound'],
  },
  logs: {
    fill: { logThrower: 5, charHound: 5, lunger: 3, shambler: 3 },
    whole: ['enemy.logThrower'],
  },
  wildfire: { fill: { charHound: 7, logThrower: 3, lunger: 5, shambler: 1 } },
  woodMix: { fill: { charHound: 5, logThrower: 4, mudHopper: 4, shambler: 2 } },
  // ── 찌끼벌 ──
  crabs: { fill: { slagCrab: 9, spewer: 2, needler: 2, shambler: 3 }, whole: ['enemy.slagCrab'] },
  spewers: { fill: { spewer: 5, slagCrab: 5, needler: 3, shambler: 3 }, whole: ['enemy.spewer'] },
  slagSparks: { fill: { slagCrab: 6, spewer: 3, sparker: 6, shambler: 1 } },
  slagShots: { fill: { slagCrab: 6, spewer: 4, needler: 3, lidbearer: 2, shambler: 1 } },
  // ── 식은 능선 ──
  kites: { fill: { galeKite: 9, frostBell: 2, lunger: 3, shambler: 2 }, whole: ['enemy.galeKite'] },
  bells: {
    fill: { frostBell: 6, galeKite: 4, needler: 3, shambler: 3 },
    whole: ['enemy.frostBell'],
  },
  ridgeMix: { fill: { galeKite: 5, frostBell: 5, lunger: 4, needler: 2 } },
  ridgeSparks: { fill: { galeKite: 5, frostBell: 4, sparker: 6, shambler: 1 } },
  // ── 대주조당. 큰메꾼은 한 무리에 하나나 둘이다 ──
  ranks: {
    fill: { castGuard: 11, needler: 2, lunger: 1, shambler: 2 },
    whole: ['enemy.castGuard'],
  },
  hammers: { fill: { castGuard: 9, sledger: 1, lunger: 3, shambler: 3 }, whole: ['enemy.sledger'] },
  foundrySparks: { fill: { castGuard: 9, sparker: 6, needler: 1 } },
  foundryMix: {
    fill: { castGuard: 9, needler: 3, lunger: 3, shambler: 1 },
    whole: ['enemy.sledger'],
  },
} as const satisfies Record<string, Cast>
export type CastId = keyof typeof CASTS
export const castOf = (id: string): Cast | null => (id in CAST_OF ? CASTS[CAST_OF[id]] : null)

/** 졸개 `count`체를 비대로 나눈다. 남는 자리는 나머지가 큰 것부터 받는다 */
export function fillOf({ fill }: Cast, count: number): EnemyId[] {
  const parts = Object.entries(fill).map(([name, share]) => ({
    id: `enemy.${name}` as EnemyId,
    share,
  }))
  const total = parts.reduce((sum, { share }) => sum + share, 0)
  const rows = parts.map(({ id, share }) => {
    const exact = (count * share) / total
    return { id, count: Math.floor(exact), rest: exact % 1 }
  })
  let left = count - rows.reduce((sum, row) => sum + row.count, 0)
  for (const row of [...rows].sort((a, b) => b.rest - a.rest)) if (left-- > 0) row.count += 1
  return rows.flatMap((row) => Array<EnemyId>(row.count).fill(row.id))
}

const CAST_OF: Readonly<Record<string, CastId>> = {
  // ── region.pondVillage ──
  'pack.pondSecond': 'firstHops',
  'pack.pondGate': 'firstGaffs',
  'pack.pondMixed': 'firstHops',
  'pack.pondAfterVat': 'firstGaffs',
  'pack.pondBeforeMill': 'firstHops',
  'pack.pondMill': 'hoppers',
  'pack.pondPathNear': 'gaffers',
  'pack.pondPathFar': 'hoppers',
  'pack.pondBeforeAltar': 'springs',
  'pack.pondLast': 'hoppers',
  'pack.more1': 'gaffers',
  'pack.more2': 'pondMix',
  'pack.more3': 'pondMix',
  'pack.more4': 'gaffers',
  'pack.more5': 'springs',
  'pack.more6': 'pondMix',
  'pack.more7': 'hoppers',
  'pack.more55': 'springs',
  'pack.more56': 'pondMix',
  'pack.more57': 'hoppers',
  'pack.more58': 'gaffers',
  'pack.more59': 'pondMix',
  'pack.more60': 'springs',
  'pack.more61': 'springs',
  'pack.more62': 'gaffers',
  // ── region.greatFoundry ──
  'pack.ringFirst': 'ranks',
  'pack.ringSecond': 'hammers',
  'pack.woodEdge': 'foundryMix',
  'pack.eastRingFirst': 'ranks',
  'pack.eastRingSecond': 'slagSparks',
  'pack.firstNeedler': 'ranks',
  'pack.northWestFirst': 'hammers',
  'pack.northWestSecond': 'foundrySparks',
  'pack.northEastFirst': 'ranks',
  'pack.northEastSecond': 'ranks',
  'pack.northLink': 'ridgeSparks',
  'pack.yardGate': 'foundrySparks',
  'pack.yardHunt': 'hammers',
  'pack.frameYard': 'foundryMix',
  'pack.frameChest': 'ranks',
  'pack.yardWestWall': 'foundrySparks',
  'pack.yardWestStair': 'foundryMix',
  'pack.yardWestFrames': 'ranks',
  'pack.yardNorthWest': 'hammers',
  'pack.yardNorthEast': 'foundrySparks',
  'pack.yardEastFrames': 'hammers',
  'pack.yardEastWall': 'ranks',
  'pack.beforeBellVat': 'foundrySparks',
  'pack.yardSouthEast': 'foundryMix',
  'pack.yardWestMarch': 'hammers',
  'pack.yardEastMarch': 'foundryMix',
  'pack.more48': 'ranks',
  'pack.more49': 'foundryMix',
  'pack.more50': 'hammers',
  'pack.more51': 'ranks',
  'pack.more52': 'hammers',
  'pack.more53': 'foundrySparks',
  'pack.more54': 'foundrySparks',
  'pack.more82': 'foundrySparks',
  'pack.more83': 'foundrySparks',
  'pack.more84': 'foundryMix',
  'pack.more85': 'foundryMix',
  'pack.more86': 'foundrySparks',
  'pack.more87': 'hammers',
  'pack.more88': 'foundryMix',
  'pack.more89': 'hammers',
  'pack.more90': 'foundryMix',
  'pack.more91': 'ranks',
  // ── region.charWood ──
  'pack.woodAfterBell': 'hounds',
  'pack.kilnYard': 'logs',
  'pack.kilnChest': 'wildfire',
  'pack.outerRing': 'woodMix',
  'pack.outerRingEnd': 'hounds',
  'pack.woodNorth': 'hounds',
  'pack.beforeVat': 'logs',
  'pack.afterVat': 'wildfire',
  'pack.beforeAltar': 'woodMix',
  'pack.afterAltar': 'logs',
  'pack.logAlley': 'wildfire',
  'pack.logChest': 'woodMix',
  'pack.ashPath': 'hounds',
  'pack.woodSouth': 'logs',
  'pack.beforeYard': 'hounds',
  'pack.passWood': 'woodMix',
  'pack.more8': 'logs',
  'pack.more9': 'wildfire',
  'pack.more10': 'logs',
  'pack.more11': 'hounds',
  'pack.more12': 'woodMix',
  'pack.more13': 'woodMix',
  'pack.more14': 'wildfire',
  'pack.more15': 'logs',
  'pack.more16': 'hounds',
  'pack.more17': 'hounds',
  'pack.more18': 'logs',
  'pack.more19': 'wildfire',
  'pack.more63': 'woodMix',
  'pack.more64': 'hounds',
  'pack.more65': 'wildfire',
  'pack.more66': 'woodMix',
  'pack.more67': 'wildfire',
  'pack.more68': 'woodMix',
  // ── region.slagFlat ──
  'pack.slagAfterBell': 'crabs',
  'pack.ladleYard': 'spewers',
  'pack.ladleChest': 'slagSparks',
  'pack.mirePath': 'slagShots',
  'pack.mirePathEnd': 'crabs',
  'pack.slagMid': 'crabs',
  'pack.beforeSlagAltar': 'spewers',
  'pack.afterSlagAltar': 'slagSparks',
  'pack.beforeRain': 'slagShots',
  'pack.lumpRoad': 'spewers',
  'pack.pipeYard': 'slagSparks',
  'pack.pipeChest': 'slagShots',
  'pack.beforeKeeper': 'crabs',
  'pack.keeperRoad': 'slagSparks',
  'pack.passSlag': 'spewers',
  'pack.more20': 'crabs',
  'pack.more21': 'slagSparks',
  'pack.more22': 'spewers',
  'pack.more23': 'crabs',
  'pack.more24': 'slagShots',
  'pack.more25': 'spewers',
  'pack.more26': 'slagShots',
  'pack.more27': 'crabs',
  'pack.more28': 'slagSparks',
  'pack.more29': 'spewers',
  'pack.more30': 'spewers',
  'pack.more31': 'slagShots',
  'pack.more69': 'crabs',
  'pack.more70': 'slagShots',
  'pack.more71': 'slagShots',
  'pack.more72': 'crabs',
  'pack.more73': 'slagSparks',
  'pack.more74': 'slagSparks',
  // ── region.coldRidge ──
  'pack.stepField': 'kites',
  'pack.buttressYard': 'bells',
  'pack.buttressChest': 'ridgeMix',
  'pack.leewardPath': 'ridgeSparks',
  'pack.terraceTop': 'kites',
  'pack.windSteps': 'bells',
  'pack.ribYard': 'bells',
  'pack.ribChest': 'ridgeMix',
  'pack.ribWind': 'kites',
  'pack.beforeCinder': 'bells',
  'pack.bellowsRoad': 'ridgeMix',
  'pack.outerStep': 'ridgeSparks',
  'pack.outerRise': 'kites',
  'pack.outerShelf': 'ridgeMix',
  'pack.passWind': 'bells',
  'pack.buttressLedge': 'ridgeSparks',
  'pack.passSaddle': 'ridgeSparks',
  'pack.passStep': 'bells',
  'pack.more32': 'kites',
  'pack.more33': 'ridgeSparks',
  'pack.more34': 'kites',
  'pack.more35': 'bells',
  'pack.more36': 'ridgeSparks',
  'pack.more37': 'kites',
  'pack.more38': 'ridgeSparks',
  'pack.more39': 'kites',
  'pack.more40': 'ridgeMix',
  'pack.more41': 'ridgeMix',
  'pack.more42': 'ridgeSparks',
  'pack.more43': 'ridgeSparks',
  'pack.more44': 'bells',
  'pack.more45': 'ridgeMix',
  'pack.more46': 'bells',
  'pack.more47': 'bells',
  'pack.more75': 'ridgeMix',
  'pack.more76': 'ridgeMix',
  'pack.more77': 'kites',
  'pack.more78': 'ridgeSparks',
  'pack.more79': 'ridgeSparks',
  'pack.more80': 'kites',
  'pack.more81': 'ridgeMix',
}
