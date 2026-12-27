// 종메 빛의 그림자(05의 7절). 플레이어 둘레 1,024방향마다 가리는 구간을 둘까지 담는다.

import type { ColliderView } from '../../sim/world/world.ts'

export const BINS = 1024
/** `start`에는 움직이는 것의 두 구간이 지면에서 시작하는 거리를 담는다 */
export const ROWS = { static: 0, moving: 1, start: 2 } as const
export const ROW_COUNT = 3
/** 빛 중심의 높이(m) */
export const LIGHT_HEIGHT = 2.8
/** 적은 키와 상관없이 이 높이로 다룬다 */
export const ACTOR_HEIGHT = 1
const EMPTY_DISTANCE = 10_000
/** 정적 차폐체는 칸마다 가까운 순으로 이만큼만 모은다 */
const MAX_HITS = 8
/** 구간 하나가 차지하는 수: 먼 쪽 거리, 그림자의 끝, 시작 */
const HIT = 3
/** 움직이는 것의 칸 하나가 차지하는 수. 구간 둘이다 */
const PAIR = 2 * HIT
const TAU = 2 * Math.PI

const COS = Float64Array.from({ length: BINS }, (_, b) => Math.cos(((b + 0.5) / BINS) * TAU))
const SIN = Float64Array.from({ length: BINS }, (_, b) => Math.sin(((b + 0.5) / BINS) * TAU))

/** 가리는 것이 없는 맵 */
const EMPTY_CELLS = Float32Array.from({ length: BINS * ROW_COUNT * 4 }, (_, i) =>
  i % 2 === 0 ? EMPTY_DISTANCE : 0,
)

const BINS_PER_RADIAN = BINS / TAU

/** 그림자를 만드는 덩이. 몸의 좌표(+x가 앞, +z가 오른쪽)에 놓인 원과 높이(m)다 */
export interface ShadowBlob {
  x: number
  z: number
  radius: number
  /** `ACTOR_HEIGHT`를 넘지 않는다 */
  height: number
}

/** 윤곽의 표가 나누는 빛살의 방향과, 몸의 가운데에서 빛살까지의 거리. 가장 큰 몸에서 1.6 cm다 */
const LINE_TURNS = 256
const LINE_STEPS = 128
/** 빛살 하나가 차지하는 수 */
const LINE = 4
/** 방향 하나가 맵의 네 칸이다 */
const BINS_PER_TURN = BINS / LINE_TURNS
/** 그림자의 끝을 정하는 덩이를 고를 때 몸이 선 거리(m). 적이 가장 많이 서는 자리다 */
const TYPICAL_AWAY = 4
/** 표는 0.1 mm 단위의 16비트 정수다. 작아야 프레임마다 캐시에 새로 올리는 양이 적다 */
const LINE_UNIT = 1e-4
/** 빛살이 몸에 닿지 않는다 */
const MISS = -32_768

/**
 * 덩이들을 미리 합친 윤곽. 빛살은 몸을 지나는 곧은 선이라, 어디로 빠져나가는지는 선의 방향과 가운데에서
 * 벗어난 거리만으로 정해지고 플레이어가 어디에 있든 같다. 그래서 프레임마다 덩이를 훑지 않고 표를 한 번 읽는다
 */
export interface ShadowOutline {
  readonly blobs: readonly ShadowBlob[]
  /** 가운데에서 가장 먼 윤곽까지(m) */
  readonly extent: number
  /**
   * 빛살마다 (가장 먼 쪽 끝, 그 덩이의 높이, 그림자를 가장 멀리 드리우는 덩이의 먼 쪽 끝, 그 높이).
   * 끝은 몸의 가운데에서 빛살을 따라 잰다. 단위는 `LINE_UNIT`이고, 닿지 않으면 첫째가 `MISS`다
   */
  readonly lines: Int16Array
}

