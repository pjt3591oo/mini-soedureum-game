// 모든 재질이 참조로 나눠 쓰는 유니폼(05의 5.6절). 값은 프레임에 한 번만 쓴다.
import {
  ClampToEdgeWrapping,
  DataTexture,
  FloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  NearestFilter,
  RedFormat,
  RepeatWrapping,
  RGBAFormat,
  type Texture,
  Uniform,
  Vector2,
  Vector3,
  Vector4,
} from 'three'
import { buildGrain, GRAIN_SIZE } from '../build/grain.ts'
import { BINS, ROW_COUNT } from '../light/bellShadow.ts'
import { MAX_POINTS } from '../light/pointPool.ts'
import { MAX_TELEGRAPHS } from '../light/shapes.ts'
import { FOG_COLOR } from '../materials/palette.ts'
import { LAMP_COLOR } from './smooth.ts'
import { TREAD_SIZE } from './tread.ts'

/** 월드 한 변의 청크 수. 점등 텍스처의 텍셀 하나가 청크 하나다 */
export const LAMP_TEXTURE_SIZE = 16
/** 높이 텍스처가 덮는 격자점 수. 활성 청크 3×3이다 */
export const HEIGHT_TEXTURE_SIZE = 193
/** 아직 시작하지 않았거나 오래전에 끝난 연출의 시각(초) */
export const LONG_AGO = -1000

/** 한 화면 가까이에 둘 수 있는 그을음 둑의 수. 셰이더의 짝은 bank.glsl이다 */
export const BANKS = 2
export const CUTOUTS = 5
/** 쓰지 않는 칸. 화면 밖이다 */
export const NO_CUTOUT = [-1e5, -1e5, 0, 0] as const

function floatTexture(
  data: Float32Array<ArrayBuffer>,
  width: number,
  height: number,
  format: typeof RGBAFormat | typeof RedFormat = RGBAFormat,
): DataTexture {
  const texture = new DataTexture(data, width, height, format, FloatType)
  texture.minFilter = NearestFilter
  texture.magFilter = NearestFilter
  texture.wrapS = ClampToEdgeWrapping
  texture.wrapT = ClampToEdgeWrapping
  texture.generateMipmaps = false
  texture.needsUpdate = true
  return texture
}

/** 발에 눌린 풀. 월드를 접어 쓰므로 되풀이한다 */
function treadTexture(data: Uint8Array<ArrayBuffer>): DataTexture {
  const texture = new DataTexture(data, TREAD_SIZE, TREAD_SIZE, RedFormat)
  texture.magFilter = LinearFilter
  texture.minFilter = LinearFilter
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.needsUpdate = true
  return texture
}

