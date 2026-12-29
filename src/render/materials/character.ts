// 인물 재질(05의 5.3절)과, 같은 정점을 쓰는 외곽선·실루엣(05의 11.8절)
import {
  AddEquation,
  BackSide,
  CustomBlending,
  DoubleSide,
  GreaterDepth,
  KeepStencilOp,
  NoBlending,
  NotEqualStencilFunc,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ReplaceStencilOp,
  type ShaderMaterial,
  type ShaderMaterialParameters,
  type Texture,
  Uniform,
  Vector3,
  Vector4,
} from 'three'
import { I0 } from '../frame/smooth.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { normalizeLuminance } from '../post/toneMap.ts'
import bump from '../shaders/bump.glsl?raw'
import fragment from '../shaders/character.frag?raw'
import vertex from '../shaders/character.vert?raw'
import ghostFragment from '../shaders/ghost.frag?raw'
import ghostVertex from '../shaders/ghost.vert?raw'
import overlayFragment from '../shaders/overlay.frag?raw'
import overlayVertex from '../shaders/overlay.vert?raw'
import { EMISSIVE, MEDIUM_BODY, MOON_LIGHT } from './palette.ts'
import { createShaderMaterial, joinChunks, LIT_BY_POINTS } from './shaderSource.ts'

/** 미리 곱한 알파 */
export const PREMULTIPLIED = {
  transparent: true,
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcAlphaFactor,
  depthWrite: false,
} as const satisfies ShaderMaterialParameters

const RIM = 0.25
const vertexOf = (main: string) => joinChunks(['common', 'character'], main)

/** 모형의 재질이 읽는 그림: 칠, 결, 개체마다의 뼈 */
export interface SkinPaint {
  readonly color: Texture
  readonly detail: Texture
  /** 칠의 밝기와, 밝은 주황이 스스로 타는 세기 */
  readonly gain: number
  readonly ember: number
}
const skinUniforms = ({ color, detail, gain, ember }: SkinPaint, bones: Texture) => ({
  tBones: new Uniform(bones),
  tSkin: new Uniform(color),
  tDetail: new Uniform(detail),
  uSkin: new Uniform(new Vector4(gain, ember, 0, 0)),
})

export interface CharacterMaterials {
  /** 모형의 몸. 모형마다 그림이 다르다 */
  skin(paint: SkinPaint, bones: Texture): ShaderMaterial
  /** 모형의 실루엣, 외곽선, 윤곽 */
  skinOverlays(bones: Texture): Record<'silhouette' | 'outline' | 'veil', ShaderMaterial>

  readonly body: ShaderMaterial
  /** 메머리. 발광 마스크의 뜻이 다르다 */
  readonly hotTool: ShaderMaterial
  readonly silhouette: ShaderMaterial
  readonly outline: ShaderMaterial
  /** 적의 몸에 가려진 플레이어의 윤곽 */
  readonly veil: ShaderMaterial
  /** 메머리의 열색과 열기 0~100 */
  readonly heat: Vector4
  dispose(): void
}

/** 몸과 부서진 조각이 함께 쓰는 유니폼 */
function bodyUniforms(heat: Vector4, readable: boolean) {
  const rim = normalizeLuminance(MOON_LIGHT).map((c) => c * RIM * I0) as [number, number, number]
  return {
    uRim: new Uniform(new Vector3(...rim)),
    uCrack: new Uniform(new Vector3(...EMISSIVE.red)),
    uSignal: new Uniform(new Vector3(...EMISSIVE.signal)),
    uAshDust: new Uniform(new Vector3(...MEDIUM_BODY.ash.color)),
    uScale: new Uniform([EMISSIVE.black, EMISSIVE.yellow].map((c) => new Vector3(...c))),
    uHeat: new Uniform(heat),
    uReadable: new Uniform(readable ? 1 : 0),
  }
}
const bodyFragment = () =>
  joinChunks(['common', 'lighting', 'look', 'fog', 'grain', 'contour'], `${bump}\n${fragment}`)

