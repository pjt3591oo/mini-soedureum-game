// render가 바깥과 주고받는 타입. 이 파일에는 타입만 둔다.

import type { Structure, StructureKind } from '../data/world/structures.ts'
import type { CameraDistance } from '../shared/camera.ts'
import type { DistrictId } from '../shared/ids.ts'
import type { OpenJobStage } from '../shared/jobStage.ts'
import type { DeepReadonly, SimEvent, Vec2 } from '../shared/types.ts'
import type { SimView } from '../sim/view.ts'
import type { SimWorldView } from '../sim/world/world.ts'
import type { TerrainMap } from './build/terrainMap.ts'
import type { LookReport } from './look/lookReport.ts'
import type { StreamerStats } from './world/chunkStreamer.ts'

export type Quality = 'low' | 'medium' | 'high'
export type { CameraDistance }

/** 설정(06의 12.6절)에서 render가 읽는 것과, 검사 도구가 정하는 버퍼 조건 */
/** 헷갈리는 색을 벌려 준다. redGreen은 적록, blueYellow는 청황이다 */
export type ColorAid = 'off' | 'redGreen' | 'blueYellow'
export interface RenderSettings {
  quality: Quality
  gamma: number
  /** 가독성 강화 모드 */
  readable: boolean
  /** 없으면 끔이다 */
  colorAid?: ColorAid
  cameraDistance: CameraDistance
  /** 화면 흔들림 0~1. M1에서 전투 사건과 함께 읽는다 */
  shake: number
  /** 카메라가 커서 쪽으로 앞서간다. 룩 장면에서는 끈다. M1에서 입력과 함께 읽는다 */
  cursorLead: boolean
  /** 타격 섬광의 세기 0~1 */
  hitFlash: number
  /** 느린 시간의 색감. M1에서 읽는다 */
  slowmoLook: boolean
  /** look, load, flash에서는 끈다(05의 16.2절). 아직 만들지 않아 켜도 배율이 그대로다 */
  dynamicResolution: boolean
  /** 그리기 버퍼를 이 크기로 고정하고 창 크기와 기기 픽셀 비율을 무시한다 */
  fixedBuffer: readonly [width: number, height: number] | null
}

// ── 월드 ──────────────────────────────────────────────────

export type { Structure, StructureKind }

/** 구역의 곁종 자리와 청크. 점등 파동이 여기서 번진다 */
export interface DistrictArea {
  id: DistrictId
  bell: Vec2
  /** `floor(z / 64) × 16 + floor(x / 64)` */
  chunks: number[]
}

/** render가 한 번 받는 월드. M2에서 SimWorld가 같은 정보를 갖게 되면 그쪽으로 합친다 */
export interface RenderWorld extends SimWorldView {
  /** 땅을 그릴 정사각형의 서북 모서리와 한 변(m). `terrain`이 없으면 높이는 0이다 */
  readonly ground: { readonly x: number; readonly z: number; readonly size: number }
  readonly districts: DeepReadonly<DistrictArea[]>
  /** 그릴 구조물. 막는 자리는 여기서 구한 `colliders`(SimWorldView)다 */
  readonly structures: DeepReadonly<Structure[]>
  /** 있으면 높이가 있는 땅을 청크로 나눠 붙이고 뗀다. 수면의 높이와 못의 바닥은 render가 정한다 */
  readonly terrain?: Omit<TerrainMap, 'surface'>
  /** 그을음 둑의 자리. 걷혔는지는 뷰의 `world.banks`가 정한다 */
  readonly banks?: readonly { readonly id: string; readonly polygon: readonly Readonly<Vec2>[] }[]
}

// ── 뷰 ───────────────────────────────────────────────────

/** 담금 직후의 순간. 암전과 증기의 진행을 정한다 */
export interface QuenchMoment {
  /** 꽂은 틱. 지난 시간은 `time.tick - tick`이다 */
  tick: number
  x: number
  /** 꽂은 자리의 지면 높이(m). 김과 쇳불이 여기서부터 솟는다 */
  y: number
  z: number
  /** 담근 열기 0~1,000 */
  heat: number
  /** 폭발 반경(m) */
  radius: number
}

/** 약공격이 맞은 순간. 타격 핵과 튀는 조각을 그릴 자리다(05의 13.6절) */
export interface StrikeMoment {
  /** 맞은 틱. 지난 시간은 `time.tick - tick`이다 */
  tick: number
  /** 핵의 가운데. y는 지면에서 잰 높이(m) */
  x: number
  y: number
  z: number
}

/** 05의 10.1절 표. 순위는 광원의 종류가 정한다 */
export interface PointLightRequest {
  /** 살아 있는 동안 바뀌지 않는다 */
  id: number
  source: 'strike' | 'echoStake' | 'quench' | 'boss' | 'ember'
  x: number
  y: number
  z: number
  /** bell은 지금의 종메 빛색, red는 적열, white는 백열 */
  color: 'bell' | 'red' | 'white'
  /** `bell`을 지금의 열기가 아니라 이 열기 0~100의 색으로 켠다. 달아오른 먼동종이 쓴다 */
  heat?: number
  radius: number
  /** E0의 배수 */
  intensity: number
}

