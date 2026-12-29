// 색 상수. hex의 정본은 04의 6절, 장면 선형 입력은 05의 5.1절이다.
import type { GlowId } from '../../shared/goals.ts'
import type { RegionId } from '../../shared/ids.ts'
import type { StageId } from '../../shared/stages.ts'
import { hexToLinear, normalizeLuminance, type Rgb } from '../post/toneMap.ts'

/** 알베도(선형) */
export const ALBEDO = {
  stone: hexToLinear('#605C57'),
  /** 마당 밖의 비보행 땅. 출력 명도 8~20(04의 5.2절)이 되도록 돌의 절반쯤으로 둔다 */
  soil: [0.049, 0.05, 0.049],
  iron: hexToLinear('#2A2D33'),
  shellUpper: hexToLinear('#8C8D84'),
  playerCloth: hexToLinear('#CDBBA4'),
  /** 앞치마와 자루 */
  leather: hexToLinear('#5A4230'),
  /** 종메 자루 */
  wood: hexToLinear('#8A6A48'),
  trousers: hexToLinear('#3A3029'),
  /** 굳은 왼팔과 메머리 */
  ironArm: hexToLinear('#6A7078'),
  brass: hexToLinear('#A8843C'),
} as const satisfies Record<string, Rgb>

/** 물목 마을 사람들(04의 10.6절). 살빛과, 물에 바랜 천 */
export const FOLK_PAINTS = {
  skin: hexToLinear('#C99A78'),
  skinWarm: hexToLinear('#B07E5C'),
  hairDark: hexToLinear('#3A2C24'),
  hairGray: hexToLinear('#8C877F'),
  hairWhite: hexToLinear('#D8D2C6'),
  dark: hexToLinear('#1C1715'),
  linen: hexToLinear('#C9BBA2'),
  madder: hexToLinear('#8E4B3E'),
  ochre: hexToLinear('#B08A4E'),
  moss: hexToLinear('#66745A'),
  rust: hexToLinear('#8A5F44'),
  indigo: hexToLinear('#4A566B'),
  umber: hexToLinear('#6E5A49'),
  slate: hexToLinear('#53656B'),
  soot: hexToLinear('#4A4440'),
  wool: hexToLinear('#B3A996'),
  straw: hexToLinear('#B59C68'),
  hide: hexToLinear('#7A5236'),
  iron: hexToLinear('#7C828A'),
  brass: hexToLinear('#C09A4C'),
  lamp: hexToLinear('#D9B08C'),
} as const satisfies Record<string, Rgb>

/**
 * 지역의 새 적(04의 10.7절). 그을린 쇠, 녹, 재, 젖은 진흙의 낮은 채도다.
 * 갈리는 것은 윤곽과 밝고 어두움이고, 눈에 띄는 색(moss, patina, dye)은 작은 얼룩에만 쓴다
 */
export const FOE_PAINTS = {
  mud: hexToLinear('#5A4E42'),
  moss: hexToLinear('#56603C'),
  reed: hexToLinear('#4A524F'),
  hat: hexToLinear('#A89A7C'),
  char: hexToLinear('#262324'),
  log: hexToLinear('#96805F'),
  bark: hexToLinear('#4A3E35'),
  crab: hexToLinear('#5E4E49'),
  copper: hexToLinear('#6E5341'),
  patina: hexToLinear('#4C6A60'),
  frost: hexToLinear('#929CA6'),
  ice: hexToLinear('#BFC8CE'),
  sail: hexToLinear('#B3AA98'),
  dye: hexToLinear('#7A4A80'),
  cast: hexToLinear('#696C6E'),
  blued: hexToLinear('#454A52'),
  // 가라앉은 거리(04의 10.8절). 앞의 것보다 더 어둡다
  coat: hexToLinear('#35312F'),
  clay: hexToLinear('#5B4A41'),
  bronze: hexToLinear('#5E4C35'),
  ash: hexToLinear('#7C776F'),
  slag: hexToLinear('#4B4746'),
  // 지역에 하나씩 사는 다섯 종과 네 종의 지역 조각(04의 10.7절)
  oil: hexToLinear('#2C2622'),
  sludge: hexToLinear('#6B5231'),
  hoar: hexToLinear('#4C5866'),
  crust: hexToLinear('#6B5142'),
} as const satisfies Record<string, Rgb>

/** 적의 허리 아래(04의 11.2절). 매질마다 몸색과 거칠기가 다르다 */
export const MEDIUM_BODY = {
  water: { color: hexToLinear('#2B3A42'), rough: 0.4 },
  oil: { color: hexToLinear('#2B2016'), rough: 0.35 },
  ash: { color: hexToLinear('#9A9894'), rough: 0.95 },
} as const