export function createCharacterMaterials(
  shared: SharedUniforms,
  readable: boolean,
): CharacterMaterials {
  const heat = new Vector4()
  const own = bodyUniforms(heat, readable)
  const main = bodyFragment()
  const overlay = joinChunks(['common', 'look', 'contour'], overlayFragment)
  // three는 불투명한 것을 모두 그린 뒤에 투명한 것을 그린다. 표식과 실루엣 다음에 와야 하므로 뒤쪽에 넣는다
  const solid = { transparent: true, blending: NoBlending }
  const body = createShaderMaterial(shared, own, vertexOf(vertex), main, {
    ...solid,
    defines: { ...LIT_BY_POINTS },
  })
  const hotTool = createShaderMaterial(shared, own, vertexOf(vertex), main, {
    ...solid,
    defines: { ...LIT_BY_POINTS, HOT_TOOL: 1 },
  })
  const overlays = (more: Record<string, Uniform>, defines: Record<string, number>) => {
    const silhouette = createShaderMaterial(shared, more, vertexOf(overlayVertex), overlay, {
      ...PREMULTIPLIED,
      defines: { ...defines },
      depthFunc: GreaterDepth,
      // 파트가 겹쳐도 한 번만 칠한다
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: NotEqualStencilFunc,
      stencilZPass: ReplaceStencilOp,
      stencilZFail: KeepStencilOp,
      stencilFail: KeepStencilOp,
    })
    const outline = createShaderMaterial(shared, more, vertexOf(overlayVertex), overlay, {
      ...solid,
      defines: { ...defines, OUTLINE: 1 },
      side: BackSide,
    })
    // 스텐실은 벽에 가려진 실루엣이 이미 썼다. 그래서 셰이더가 앞에 선 몸의 번호를 보고 가른다
    const veil = createShaderMaterial(shared, more, vertexOf(overlayVertex), overlay, {
      ...PREMULTIPLIED,
      depthFunc: GreaterDepth,
      defines: { ...defines, VEIL: 1 },
    })
    return { silhouette, outline, veil }
  }
  const { silhouette, outline, veil } = overlays({}, {})
  const more: ShaderMaterial[] = []
  return {
    body,
    hotTool,
    silhouette,
    outline,
    veil,
    heat,
    skin(paint, bones) {
      const made = createShaderMaterial(
        shared,
        { ...own, ...skinUniforms(paint, bones) },
        vertexOf(vertex),
        main,
        { ...solid, defines: { ...LIT_BY_POINTS, SKIN: 1 } },
      )
      more.push(made)
      return made
    },
    skinOverlays(bones) {
      const made = overlays({ tBones: new Uniform(bones) }, { SKIN: 1 })
      more.push(...Object.values(made))
      return made
    },
    dispose() {
      for (const each of [body, hotTool, silhouette, outline, veil, ...more]) each.dispose()
    },
  }
}

/** 부서지는 몸과 방패. 속이 비어 있어 안쪽 면도 그린다 */
export function createShatterMaterials(shared: SharedUniforms) {
  const make = (cool: string, more = {}, defines = {}) =>
    createShaderMaterial(
      shared,
      { ...bodyUniforms(new Vector4(), false), ...more },
      vertexOf(vertex),
      bodyFragment(),
      {
        transparent: true,
        blending: NoBlending,
        side: DoubleSide,
        forceSinglePass: true,
        // 초당 식는 빠르기
        defines: { ...LIT_BY_POINTS, SHATTER: 1, SHATTER_COOL: cool, ...defines },
      },
    )
  return {
    body: make('5.0'),
    plate: make('2.0'),
    skin: (paint: SkinPaint, bones: Texture) =>
      make('5.0', skinUniforms(paint, bones), { SKIN: 1 }),
  }
}

/** 재색 잔상. 파트가 겹쳐도 한 번만 칠한다 */
export function createGhostMaterial(
  shared: SharedUniforms,
  /** 모형의 잔상이면 뼈의 그림 */
  bones: Texture | null = null,
): ShaderMaterial {
  return createShaderMaterial(
    shared,
    {
      uGhost: new Uniform(new Vector3(...EMISSIVE.ash.map((c) => c * 1.3))),
      ...(bones && { tBones: new Uniform(bones) }),
    },
    vertexOf(ghostVertex),
    ghostFragment,
    {
      ...PREMULTIPLIED,
      defines: bones ? { SKIN: 1 } : {},
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: NotEqualStencilFunc,
      stencilZPass: ReplaceStencilOp,
      stencilZFail: KeepStencilOp,
      stencilFail: KeepStencilOp,
    },
  )
}
