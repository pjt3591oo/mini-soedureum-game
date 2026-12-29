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
  | 'mireLurker'
  | 'stumpling'
  | 'oilLeech'
  | 'icicleBack'
  | 'craneHook'
  | 'netCaster'
  | 'branchHorn'
  | 'slagRoller'
  | 'rimeStilt'
  | 'moldMaw'
  | 'shambler'
  | 'lunger'
  | 'needler'
  | 'lidbearer'
  | 'sparker'
  | 'crucibleRat'
  | 'sootSheet'
  | 'sootSweep'
/** `fill`은 졸개의 몫(비), `whole`은 졸개의 자리 하나를 받아 온전하게 서는 적이다 */
interface Cast {
  fill: Readonly<Partial<Record<Name, number>>>
  whole?: readonly EnemyId[]
}

/**
 * 지역마다 자리의 특성으로 두 묶음이고, 그 지역의 네 종만으로 거의 채운다. 비틀쇠와 뚜껑지기는 처음 손으로 놓은
 * 온전한 것이 이미 넉넉해 졸개로는 세우지 않는다. 다른 지역의 고유 종은 되울림에서만 온다
 */
const CASTS = {
  // ── 못골. 처음의 둘은 물밑이보다 먼저 만난다. 그물꾼은 뭍길의 뒤쪽부터 던진다 ──
  firstHops: { fill: { mudHopper: 7, gaffer: 3 } },
  firstGaffs: { fill: { gaffer: 5, mudHopper: 5 } },
  // 물가와 젖은 땅. 물밑이가 잠겨 있고 진흙뜀이가 뛴다
  shoals: { fill: { mireLurker: 4, mudHopper: 5, gaffer: 1 } },
  reeds: { fill: { mireLurker: 4, netCaster: 4, mudHopper: 1, gaffer: 1 } },
  // 마른 뭍. 갈고리꾼이 길을 막고 그물꾼이 그 뒤에서 던진다
  gaffers: { fill: { gaffer: 5, netCaster: 3, mudHopper: 2 } },
  hoppers: { fill: { mudHopper: 5, gaffer: 3, netCaster: 3, lunger: 1 } },
  // ── 숯막 숲 ──
  // 가마터와 장작 골목
  logs: { fill: { logThrower: 6, stumpling: 6, charHound: 4 }, whole: ['enemy.logThrower'] },
  kilns: { fill: { stumpling: 8, logThrower: 5, charHound: 2, sparker: 1 } },
  // 고사목이 빽빽한 자리. 그루터기가 나무 사이에 섞인다
  stumps: {
    fill: { stumpling: 6, charHound: 5, branchHorn: 3, lunger: 2 },
    whole: ['enemy.stumpling'],
  },
  thicket: { fill: { charHound: 6, stumpling: 4, branchHorn: 4, lunger: 2 } },
  // 트인 길목. 숯개가 돌고 가지뿔이가 들이받을 자리가 넓다
  hounds: {
    fill: { charHound: 9, branchHorn: 3, logThrower: 2, lunger: 2 },
    whole: ['enemy.charHound'],
  },
  wildfire: {
    fill: { charHound: 7, logThrower: 4, branchHorn: 3, lunger: 2 },
    whole: ['enemy.branchHorn'],
  },
  // ── 찌끼벌 ──
  // 수렁과 끊긴 기름 관의 곁
  leeches: { fill: { oilLeech: 9, spewer: 5, slagCrab: 2 } },
  oilMouths: { fill: { spewer: 7, oilLeech: 7, needler: 2 }, whole: ['enemy.spewer'] },
  // 마른 찌끼 언덕. 굴릴 덩이가 많다
  crabs: {
    fill: { slagCrab: 9, slagRoller: 3, oilLeech: 2, spewer: 1, needler: 1 },
    whole: ['enemy.slagCrab'],
  },
  slagSparks: { fill: { slagCrab: 6, slagRoller: 4, spewer: 2, oilLeech: 1, sparker: 3 } },
  slagShots: {
    fill: { slagCrab: 6, slagRoller: 5, spewer: 3, needler: 2 },
    whole: ['enemy.slagRoller'],
  },
  // ── 식은 능선 ──
  // 바람받이. 바람연이 바람을 타고 고드름등이 쏜다
  gusts: { fill: { galeKite: 10, icicleBack: 5, lunger: 1 }, whole: ['enemy.galeKite'] },
  icicles: { fill: { icicleBack: 6, galeKite: 6, rimeStilt: 3, needler: 1 } },
  // 바람이 가려진 단과 담 밑. 성에다리가 눈 위를 성큼성큼 건넌다
  bells: {
    fill: { frostBell: 8, rimeStilt: 4, icicleBack: 2, galeKite: 1, lunger: 1 },
    whole: ['enemy.frostBell'],
  },
  stillAir: {
    fill: { frostBell: 6, rimeStilt: 5, galeKite: 3, needler: 2 },
    whole: ['enemy.rimeStilt'],
  },
  ridgeSparks: { fill: { frostBell: 5, rimeStilt: 4, galeKite: 3, icicleBack: 1, sparker: 3 } },
  // ── 대주조당. 큰메꾼은 한 무리에 하나나 둘이다 ──
  // 안뜰의 틀 사이. 병사가 줄을 짓고 위에서 기중쇠가 떨어지고 버려진 틀이 입을 벌린다
  molds: {
    fill: { castGuard: 6, moldMaw: 5, craneHook: 4, sledger: 1 },
    whole: ['enemy.castGuard'],
  },
  gantry: {
    fill: { craneHook: 6, castGuard: 5, moldMaw: 4, sparker: 1 },
    whole: ['enemy.craneHook'],
  },
  // 트인 마당과 둘레길
  ranks: { fill: { castGuard: 12, craneHook: 2, moldMaw: 2 }, whole: ['enemy.castGuard'] },
  hammers: {
    fill: { castGuard: 8, moldMaw: 4, craneHook: 2, sledger: 1, lunger: 1 },
    whole: ['enemy.sledger'],
  },
  foundrySparks: {
    fill: { castGuard: 9, moldMaw: 3, craneHook: 2, sparker: 2 },
    whole: ['enemy.moldMaw'],
  },
  // ── 가라앉은 거리의 윗동네. 등불지기와 벽손은 한 무리에 하나나 둘이라 온전한 것으로만 세운다 ──
  // 골목을 메우고 달려드는 도가니쥐
  emberRats: { fill: { crucibleRat: 12, castGuard: 3 } },
  // 등불지기를 두른 병사들
  lampLine: { fill: { castGuard: 7, crucibleRat: 6, sootSheet: 2 }, whole: ['enemy.lampBearer'] },
  // 지붕 밑의 그을음꾼과 낮게 깔린 그을음보
  sootLanes: { fill: { sootSheet: 6, sootSweep: 4, crucibleRat: 5 } },
  // 광장과 다리를 지키는 줄
  streetRanks: { fill: { castGuard: 9, crucibleRat: 4, sootSheet: 2 }, whole: ['enemy.sledger'] },
} as const satisfies Record<string, Cast>
export type CastId = keyof typeof CASTS
export const castNamed = (id: CastId): Cast => CASTS[id]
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
  'pack.pondMixed': 'shoals',
  'pack.pondAfterVat': 'gaffers',
  'pack.pondBeforeMill': 'shoals',
  'pack.pondMill': 'gaffers',
  'pack.pondPathNear': 'hoppers',
  'pack.pondPathFar': 'gaffers',
  'pack.pondBeforeAltar': 'shoals',
  'pack.pondLast': 'shoals',
  'pack.more1': 'hoppers',
  'pack.more2': 'reeds',
  'pack.more3': 'shoals',
  'pack.more4': 'gaffers',
  'pack.more5': 'reeds',
  'pack.more6': 'hoppers',
  'pack.more7': 'hoppers',
  'pack.more55': 'reeds',
  'pack.more56': 'shoals',
  'pack.more57': 'reeds',
  'pack.more58': 'shoals',
  'pack.more59': 'reeds',
  'pack.more60': 'reeds',
  'pack.more61': 'shoals',
  'pack.more62': 'reeds',
  // ── region.greatFoundry ──
  'pack.ringFirst': 'ranks',
  'pack.ringSecond': 'foundrySparks',
  'pack.woodEdge': 'hammers',
  'pack.eastRingFirst': 'foundrySparks',
  'pack.eastRingSecond': 'foundrySparks',
  'pack.firstNeedler': 'ranks',
  'pack.northWestFirst': 'hammers',
  'pack.northWestSecond': 'hammers',
  'pack.northEastFirst': 'ranks',
  'pack.northEastSecond': 'ranks',
  'pack.northLink': 'foundrySparks',
  'pack.yardGate': 'gantry',
  'pack.yardHunt': 'foundrySparks',
  'pack.frameYard': 'gantry',
  'pack.frameChest': 'molds',
  'pack.yardWestWall': 'molds',
  'pack.yardWestStair': 'ranks',
  'pack.yardWestFrames': 'gantry',
  'pack.yardNorthWest': 'molds',
  'pack.yardNorthEast': 'gantry',
  'pack.yardEastFrames': 'molds',
  'pack.yardEastWall': 'molds',
  'pack.beforeBellVat': 'molds',
  'pack.yardSouthEast': 'gantry',
  'pack.yardWestMarch': 'gantry',
  'pack.yardEastMarch': 'gantry',
  'pack.more48': 'ranks',
  'pack.more49': 'ranks',
  'pack.more50': 'hammers',
  'pack.more51': 'foundrySparks',
  'pack.more52': 'molds',
  'pack.more53': 'ranks',
  'pack.more54': 'hammers',
  'pack.more82': 'hammers',
  'pack.more83': 'foundrySparks',
  'pack.more84': 'foundrySparks',
  'pack.more85': 'hammers',
  'pack.more86': 'ranks',
  'pack.more87': 'hammers',
  'pack.more88': 'foundrySparks',
  'pack.more89': 'hammers',
  'pack.more90': 'molds',
  'pack.more91': 'ranks',
  // ── region.charWood ──
  'pack.woodAfterBell': 'hounds',
  'pack.kilnYard': 'logs',
  'pack.kilnChest': 'kilns',
  'pack.outerRing': 'wildfire',
  'pack.outerRingEnd': 'hounds',
  'pack.woodNorth': 'hounds',
  'pack.beforeVat': 'wildfire',
  'pack.afterVat': 'hounds',
  'pack.beforeAltar': 'wildfire',
  'pack.afterAltar': 'hounds',
  'pack.logAlley': 'logs',
  'pack.logChest': 'kilns',
  'pack.ashPath': 'wildfire',
  'pack.woodSouth': 'wildfire',
  'pack.beforeYard': 'hounds',
  'pack.passWood': 'logs',
  'pack.more8': 'stumps',
  'pack.more9': 'thicket',
  'pack.more10': 'thicket',
  'pack.more11': 'kilns',
  'pack.more12': 'wildfire',
  'pack.more13': 'thicket',
  'pack.more14': 'thicket',
  'pack.more15': 'stumps',
  'pack.more16': 'stumps',
  'pack.more17': 'logs',
  'pack.more18': 'thicket',
  'pack.more19': 'stumps',
  'pack.more63': 'kilns',
  'pack.more64': 'logs',
  'pack.more65': 'kilns',
  'pack.more66': 'stumps',
  'pack.more67': 'logs',
  'pack.more68': 'kilns',
  // ── region.slagFlat ──
  'pack.slagAfterBell': 'crabs',
  'pack.ladleYard': 'slagSparks',
  'pack.ladleChest': 'slagShots',
  'pack.mirePath': 'crabs',
  'pack.mirePathEnd': 'slagSparks',
  'pack.slagMid': 'crabs',
  'pack.beforeSlagAltar': 'slagShots',
  'pack.afterSlagAltar': 'slagSparks',
  'pack.beforeRain': 'slagShots',
  'pack.lumpRoad': 'crabs',
  'pack.pipeYard': 'leeches',
  'pack.pipeChest': 'oilMouths',
  'pack.beforeKeeper': 'slagShots',
  'pack.keeperRoad': 'crabs',
  'pack.passSlag': 'oilMouths',
  'pack.more20': 'slagSparks',
  'pack.more21': 'slagSparks',
  'pack.more22': 'oilMouths',
  'pack.more23': 'leeches',
  'pack.more24': 'slagShots',
  'pack.more25': 'slagSparks',
  'pack.more26': 'oilMouths',
  'pack.more27': 'leeches',
  'pack.more28': 'oilMouths',
  'pack.more29': 'oilMouths',
  'pack.more30': 'leeches',
  'pack.more31': 'leeches',
  'pack.more69': 'leeches',
  'pack.more70': 'leeches',
  'pack.more71': 'oilMouths',
  'pack.more72': 'oilMouths',
  'pack.more73': 'leeches',
  'pack.more74': 'leeches',
  // ── region.coldRidge ──
  'pack.stepField': 'bells',
  'pack.buttressYard': 'ridgeSparks',
  'pack.buttressChest': 'bells',
  'pack.leewardPath': 'bells',
  'pack.terraceTop': 'ridgeSparks',
  'pack.windSteps': 'gusts',
  'pack.ribYard': 'icicles',
  'pack.ribChest': 'gusts',
  'pack.ribWind': 'icicles',
  'pack.beforeCinder': 'gusts',
  'pack.bellowsRoad': 'stillAir',
  'pack.outerStep': 'bells',
  'pack.outerRise': 'ridgeSparks',
  'pack.outerShelf': 'gusts',
  'pack.passWind': 'gusts',
  'pack.buttressLedge': 'stillAir',
  'pack.passSaddle': 'stillAir',
  'pack.passStep': 'ridgeSparks',
  'pack.more32': 'icicles',
  'pack.more33': 'gusts',
  'pack.more34': 'icicles',
  'pack.more35': 'bells',
  'pack.more36': 'bells',
  'pack.more37': 'ridgeSparks',
  'pack.more38': 'ridgeSparks',
  'pack.more39': 'bells',
  'pack.more40': 'bells',
  'pack.more41': 'bells',
  'pack.more42': 'stillAir',
  'pack.more43': 'stillAir',
  'pack.more44': 'ridgeSparks',
  'pack.more45': 'stillAir',
  'pack.more46': 'ridgeSparks',
  'pack.more47': 'bells',
  'pack.more75': 'gusts',
  'pack.more76': 'icicles',
  'pack.more77': 'icicles',
  'pack.more78': 'icicles',
  'pack.more79': 'stillAir',
  'pack.more80': 'stillAir',
  'pack.more81': 'stillAir',
}