export function createOutline(blobs: readonly ShadowBlob[]): ShadowOutline {
  const extent = Math.max(...blobs.map(({ x, z, radius }) => Math.hypot(x, z) + radius))
  const lines = new Int16Array(LINE_TURNS * LINE_STEPS * LINE)
  for (let turn = 0; turn < LINE_TURNS; turn++) {
    const cos = Math.cos((turn / LINE_TURNS) * TAU)
    const sin = Math.sin((turn / LINE_TURNS) * TAU)
    for (let step = 0; step < LINE_STEPS; step++) {
      const offset = extent * ((2 * (step + 0.5)) / LINE_STEPS - 1)
      const line = [MISS * LINE_UNIT, 0, 0, 0]
      let longest = 0
      for (const { x, z, radius, height } of blobs) {
        const across = offset + x * sin - z * cos
        const inside = radius * radius - across * across
        if (inside <= 0) continue
        const far = x * cos + z * sin + Math.sqrt(inside)
        if (far > line[0]) {
          line[0] = far
          line[1] = height
        }
        const end = (TYPICAL_AWAY + far) * stretchOf(height)
        if (end <= longest) continue
        longest = end
        line[2] = far
        line[3] = height
      }
      const at = (turn * LINE_STEPS + step) * LINE
      for (let i = 0; i < LINE; i++) lines[at + i] = Math.round(line[i] / LINE_UNIT)
    }
  }
  return { blobs, extent, lines }
}

/** 바닥에서 그림자가 끝나는 거리는 차폐체까지의 거리의 몇 배인가. 빛보다 높으면 끝나지 않는다 */
const stretchOf = (height: number) =>
  height >= LIGHT_HEIGHT ? Number.POSITIVE_INFINITY : LIGHT_HEIGHT / (LIGHT_HEIGHT - height)

/**
 * 끝나지 않는 그림자의 끝. 어느 거리보다도 멀고 차폐체의 높이를 곱해 두므로, 더 먼 끝을 고르면
 * 더 높은 것이 남는다
 */
const ENDLESS = 1e9
const endOf = (distance: number, height: number, stretch: number) =>
  height >= LIGHT_HEIGHT ? ENDLESS * height : distance * stretch
/** 끝에서 높이를 되돌린다 */
const heightOf = (distance: number, end: number) =>
  end >= ENDLESS ? end / ENDLESS : LIGHT_HEIGHT * (1 - distance / end)

/**
 * 정적 차폐체를 거르는 거리. 열기가 조금씩 오르내려도 같은 값이 나와 행을 다시 쓸 수 있다.
 * R 밖에는 빛이 닿지 않으므로 조금 넓게 담아도 화면은 같다
 */
export const staticReach = (reach: number) => Math.ceil(2 * reach) / 2

export interface BellShadow {
  /** 1024×3 RGBA. 칸마다 가까운 순으로 (먼 쪽 거리, 높이) 둘. 셋째 행은 (첫 시작, 둘째 시작, 0, 0)이다 */
  readonly data: Float32Array<ArrayBuffer>
  /**
   * 플레이어의 발 위치와 화면의 R로 새로 시작한다. `keepStatic`이면 정적 차폐체의 행을 그대로 둔다.
   * 자리와 `staticReach`와 문이 지난번과 같을 때만 쓰고, 그때는 `addStatic`을 부르지 않는다
   */
  begin(x: number, y: number, z: number, reach: number, keepStatic?: boolean): void
  /** 정적 차폐체. 실제 높이로 넣는다. `cos`와 `sin`은 회전이고, 미리 구해 두었으면 준다 */
  addStatic(collider: ColliderView, cos?: number, sin?: number): void
  /** 적 하나. `outline`이 없으면 몸 반경의 원이다. `foot`은 발의 높이이고 없으면 플레이어와 같은 땅이다 */
  addActor(
    x: number,
    z: number,
    radius: number,
    facing?: number,
    outline?: ShadowOutline,
    foot?: number,
  ): void
  /** 모은 구간을 합쳐 `data`에 쓴다 */
  finish(): void
}