/** 빛나지 않는 입자의 알베도 */
export const MATTER = {
  steam: [0.74, 0.8, 0.8],
  smoke: [0.1, 0.095, 0.09],
  rust: hexToLinear('#7A4A32'),
  dust: hexToLinear('#8A8278'),
  // 부서진 몸의 재료. 몸의 색(FOE_PAINTS)처럼 어둡고 옅다
  mud: hexToLinear('#4A4032'),
  char: hexToLinear('#24211F'),
  ice: hexToLinear('#8FA3AD'),
  wood: hexToLinear('#7A5F42'),
  cloth: hexToLinear('#5E584E'),
} as const satisfies Record<string, Rgb>

/** 바닥에 닿은 곳에 섞는 그을음. 안개색 `#0E131C`의 알베도다 */
export const FOG_ALBEDO = hexToLinear('#0E131C')

/** 정적 소품의 재료. 청동은 검게 그을어 메머리의 황동보다 어둡고, 녹청은 `tealLeakPct`에 걸리지 않게 가라앉힌다 */
export const PROP_PAINTS = {
  stone: ALBEDO.stone,
  soot: FOG_ALBEDO,
  bronze: hexToLinear('#5F4A34'),
  patina: hexToLinear('#4C6A60'),
  iron: hexToLinear('#4A4744'),
  ash: hexToLinear('#77736D'),
} as const satisfies Record<string, Rgb>

/** 못골의 시설과 건물(build/pondMesh.ts). 빛나는 재료는 빛의 색이다 */
export const POND_PAINTS = {
  ...PROP_PAINTS,
  brass: ALBEDO.brass,
  /** 물에 오래 잠겼던 검은 나무 */
  wood: hexToLinear('#5E4B3A'),
  plant: hexToLinear('#3F4F45'),
  /** 통에 담긴 것은 매질의 광택색이다(04의 6.4절) */
  water: hexToLinear('#7C8896'),
  oil: hexToLinear('#9A7B52'),
  /** 고정 불빛과 같은 색 */
  fire: hexToLinear('#D9B08C'),
  ember: hexToLinear('#C79A78'),
  /** 마을의 천. 물에 바래 모두 채도가 낮다 */
  linen: hexToLinear('#A89A80'),
  dyed: hexToLinear('#74493D'),
  moss: hexToLinear('#5C6652'),
  sack: hexToLinear('#8E7651'),
  hide: hexToLinear('#5F412C'),
  clay: hexToLinear('#8A5B42'),
  glass: hexToLinear('#5F7F7C'),
  char: hexToLinear('#262324'),
  /** 식은 능선의 눈과 언 물. 재 섞인 눈이라 희지 않다 */
  snow: hexToLinear('#9BA2A8'),
  ice: hexToLinear('#74878F'),
  coal: [1, 0.2, 0.035],
  sky: hexToLinear('#8FA3BE'),
  /** 백열로 넘어가기 전의 쇳물 */
  melt: [1, 0.3, 0.045],
  /** 04의 6.2절 열색의 장면 선형을 가장 큰 값으로 나눈 것 */
  heats: [
    [1, 0.133, 0.046],
    [1, 0.101, 0],
    [1, 0.23, 0],
  ],
} as const satisfies Record<string, Rgb | readonly Rgb[]>

/** 발광과 표식의 입력. 음수를 자르지 않는다 */
export const EMISSIVE = {
  black: [0.196, 0.026, 0.009],
  red: [0.74, 0.075, -0.005],
  yellow: [1.365, 0.314, -0.014],
  /** 달빛색의 출력. 톤매핑 식을 맞추는 테스트만 쓴다 */
  moon: [0.186, 0.313, 0.815],
  waterSheen: [0.287, 0.429, 0.761],
  oilSheen: [0.269, 0.167, 0.077],
  ash: [0.26, 0.252, 0.236],
  accent: [0.743, 1.054, 1.897],
  darkNavy: [0.013, 0.016, 0.023],
  telegraphDark: [0.007, 0.033, 0.028],
  telegraph: [-0.27, 1.15, 0.56],
  signal: [1.05, 0.92, 0.62],
} as const satisfies Record<string, Rgb>

/**
 * 벼림빛 여덟(04의 6.3절). 색조만 정하고 밝기는 열 단계가 정한다. 예고 `#62E8CE`(색조 168도)와 40도 안쪽이거나
 * 핏빛과 주황에 든 것은 비켜 놓았다. 무기는 actors의 `heatColor`, 휘두름 자국은 vfx가 읽는다
 */
export const GLOWS = {
  'glow.verdigris': hexToLinear('#78A464'),
  'glow.moonSilver': hexToLinear('#B9C4DA'),
  'glow.ink': hexToLinear('#5E4A8C'),
  'glow.strawfire': hexToLinear('#C9AE4E'),
  'glow.moss': hexToLinear('#87903F'),
  'glow.frost': hexToLinear('#6F9BD0'),
  'glow.bone': hexToLinear('#DACBA6'),
  'glow.duskIron': hexToLinear('#A8667F'),
} as const satisfies Record<GlowId, Rgb>

