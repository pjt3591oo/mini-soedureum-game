// 몸에 입히는 사람 모형의 목록. 모형은 opengame.io의 캐릭터 자료이고, 파일은 저장소에 두지 않는다.
// tools/models/build.ts가 공식 주소에서 받아 줄이고 public/skins에 둔다. 그 파일이 없으면 제 손으로 빚은 몸이 나온다.

/** 줄인 모형의 삼각형 수와 텍스처의 한 변. `far`는 떼의 먼 몸과 외곽선이 쓴다 */
export interface SkinSpec {
  /** 자료의 이름(`/v1/characters/<이름>`) */
  readonly source: string
  readonly near: number
  readonly far: number
  readonly texture: 512 | 1024
}

const foe = (source: string): SkinSpec => ({ source, near: 4200, far: 1300, texture: 512 })
const folk = (source: string): SkinSpec => ({ source, near: 6000, far: 1500, texture: 512 })
const hero = (source: string): SkinSpec => ({ source, near: 11000, far: 2400, texture: 1024 })
const boss = (source: string): SkinSpec => ({ source, near: 9000, far: 2400, texture: 1024 })

export const SKINS = {
  quencher: hero('yselda-durnek'),
  stoker: hero('kerem-demirci'),
  chainer: hero('algirdas-kazlauskas'),
  edger: hero('soraia-tiznit'),

  smith: folk('sigrun-stonehearth'),
  grocer: folk('meera-iyer'),
  peddler: folk('istvan-balogh'),
  keeper: folk('sigurdur-hrafnsson'),
  elder: folk('hyunwoo-jang'),
  guide: folk('oluwaseun-ogunleye'),

  shamblerA: foe('venn-bastion-of-quarry'),
  shamblerB: foe('venn-bastion-of-caldera'),
  shamblerC: foe('neri-bastion-of-cistern'),
  lidbearer: foe('mateu-soldevila'),
  needler: foe('korrak-ulveth'),
  kindler: foe('eugenio-foscari'),
  scrapThief: foe('vexx-oilgrease'),
  gaffer: foe('corentin-tanguy'),
  logThrower: foe('panos-briarhoof'),
  castGuard: foe('sorel-bastion-of-cistern'),
  lampBearer: foe('cursed-scarecrow-grimhay'),
  sootSweep: foe('meryem-ozdemir'),
  netCaster: foe('keldrin-korrath'),
  ironCart: foe('caradog-cadwaladr'),
  sledger: foe('zoltan-szekely'),
  lump: foe('magmor-slagcore'),

  cauldronKeeper: boss('adekunle-balogun'),
  oldRinger: boss('pieterjan-lindeman'),
} as const satisfies Record<string, SkinSpec>
export type SkinId = keyof typeof SKINS
export const SKIN_IDS = Object.keys(SKINS) as SkinId[]

/** 모형이 따르는 뼈. skeleton.ts의 뼈 가운데 몸을 이루는 것이다 */
export const SKIN_BONES = [
  'hips',
  'spine',
  'chest',
  'head',
  'upperArmR',
  'lowerArmR',
  'handR',
  'upperArmL',
  'lowerArmL',
  'handL',
  'thighR',
  'shinR',
  'footR',
  'thighL',
  'shinL',
  'footL',
] as const

/** 파일의 머리글. 자리는 모두 발바닥이 0이고 +x가 앞, +z가 오른쪽인 m다 */
export interface SkinHeader {
  /** `SKIN_BONES`의 차례로, 관절의 자리와 그 뼈의 세 축(x, y, z) */
  readonly joints: readonly (readonly number[])[]
  readonly height: number
  /** 점의 자리를 되돌리는 처음 값과 폭 */
  readonly from: readonly [number, number, number]
  readonly size: readonly [number, number, number]
  readonly lods: readonly { readonly vertices: number; readonly indices: number }[]
  /** 색과 결의 webp가 차지하는 바이트 */
  readonly images: readonly [number, number]
}
/** 점 하나의 바이트: 자리 u16×3(+빈칸), 법선 i8×4, uv u16×2, 뼈 u8×4, 무게 u8×4 */
export const VERTEX_BYTES = 24