/** 맵에 넣을 적 하나. 플레이어에서 잰 자리다 */
interface Body {
  cx: number
  cz: number
  distance: number
  radius: number
  facing: number
  lift: number
  outline: ShadowOutline | undefined
}

export function createBellShadow(): BellShadow {
  const data = EMPTY_CELLS.slice()
  /** 지난 맵에서 무엇이든 담은 칸. 빈 칸은 이것만 지운다 */
  const written = new Uint8Array(BINS * 2)
  /** 정적 차폐체의 구간을 칸마다 가까운 순으로 잇달아 담는다 */
  const hits = new Float64Array(BINS * MAX_HITS * HIT)
  const counts = new Uint8Array(BINS)
  /** 한 칸을 합칠 때 쓰는 자리. 그림자가 길어지는 차폐체의 먼 쪽 거리와 끝이다 */
  const stepFar = new Float64Array(MAX_HITS)
  const stepEnd = new Float64Array(MAX_HITS)
  /** 움직이는 것은 가까운 몸부터 와서 바로 합친다. 칸마다 구간 둘과 그 수다 */
  const pairs = new Float64Array(BINS * PAIR)
  const pairCounts = new Uint8Array(BINS)
  /** 이번 프레임의 적. 가까운 순이고 객체는 다시 쓴다 */
  const bodies: Body[] = []
  let bodyCount = 0
  /** 적 하나의 덩이를 합치는 자리. 칸마다 가장 먼 쪽 거리와 가장 먼 그림자 끝이다 */
  const bodyFar = new Float64Array(BINS)
  const bodyEnd = new Float64Array(BINS)
  let originX = 0
  let originY = 0
  let originZ = 0
  let reach = 0
  let wide = 0
  /** 정적 차폐체의 행을 다시 쓰지 않는다 */
  let isKept = false

  const put = (at: number, x: number, y: number, z: number, w: number) => {
    data[at] = x
    data[at + 1] = y
    data[at + 2] = z
    data[at + 3] = w
  }

  /** 거리순으로 끼워 넣는다. 넘치면 가장 먼 것을 버린다. `end`는 바닥에서 그림자가 끝나는 거리다 */
  const insert = (bin: number, distance: number, end: number, start: number) => {
    const base = bin * MAX_HITS * HIT
    const count = counts[bin]
    let at = base + count * HIT
    if (count === MAX_HITS) {
      at -= HIT
      if (hits[at] <= distance) return
    } else counts[bin] = count + 1
    while (at > base && hits[at - HIT] > distance) {
      hits[at] = hits[at - HIT]
      hits[at + 1] = hits[at - HIT + 1]
      hits[at + 2] = hits[at - HIT + 2]
      at -= HIT
    }
    hits[at] = distance
    hits[at + 1] = end
    hits[at + 2] = start
  }

  /**
   * 움직이는 것의 구간. 앞 그림자에 이어지면 하나로 합치고, 떨어진 그림자는 둘까지만 담는다.
   * 겹쳐 선 몸은 이 칸에서만 차례가 바뀔 수 있어 가까운 쪽을 남긴다
   */
  const cover = (bin: number, distance: number, end: number, start: number) => {
    const count = pairCounts[bin]
    const base = bin * PAIR
    for (let at = base; at < base + count * HIT; at += HIT) {
      if (pairs[at + 1] < distance) continue
      pairs[at + 1] = Math.max(pairs[at + 1], end)
      if (distance < pairs[at]) {
        pairs[at] = distance
        pairs[at + 2] = start
      }
      return
    }
    if (count === 2) return
    pairCounts[bin] = count + 1
    const at = base + count * HIT
    pairs[at] = distance
    pairs[at + 1] = end
    pairs[at + 2] = start
  }

  const addCircle = (
    put: typeof insert,
    cx: number,
    cz: number,
    radius: number,
    height: number,
    within: number,
  ) => {
    const distance = Math.hypot(cx, cz)
    // 플레이어가 윤곽 안이면 모든 칸이 가려 화면이 꺼진다. 건너뛴다(05의 7.5절)
    if (distance <= radius || distance - radius > within) return
    const middle = Math.atan2(cz, cx)
    const half = Math.asin(radius / distance)
    const stretch = stretchOf(height)
    const first = Math.floor(((middle - half) / TAU) * BINS - 0.5)
    const last = Math.ceil(((middle + half) / TAU) * BINS - 0.5)
    for (let b = first; b <= last; b++) {
      const bin = b & (BINS - 1)
      const across = cx * SIN[bin] - cz * COS[bin]
      const inside = radius * radius - across * across
      if (inside <= 0) continue
      const middle = cx * COS[bin] + cz * SIN[bin]
      const far = middle + Math.sqrt(inside)
      put(bin, far, endOf(far, height, stretch), middle)
    }
  }

  /** 시작은 발밑의 접지 그늘 속에서 둥글게 휜다. 곧으면 자로 자른 선이 보인다 */
  const startOf = (along: number, across: number) => along - 0.22 + 1.6 * across * across

  /** 방향마다 윤곽이 다른 몸. 칸마다 윤곽의 표를 한 번 읽는다 */
  const addBody = (
    cx: number,
    cz: number,
    distance: number,
    facing: number,
    { extent, lines }: ShadowOutline,
    lift: number,
  ) => {
    const middle = Math.atan2(cz, cx) * BINS_PER_RADIAN - 0.5
    const half = Math.asin(extent / distance) * BINS_PER_RADIAN
    const first = Math.ceil(middle - half)
    const last = Math.floor(middle + half)
    // 칸의 가운데(+0.5)에서 몸의 방향을 빼고, 가장 가까운 방향으로 반올림한다
    const turned = Math.round(0.5 + BINS_PER_TURN / 2 - facing * BINS_PER_RADIAN)
    const steps = LINE_STEPS / (2 * extent)
    const room = LIGHT_HEIGHT - lift
    for (let b = first; b <= last; b++) {
      const bin = b & (BINS - 1)
      const c = COS[bin]
      const s = SIN[bin]
      const across = cx * s - cz * c
      const step = Math.min(Math.max(Math.floor((across + extent) * steps), 0), LINE_STEPS - 1)
      const turn = Math.floor((b + turned) / BINS_PER_TURN) & (LINE_TURNS - 1)
      const at = (turn * LINE_STEPS + step) * LINE
      const edge = lines[at]
      if (edge === MISS) continue
      const along = cx * c + cz * s
      const far = along + edge * LINE_UNIT
      // 빛보다 높으면 끝없이 길다
      const end = Math.max(
        far / Math.max(room - lines[at + 1] * LINE_UNIT, 1e-12),
        (along + lines[at + 2] * LINE_UNIT) / Math.max(room - lines[at + 3] * LINE_UNIT, 1e-12),
      )
      const reaches = Math.min(LIGHT_HEIGHT * end, ENDLESS * LIGHT_HEIGHT)
      cover(bin, far, reaches, startOf(along, across))
    }
  }

  /** 몸의 윤곽 안에 선 플레이어. 저를 덮은 덩이만 빼야 하므로 표를 쓰지 못하고 덩이마다 칸을 훑는다 */
  const addBlobs = (
    cx: number,
    cz: number,
    facing: number,
    blobs: readonly ShadowBlob[],
    lift: number,
  ) => {
    const cos = Math.cos(facing)
    const sin = Math.sin(facing)
    const center = Math.floor(Math.atan2(cz, cx) * BINS_PER_RADIAN)
    let low = BINS
    let high = -BINS
    for (let i = 0; i < blobs.length; i++) {
      const blob = blobs[i]
      const bx = cx + blob.x * cos - blob.z * sin
      const bz = cz + blob.x * sin + blob.z * cos
      const square = blob.radius * blob.radius
      const away = bx * bx + bz * bz
      if (away <= square) continue
      // 덩이를 지나는 칸만 정확히 고른다. 아래 고리에 갈림이 없어야 빠르다. 칸의 방향은 가운데(b + 0.5)다
      const half = Math.asin(blob.radius / Math.sqrt(away)) * BINS_PER_RADIAN
      const middle = Math.atan2(bz, bx) * BINS_PER_RADIAN - 0.5
      const first = Math.ceil(middle - half)
      const last = Math.floor(middle + half)
      if (first > last) continue
      // 몸의 가운데 방향에서 잰 칸의 차이. 한 바퀴를 넘는 자리도 이어진다
      const from = ((first - center + BINS * 1.5) & (BINS - 1)) - BINS / 2
      const to = from + last - first
      if (from < low) low = from
      if (to > high) high = to
      // 그림자의 끝은 거리에 비례한다. 칸마다 나누지 않고 덩이마다 한 번만 나눈다
      const stretch = stretchOf(blob.height + lift)
      for (let b = first; b <= last; b++) {
        const bin = b & (BINS - 1)
        const c = COS[bin]
        const s = SIN[bin]
        const across = bx * s - bz * c
        const far = bx * c + bz * s + Math.sqrt(Math.max(square - across * across, 0))
        bodyFar[bin] = Math.max(bodyFar[bin], far)
        bodyEnd[bin] = Math.max(bodyEnd[bin], far * stretch)
      }
    }
    for (let offset = low; offset <= high; offset++) {
      const bin = (center + offset) & (BINS - 1)
      const far = bodyFar[bin]
      if (far === 0) continue
      const c = COS[bin]
      const s = SIN[bin]
      const across = cx * s - cz * c
      const end = Math.min(bodyEnd[bin], ENDLESS * LIGHT_HEIGHT)
      cover(bin, far, end, startOf(cx * c + cz * s, across))
      bodyFar[bin] = 0
      bodyEnd[bin] = 0
    }
  }

  const addActorSpans = ({ cx, cz, distance, radius, facing, lift, outline }: Body) => {
    if (!outline) addCircle(cover, cx, cz, radius, ACTOR_HEIGHT + lift, reach)
    else if (distance > outline.extent) addBody(cx, cz, distance, facing, outline, lift)
    else addBlobs(cx, cz, facing, outline.blobs, lift)
  }

  /** 지난 맵에서 담았다가 이번에 빈 칸만 지운다. 지울 것이 없으면 false다 */
  const wipe = (cell: number) => {
    if (written[cell] === 0) return false
    written[cell] = 0
    put(cell * 4, EMPTY_DISTANCE, 0, EMPTY_DISTANCE, 0)
    return true
  }

  const finishStatic = () => {
    for (let cell = 0; cell < BINS; cell++) {
      const count = counts[cell]
      if (count === 0) {
        wipe(cell)
        continue
      }
      written[cell] = 1
      const base = cell * MAX_HITS * HIT
      // 앞의 것보다 그림자가 길어지는 것만 남긴다. 바닥에서 이어지는 동안 센다
      let steps = 0
      let longest = 0
      let gap = 0
      const stop = base + count * HIT
      for (let hit = base; hit < stop; hit += HIT) {
        const distance = hits[hit]
        const end = hits[hit + 1]
        if (steps > 0 && end <= longest) continue
        if (steps > 0 && longest < distance) {
          // 떨어진 그림자는 둘까지만 담는다
          if (gap > 0) break
          gap = steps
        }
        stepFar[steps] = distance
        stepEnd[steps] = end
        longest = end
        steps += 1
      }
      // 합치면 앞의 것이 뒤의 것만큼 높아져, 둘 사이의 비탈과 솟은 땅까지 어두워진다.
      // 바닥에서 다 이어지면 사이가 가장 좁은 것끼리 둘로 나눈다. 바닥의 그림자는 하나일 때와 같다
      let split = gap
      let least = Number.POSITIVE_INFINITY
      for (let at = 1; gap === 0 && at < steps; at++) {
        const across = stepFar[at - 1] - stepFar[0] + stepFar[steps - 1] - stepFar[at]
        if (across >= least) continue
        least = across
        split = at
      }
      const farA = stepFar[0]
      const highA = heightOf(farA, stepEnd[(split || steps) - 1])
      if (split === 0) put(cell * 4, farA, highA, EMPTY_DISTANCE, 0)
      else {
        const farB = stepFar[split]
        put(cell * 4, farA, highA, farB, heightOf(farB, stepEnd[steps - 1]))
      }
    }
  }

  const finishMoving = () => {
    for (let bin = 0; bin < BINS; bin++) {
      const cell = ROWS.moving * BINS + bin
      const under = (ROWS.start * BINS + bin) * 4
      const count = pairCounts[bin]
      if (count === 0) {
        if (wipe(cell)) put(under, EMPTY_DISTANCE, 0, EMPTY_DISTANCE, 0)
        continue
      }
      written[cell] = 1
      const at = bin * PAIR
      const far = pairs[at]
      const high = heightOf(far, pairs[at + 1])
      if (count === 1) {
        put(cell * 4, far, high, EMPTY_DISTANCE, 0)
        put(under, pairs[at + 2], EMPTY_DISTANCE, EMPTY_DISTANCE, 0)
        continue
      }
      const second = pairs[at + HIT]
      put(cell * 4, far, high, second, heightOf(second, pairs[at + HIT + 1]))
      put(under, pairs[at + 2], pairs[at + HIT + 2], EMPTY_DISTANCE, 0)
    }
  }

  return {
    data,
    begin(x, y, z, radius, keepStatic = false) {
      originX = x
      originY = y
      originZ = z
      reach = radius
      wide = staticReach(radius)
      isKept = keepStatic
      if (!keepStatic) counts.fill(0)
      pairCounts.fill(0)
      bodyCount = 0
    },
    addActor(x, z, radius, facing = 0, outline, foot = originY) {
      const cx = x - originX
      const cz = z - originZ
      const distance = Math.hypot(cx, cz)
      if (distance <= radius || distance - radius > reach) return
      // 맵의 높이는 플레이어의 발에서 잰다
      const lift = foot - originY
      const body = bodies[bodyCount] ?? { cx, cz, distance, radius, facing, lift, outline }
      body.cx = cx
      body.cz = cz
      body.distance = distance
      body.radius = radius
      body.facing = facing
      body.lift = lift
      body.outline = outline
      let at = bodyCount
      while (at > 0 && bodies[at - 1].distance > distance) {
        bodies[at] = bodies[at - 1]
        at -= 1
      }
      bodies[at] = body
      bodyCount += 1
    },
    addStatic(collider, cos = Math.cos(collider.facing), sin = Math.sin(collider.facing)) {
      const { halfX, halfZ } = collider
      const cx = collider.x - originX
      const cz = collider.z - originZ
      // 대부분은 멀리 있다. 모서리까지의 거리를 구하기 전에 버린다
      const far = wide + halfX + halfZ
      if (cx * cx + cz * cz > far * far) return
      const height = collider.top - originY
      if (collider.kind === 'circle') {
        addCircle(insert, cx, cz, halfX, height, wide)
        return
      }
      // 박스의 좌표(앞 +x)에서 본 플레이어. 네 변까지의 거리로 안팎과 멀기를 가른다
      const eyeX = -(cx * cos + cz * sin)
      const eyeZ = -(cz * cos - cx * sin)
      const outX = Math.abs(eyeX) - halfX
      const outZ = Math.abs(eyeZ) - halfZ
      if (outX <= 0 && outZ <= 0) return
      const nearX = Math.max(outX, 0)
      const nearZ = Math.max(outZ, 0)
      if (nearX * nearX + nearZ * nearZ > wide * wide) return
      const stretch = stretchOf(height)
      // 중심 방향에서 네 모서리까지의 각으로 칸의 범위를 정한다
      const middle = Math.atan2(cz, cx)
      let low = 0
      let high = 0
      for (let corner = 0; corner < 4; corner++) {
        const along = corner & 1 ? halfX : -halfX
        const across = corner & 2 ? halfZ : -halfZ
        const angle = Math.atan2(cz + along * sin + across * cos, cx + along * cos - across * sin)
        let delta = angle - middle
        if (delta > Math.PI) delta -= TAU
        else if (delta < -Math.PI) delta += TAU
        low = Math.min(low, delta)
        high = Math.max(high, delta)
      }
      const first = Math.floor((middle + low) * BINS_PER_RADIAN - 0.5)
      const last = Math.ceil((middle + high) * BINS_PER_RADIAN - 0.5)
      for (let b = first; b <= last; b++) {
        const bin = b & (BINS - 1)
        const c = COS[bin]
        const s = SIN[bin]
        // 두 쌍의 평행선을 지나는 구간. 나란하면 나눈 값이 무한이라 비교에서 저절로 빠지거나 남는다
        const perX = 1 / (c * cos + s * sin)
        const perZ = 1 / (s * cos - c * sin)
        const endX = Math.abs(halfX * perX)
        const endZ = Math.abs(halfZ * perZ)
        const exit = Math.min(endX - eyeX * perX, endZ - eyeZ * perZ)
        const enter = Math.max(-endX - eyeX * perX, -endZ - eyeZ * perZ)
        if (enter < exit && exit > 0) insert(bin, exit, endOf(exit, height, stretch), exit)
      }
    },
    finish() {
      if (!isKept) finishStatic()
      for (let i = 0; i < bodyCount; i++) addActorSpans(bodies[i])
      finishMoving()
    },
  }
}

