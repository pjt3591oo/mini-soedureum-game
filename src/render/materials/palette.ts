// 색 상수. hex의 정본은 04의 6절, 장면 선형 입력은 05의 5.1절이다.
import type { GlowId } from '../../shared/goals.ts'
import { hexToLinear, type Rgb } from '../post/toneMap.ts'

/** 알베도(선형) */
export const ALBEDO = {
  stone: hexToLinear('#605C57'),
  /** 마당 밖의 비보행 땅. 출력 명도 8~20(04의 5.2절)이 되도록 돌의 절반쯤으로 둔다 */
  soil: [0.046, 0.05, 0.057],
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
} as const satisfies Record<string, Rgb>

/** 적의 허리 아래(04의 11.2절). 매질마다 몸색과 거칠기가 다르다 */
export const MEDIUM_BODY = {
  water: { color: hexToLinear('#22344F'), rough: 0.4 },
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

/** 안개색 `#0E131C`의 장면 선형 */
export const FOG_COLOR: Rgb = [0.0141, 0.0187, 0.0284]

export const MOON_LIGHT = hexToLinear('#8FA8D8')
export const LAMP_LIGHT = hexToLinear('#D9B08C')

/** 종메 빛색. 열기 0 · 37 · 62 · 100에 놓는다(05의 6.1절) */
export const BELL_LIGHT = [
  { heat: 0, color: hexToLinear('#F0A070') },
  { heat: 37, color: hexToLinear('#FF9A58') },
  { heat: 62, color: hexToLinear('#FFC27A') },
  { heat: 100, color: hexToLinear('#FFD8A0') },
] as const