/** 점광의 색. 휘도를 맞춰 쓴다 */
export const POINT_LIGHT = {
  /** 푸른 달빛과 겹친 바닥이 보라로 뜨지 않게 적열보다 주황 쪽에 둔다 */
  red: hexToLinear('#EA7A34'),
  white: hexToLinear('#FFF3D2'),
} as const satisfies Record<string, Rgb>

/** 지역의 하늘빛과 달빛은 색만 쓰고(휘도 1), 안개는 장면 선형이다 */
export interface RegionAirColor {
  readonly sky: Rgb
  readonly moon: Rgb
  readonly fog: Rgb
}
const air = (sky: string, moon: string, fog: Rgb): RegionAirColor => ({
  ...{
    sky: normalizeLuminance(hexToLinear(sky)),
    moon: normalizeLuminance(hexToLinear(moon)),
    fog,
  },
})
/** 스테이지의 땅마다의 공기(04의 9.3절). 안개 옆의 hex는 화면에 나오는 색이다. 그을음 둑의 검은 색은 shaders/bank.glsl에 있다 */
export const REGION_AIR = {
  // 젖은 새벽 못가. 물이끼가 도는 회록색, 안개 #3C4542
  'region.pondVillage': air('#838F88', '#ABB8B0', [0.0609, 0.0747, 0.0699]),
  // 타고 남은 숲. 흰 재와 검은 숯의 무채색, 안개 #4C4B49
  'region.charWood': air('#8B8A88', '#B6B4B0', [0.0843, 0.0826, 0.0792]),
  // 기름과 녹. 그을린 연기로 덮인 탁한 황갈색, 안개 #443C31
  'region.slagFlat': air('#93866F', '#B3A182', [0.0747, 0.0621, 0.0464]),
  // 서리와 바람. 가장 밝고 찬 강철빛, 안개 #5A636B
  'region.coldRidge': air('#8A97A2', '#BAC7D2', [0.1034, 0.1215, 0.1391]),
  // 식은 주조소. 검은 쇳빛에 먼 잉걸이 밴 어둠과 바랜 청동의 달빛, 안개 #302725
  'region.greatFoundry': air('#867A73', '#ADA288', [0.0496, 0.0376, 0.0351]),
  // 가라앉은 거리의 위. 물에 잠긴 돌과 식은 등의 청회색, 안개 #31373D
  'region.sunkenStreet': air('#7A8694', '#A3B0BE', [0.0481, 0.0564, 0.0652]),
} as const satisfies Record<RegionId, RegionAirColor>
/** 스테이지마다의 마을. 제 땅의 공기에 화덕과 등의 온기가 섞인다. 땅보다 조금 따뜻하고 덜 짙다 */
export const VILLAGE_AIR = {
  // 화덕과 짚, 안개 #44463F
  'stage.pond': air('#8C8A7C', '#B8B29E', [0.0726, 0.0758, 0.0648]),
  // 숯가마의 잉걸, 안개 #504A44
  'stage.charWood': air('#948A80', '#BDB2A6', [0.0914, 0.081, 0.0711]),
  // 기름등과 붉은 흙, 안개 #4B402F
  'stage.slagFlat': air('#9A8868', '#BAA47C', [0.0855, 0.0672, 0.0427]),
  // 눈 위의 등불, 안개 #555B5D
  'stage.coldRidge': air('#8F9699', '#C2C6C6', [0.0963, 0.1077, 0.1116]),
  // 물가의 등과 젖은 나무, 안개 #393633
  'stage.sunkenStreet': air('#8C8478', '#B3AA9A', [0.0592, 0.0549, 0.0506]),
  // 주조소 문간의 잔불, 안개 #3B2F28
  'stage.greatFoundry': air('#8C7C6E', '#B4A284', [0.0637, 0.0463, 0.0372]),
} as const satisfies Record<StageId, RegionAirColor>

/** 지역을 모르는 화면(룩 장면)과 첫 프레임의 안개. 못골의 것이다 */
export const FOG_COLOR: Rgb = REGION_AIR['region.pondVillage'].fog
export const MOON_LIGHT = hexToLinear('#ABB8B0')
export const LAMP_LIGHT = hexToLinear('#D9B791')

/** 종메 빛색. 열기 0 · 37 · 62 · 100에 놓는다(05의 6.1절) */
export const BELL_LIGHT = [
  { heat: 0, color: hexToLinear('#D9B896') },
  { heat: 37, color: hexToLinear('#E8C196') },
  { heat: 62, color: hexToLinear('#F4D6AE') },
  { heat: 100, color: hexToLinear('#FFE9C8') },
] as const