/** 정적 차폐체 하나와 미리 구한 회전 */
interface Occluder {
  readonly collider: ColliderView
  readonly cos: number
  readonly sin: number
}
/** 후보를 이만큼 넓게 모아 둔다(m). 플레이어가 이만큼 움직일 때까지 다시 고르지 않는다 */
const NEAR_MARGIN = 2

/**
 * 월드의 차폐체 가운데 빛이 닿을 만한 것만 고른다. 프레임마다 수천 개를 훑지 않으려는 것이고,
 * 넉넉히 모으므로 `addStatic`에 전부 준 것과 맵이 같다. 배열은 다시 쓴다.
 */
export function createNearOccluders(
  colliders: readonly ColliderView[],
): (x: number, z: number, reach: number) => readonly Occluder[] {
  const all = colliders.map((collider) => ({
    collider,
    cos: Math.cos(collider.facing),
    sin: Math.sin(collider.facing),
  }))
  const near: Occluder[] = []
  let atX = Number.NaN
  let atZ = Number.NaN
  let within = 0
  return (x, z, reach) => {
    // 처음에는 거리가 NaN이라 늘 고른다
    if (Math.hypot(x - atX, z - atZ) + staticReach(reach) <= within) return near
    atX = x
    atZ = z
    within = staticReach(reach) + NEAR_MARGIN
    near.length = 0
    for (const each of all) {
      const { halfX, halfZ } = each.collider
      const away = Math.hypot(each.collider.x - x, each.collider.z - z)
      if (away <= within + halfX + halfZ) near.push(each)
    }
    return near
  }
}