export interface ParticleBurst {
  /** 묶음마다 다르다. 처음 보는 id일 때 한 번만 뿌린다 */
  id: number
  kind:
    | 'spark'
    | 'flame'
    | 'steam'
    | 'smoke'
    | 'rustChip'
    | 'dust'
    | 'ash'
    // 부서진 몸의 재료
    | 'mudClod'
    | 'charBit'
    | 'iceShard'
    | 'splinter'
    | 'rag'
  bornTick: number
  lifeTicks: number
  x: number
  y: number
  z: number
  /** 퍼지는 반경(m) */
  radius: number
  count: number
  /** 알의 크기 배율. 빼면 1이다 */
  size?: number
}

/**
 * 게임에서는 render가 사건에서 만드는 연출을 고정 장면이 직접 준다. 고정 장면에는 사건이 없다.
 * 켤 점광은 `pointLights`에 있는 것이 전부다. 룩 장면은 게임이 적중 4틱 뒤에 켜는 것과 같은 타격점 점광을 여기로 준다.
 */
export interface SceneFxData {
  strike: StrikeMoment | null
  quench: QuenchMoment | null
  pointLights: PointLightRequest[]
  particles: ParticleBurst[]
}

export interface RenderView extends SimView {
  /** 시나리오의 고정 뷰에만 있다 */
  readonly fx?: DeepReadonly<SceneFxData>
}

// ── 공개 함수 ──────────────────────────────────────────────

/** 마지막으로 그린 프레임의 값. 아직 재지 않는 것은 null이다 */
export interface RenderStats {
  preset: Quality
  /** 내부 해상도 배율 */
  scale: number
  /** 그리기 버퍼의 크기 */
  size: [number, number]
  gpuPrograms: number
  drawCalls: number
  triangles: number
  /** 극좌표 맵 갱신과 인스턴스 속성 갱신. 최근 1,000프레임의 평균이다(05의 17.4절) */
  bellShadowMs: number | null
  instancesMs: number | null
  /** GPU에 있는 텍스처와 지오메트리의 수 */
  memory?: { textures: number; geometries: number }
  /** 땅을 청크로 나눠 붙이는 월드에만 있다 */
  chunks?: StreamerStats & { uploadMaxMs: number }
}

export interface Renderer {
  /** 셰이더와 청크 준비가 끝날 때 */
  ready(): Promise<void>
  /** 프레임마다 한 번, `draw`보다 먼저. 배열을 보관하지 않는다 */
  consume(events: readonly SimEvent[]): void
  draw(view: RenderView, alpha: number): void
  /** 둘레의 땅이 아직 준비되지 않았다. 참인 동안 app이 sim을 진행하지 않는다 */
  readonly waiting?: boolean
  /**
   * 화면 가운데에서 잰 커서의 자리 −1~1. 오른쪽과 아래가 양수다. `cursorLead`가 켜져 있으면 카메라가 앞서간다.
   * 부르지 않으면 카메라는 늘 플레이어를 본다. 부르면 커서의 땅은 `focus`를 보는 카메라로 구해야 한다
   */
  setCursor?(x: number, y: number): void
  /** 마지막으로 그린 프레임의 카메라가 본 땅. 화면 밀림은 빼고 준다. 객체를 다시 쓴다 */
  readonly focus?: Readonly<{ x: number; z: number }>
  /** 직업 고르기의 장면을 연다. 닫을 때까지 `draw`가 게임 대신 그 장면을 그린다 */
  readonly openJobs?: OpenJobStage
  /** CSS 크기와 기기 픽셀 비율 */
  resize(width: number, height: number, pixelRatio: number): void
  /** 새 셰이더가 준비되면 바꾼다. 그동안 이전 프리셋으로 그린다. 잇달아 부르면 마지막 것만 남는다 */
  setQuality(quality: Quality): Promise<void>
  /**
   * 넘겨준 설정 객체의 값을 바꾼 뒤에 부른다. 밝기, 가독성 강화, 색각이 다음 프레임부터 듣는다.
   * 나머지는 그릴 때마다 읽으므로 객체만 바꾸면 된다. 품질은 `setQuality`로 바꾼다
   */
  applySettings?(): void
  stats(): RenderStats
  /** WebGL 컨텍스트를 잃으면 true, 되찾으면 false로 부른다. 잃은 동안 `draw`는 아무것도 하지 않는다 */
  onContextChange(listener: (lost: boolean) => void): void
  /** 마지막으로 그린 뷰를 잰다. 개발 빌드와 검증용 빌드에만 있다 */
  lookReport(variant: string): Promise<LookReport>
  dispose(): void
}