/** 돌의 잔결. 멀리서 깜박이지 않게 밉을 쓴다 */
function grainTexture(): DataTexture {
  const texture = new DataTexture(buildGrain(), GRAIN_SIZE, GRAIN_SIZE, RGBAFormat)
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.generateMipmaps = true
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

/** `contour`는 인물의 번호와 거리를 담은 밑그림이다(actors/contourPass.ts) */
export function createUniforms(
  bellShadow: Float32Array<ArrayBuffer>,
  contour: Texture,
  tread: Uint8Array<ArrayBuffer>,
) {
  const lamp = new Float32Array(LAMP_TEXTURE_SIZE ** 2 * 4)
  const height = new Float32Array(HEIGHT_TEXTURE_SIZE ** 2)
  return {
    /** 빛 중심 xyz, 플레이어 지면의 높이 */
    uBellPos: new Uniform(new Vector4()),
    /** R, 세기, 지금 시각(초), 맥동 0~1 */
    uBell: new Uniform(new Vector4(6, 2, 0, 1)),
    uBellColor: new Uniform(new Float32Array(3)),
    /** 파문. 시작 반경, 시작 시각, 세기, 빈칸. 적중 사건이 생기는 M1에서 채운다 */
    uRipple: new Uniform([new Vector4(0, LONG_AGO, 0, 0), new Vector4(0, LONG_AGO, 0, 0)]),
    uAmbient: new Uniform(new Float32Array(3)),
    uMoon: new Uniform(new Float32Array(3)),
    uLampColor: new Uniform(new Vector3(...LAMP_COLOR)),
    /** 시작, 최대량, 끝(17 m), 종메 빛 안의 감소 0.7 */
    uFog: new Uniform(new Vector4(5, 0.8, 17, 0.7)),
    uFogColor: new Uniform(new Vector3(...FOG_COLOR)),
    /** 그을음 둑의 중심 xz, 남은 반경, 짙기 0~1(vfx/forest.ts) */
    uBank: new Uniform(Array.from({ length: BANKS }, () => new Vector4())),
    /** 플레이어 둘레에 쌓인 재 0~1. 떨어지는 재의 크기와 빠르기를 정한다 */
    uWood: new Uniform(0),
    /** 플레이어의 자리가 찌끼벌인 정도와 식은 능선인 정도 0~1. 낮은 안개의 색과 흐름을 정한다(vfx/farAir.ts) */
    uLand: new Uniform(new Vector2()),
    /** 플레이어의 자리가 대주조당 안뜰인 정도 0~1. 안개와 떨어지는 그을음의 색을 정한다(vfx/farAir.ts) */
    uYard: new Uniform(0),
    /** 안뜰의 가운데 xz와 반경, 먼동종의 자리 xz. 반경이 0이면 안뜰이 없다 */
    uFoundry: new Uniform(new Vector3()),
    uGreatBell: new Uniform(new Vector2()),
    /** 예고 도형(light/shapes.ts) */
    uTeleA: new Uniform(new Float32Array(MAX_TELEGRAPHS * 4)),
    uTeleB: new Uniform(new Float32Array(MAX_TELEGRAPHS * 4)),
    uTeleCount: new Uniform(0),
    /** 점광(light/pointPool.ts): xyz와 반경, 빛의 크기 */
    uPointPos: new Uniform(new Float32Array(MAX_POINTS * 4)),
    uPointColor: new Uniform(new Float32Array(MAX_POINTS * 3)),
    /** 연기가 비켜야 할 끓음 띠와 담금 고리: 중심 xz, 반경, 켜짐 */
    uMarkRing: new Uniform([new Vector4(), new Vector4()]),
    /** 출력 크기(px), 내부 화소 하나가 차지하는 출력 px, 빈칸 */
    uOutput: new Uniform(new Vector4(1920, 1080, 1, 0)),
    tContour: new Uniform(contour),
    /** 출력 높이 ÷ 1080. 화면에서 잰 폭이 해상도와 상관없이 같게 한다 */
    uContourScale: new Uniform(1),
    /** 컷아웃: 출력 px의 중심, 카메라에서의 깊이, 지면 높이. 0은 플레이어, 나머지는 예고다 */
    uCutout: new Uniform(Array.from({ length: CUTOUTS }, () => new Vector4(...NO_CUTOUT))),
    tBellShadow: new Uniform(floatTexture(bellShadow, BINS, ROW_COUNT)),
    /** 적의 발밑에서 풀이 누운 정도(frame/tread.ts) */
    tTread: new Uniform(treadTexture(tread)),
    tLamp: new Uniform(floatTexture(lamp, LAMP_TEXTURE_SIZE, LAMP_TEXTURE_SIZE)),
    tHeight: new Uniform(floatTexture(height, HEIGHT_TEXTURE_SIZE, HEIGHT_TEXTURE_SIZE, RedFormat)),
    /** 돌 표면의 기울기, 높이, 얼룩(build/grain.ts) */
    tGrain: new Uniform(grainTexture()),
    /** 높이 텍스처의 첫 격자점이 놓인 자리(m) */
    uHeightOrigin: new Uniform(new Vector2()),
  }
}

export type SharedUniforms = ReturnType<typeof createUniforms>