/** 한 구간이 가리는 양 0~1. 그림자의 끝은 차폐체에서 먼 만큼 흐리다. 셰이더의 짝은 spanCover다 */
function spanCover(far: number, high: number, r: number, y: number): number {
  if (r <= far) return 0
  const drop = ((LIGHT_HEIGHT - y) * far) / r
  const soft = (Math.abs(drop) / r) * (0.1 * (r - far) + 0.02)
  return Math.min(Math.max(0.5 + (high - LIGHT_HEIGHT + drop) / (2 * soft + 1e-5), 0), 1)
}

/** 지면에서는 몸의 가운데 `start`부터 가린다. 셰이더의 짝은 groundCover다 */
function groundCover(far: number, high: number, start: number, r: number, y: number): number {
  if (high <= 0) return 0
  const t = Math.min(Math.max((r - start + 0.15) / 0.3, 0), 1)
  return t * t * (3 - 2 * t) * (r <= far ? 1 : spanCover(far, high, r, y))
}

/** 한 행의 그림자 0~1. 셰이더의 짝은 lighting.glsl의 bellShadowRow다. (x, z)는 빛 중심에서 잰다 */
export function shadowInRow(
  data: Float32Array,
  row: number,
  x: number,
  z: number,
  y: number,
  onGround = false,
): number {
  const r = Math.hypot(x, z)
  const turn = Math.atan2(z, x) / TAU
  const at = (turn - Math.floor(turn)) * BINS - 0.5
  const first = Math.floor(at)
  const f = at - first
  const weights = [
    (1 - f) ** 3 / 6,
    (3 * f ** 3 - 6 * f ** 2 + 4) / 6,
    (-3 * f ** 3 + 3 * f ** 2 + 3 * f + 1) / 6,
    f ** 3 / 6,
  ]
  let covered = 0
  let sum = 0
  for (let j = 0; j < 4; j++) {
    const cell = (row * BINS + ((first + j - 1) & (BINS - 1))) * 4
    const [farA, highA, farB, highB] = data.subarray(cell, cell + 4)
    const under = (ROWS.start * BINS + ((first + j - 1) & (BINS - 1))) * 4
    let hit = farA
    let cover = onGround
      ? groundCover(farA, highA, data[under], r, y)
      : spanCover(farA, highA, r, y)
    if (cover < 1) {
      const next = onGround
        ? groundCover(farB, highB, data[under + 1], r, y)
        : spanCover(farB, highB, r, y)
      if (next > cover) {
        hit = farB
        cover = next
      }
    }
    covered += weights[j] * cover
    sum += weights[j] * cover * hit
  }
  if (covered === 0) return 0
  const distance = sum / covered
  const away = Math.min(Math.max((r - distance) / distance, 0), 1)
  return Math.min(Math.max((covered - 0.5) * (4 - 3 * away) + 0.5, 0), 1)
}

/** 지면에서 두 행을 합친 그림자. 셰이더의 짝은 bellShadowGround다 */
export const groundShadow = (data: Float32Array, x: number, z: number) =>
  Math.max(shadowInRow(data, ROWS.static, x, z, 0), shadowInRow(data, ROWS.moving, x, z, 0, true))

/** 원반 안 0.1 m 격자에서 직사광을 받는 비율(%). 발자국은 그림자로 센다(05의 17.2절) */
export function directLitPct(
  data: Float32Array,
  radius: number,
  footprints: readonly { x: number; z: number; radius: number }[],
): number {
  const steps = Math.ceil(radius / 0.1)
  let total = 0
  let lit = 0
  for (let j = -steps; j < steps; j++) {
    for (let i = -steps; i < steps; i++) {
      const x = (i + 0.5) * 0.1
      const z = (j + 0.5) * 0.1
      if (Math.hypot(x, z) >= radius) continue
      total += 1
      if (footprints.some((each) => Math.hypot(x - each.x, z - each.z) < each.radius)) continue
      if (groundShadow(data, x, z) < 0.5) lit += 1
    }
  }
  return (100 * lit) / total
}
