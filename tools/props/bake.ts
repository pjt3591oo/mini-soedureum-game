// 고른 모형을 작은 데이터로 구워 src/render/build/bakedProps.ts에 적는다. 실행: node tools/props/bake.ts
// 질감과 색은 옮기지 않는다. 면마다 재료의 이름과 밝기만 남겨 게임의 재료 색과 결 셰이더로 그린다.
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { readGltf } from './gltf.ts'
import { PICKS, type Pick, roleOf } from './picks.ts'
import { dropCrumbs, type Face, simplify, weld } from './simplify.ts'

const source = process.argv[2] ? resolve(process.argv[2]) : join(import.meta.dirname, 'source')
const out = resolve(import.meta.dirname, '../../src/render/build/bakedProps.ts')

/** 좌표의 한 눈금(m)과 밝기의 한 눈금 */
const STEP = 0.0005
const TONE = 1 / 100
/** 앞(+z)을 보는 천의 앞뒤 사이(m) */
const BACK = 0.012
/** 밝기의 차이를 이만큼만 남긴다. 칠한 질감의 얼룩은 결 셰이더가 대신한다 */
const CONTRAST = 0.7

const roles: string[] = []
const lines: string[] = []
let total = 0
for (const [id, pick] of Object.entries<Pick>(PICKS)) {
  const read = readGltf(join(source, `${pick.file}.gltf`))
  const looked = read.map(({ points, material, color: [r, g, b], color }) => {
    const role = roleOf(pick, material, color)
    return { points, role, light: 0.2126 * r + 0.7152 * g + 0.0722 * b }
  })
  // 밝기는 재료마다 넓이로 잰 평균을 1로 친다
  const sums = new Map<string, [light: number, area: number]>()
  const areaOf = ([a, b, c]: Face['points']) => {
    const [u, v] = [b, c].map((to) => to.map((each, i) => each - a[i]))
    return (
      Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) /
      2
    )
  }
  for (const { points, role, light } of looked) {
    const sum = sums.get(role) ?? [0, 0]
    const area = areaOf(points)
    sums.set(role, [sum[0] + light * area, sum[1] + area])
  }
  const faces = looked.map(({ points, role, light }): Face => {
    const [all, area] = sums.get(role) ?? [1, 1]
    const tone = Math.min(Math.max((light / (all / area)) ** CONTRAST, 0.45), 1.7)
    return { points, role, tone }
  })
  const mesh = simplify(dropCrumbs(weld(faces), pick.crumbs ?? 0), pick.faces)
  const points = [...mesh.points]
  // 천의 뒷면은 줄인 다음에 붙인다
  const kept = mesh.faces.flatMap((face) => {
    if (face.role !== pick.thin) return [face]
    const [a, b, c] = face.at.map(
      (i) => points.push([points[i][0], points[i][1], points[i][2] - BACK]) - 1,
    )
    return [face, { ...face, at: [a, c, b] as const }]
  })
  const data = Buffer.alloc(4 + points.length * 6 + kept.length * 8)
  data.writeUInt16LE(points.length, 0)
  data.writeUInt16LE(kept.length, 2)
  points.forEach((point, i) => {
    point.forEach((each, k) => {
      data.writeInt16LE(Math.round(each / STEP), 4 + i * 6 + k * 2)
    })
  })
  kept.forEach(({ at, role, tone }, i) => {
    if (!roles.includes(role)) roles.push(role)
    const from = 4 + points.length * 6 + i * 8
    at.forEach((each, k) => {
      data.writeUInt16LE(each, from + k * 2)
    })
    data[from + 6] = roles.indexOf(role)
    data[from + 7] = Math.round(tone / TONE)
  })
  total += data.length
  lines.push(`  ${id}:\n    '${data.toString('base64')}',`)
  console.log(`${id.padEnd(14)} ${String(read.length).padStart(5)} → ${kept.length}`)
}
writeFileSync(
  out,
  `// tools/props/bake.ts가 만든 파일이다. 손으로 고치지 않는다.
// 원본은 Quaternius의 Fantasy Props MegaKit [Standard](CC0 1.0)이다.
export const BAKED_STEP = ${STEP}
export const BAKED_TONE = ${TONE}
export const BAKED_ROLES = [${roles.map((each) => `'${each}'`).join(', ')}] as const
export const BAKED_PROPS = {
${lines.join('\n')}
} as const
`,
)
console.log(`${Object.keys(PICKS).length}개, ${(total / 1024).toFixed(0)} KB`)
