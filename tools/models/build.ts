// 몸에 입힐 모형을 만든다. 실행: node tools/models/build.ts [이름…]
// opengame.io의 캐릭터 자료(CC가 아니라 제 라이선스)를 공식 주소에서 받아 게임에 맞게 줄인다.
// 그 라이선스는 완성된 게임 안에 넣는 것은 허락하고 파일을 따로 나누는 것은 막는다. 그래서 받은 것도 줄인 것도 커밋하지 않는다.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import {
  SKIN_IDS,
  SKINS,
  type SkinHeader,
  type SkinId,
} from '../../src/render/actors/skins/skinList.ts'
import { readGlb } from './glb.ts'
import { openPainter, type Painter } from './paint.ts'
import { shape } from './shape.ts'

const ROOT = resolve(import.meta.dirname, '../..')
const CACHE = join(ROOT, 'node_modules/.cache/skins')
const OUT = join(ROOT, 'public/skins')
const API = 'https://characters.opengame.io/v1/characters/'
/** 함께 만드는 수와 내려받기를 다시 해 보는 수 */
const AT_ONCE = 4
const TRIES = 4

async function get(url: string): Promise<Response> {
  for (let i = 1; ; i++) {
    const answer = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }).catch(() => null)
    if (answer?.ok) return answer
    if (i === TRIES) throw new Error(`${url}: ${answer?.status ?? '닿지 않는다'}`)
    await new Promise((done) => setTimeout(done, 2000 * i))
  }
}

async function download(source: string): Promise<Uint8Array> {
  const path = join(CACHE, `${source}.glb`)
  if (existsSync(path)) return readFileSync(path)
  const { model } = await (await get(`${API}${source}`)).json()
  const url = new URL(model.glb)
  if (url.protocol !== 'https:' || url.hostname !== 'characters.opengame.io') {
    throw new Error(`${source}: 모르는 주소 ${url.origin}`)
  }
  const bytes = new Uint8Array(await (await get(url.href)).arrayBuffer())
  writeFileSync(path, bytes)
  return bytes
}

async function build(id: SkinId, painter: Painter): Promise<string> {
  const { source, near, far, texture } = SKINS[id]
  const model = readGlb(await download(source))
  const { header, lods, lookup, charts } = await shape(
    model,
    [near, far],
    texture,
    texture > 512 ? 0.008 : 0.0105,
  )
  const images = await painter.paint(model, lookup)
  const full: SkinHeader = { ...header, images: [images[0].length, images[1].length] }
  const head = Buffer.from(JSON.stringify(full))
  // 뒤의 u16이 짝수 자리에서 시작하게 채운다
  const padded = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, 0x20)])
  const long = Buffer.alloc(4)
  long.writeUInt32LE(padded.length)
  const parts = lods.flatMap(({ vertices, index }) => {
    const bytes = Buffer.from(index.buffer, index.byteOffset, index.byteLength)
    return [vertices, bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4)]
  })
  const file = Buffer.concat([long, padded, ...parts, ...images])
  writeFileSync(join(OUT, `${id}.bin`), file)
  const triangles = lods.map(({ index }) => index.length / 3).join('/')
  return `${id}: ${source}, 삼각형 ${triangles}, 점 ${full.lods.map((l) => l.vertices).join('/')}, 조각 ${charts}, ${Math.round(file.length / 1024)} KiB`
}

const asked = process.argv.slice(2)
const unknown = asked.filter((id) => !(id in SKINS))
if (unknown.length > 0) throw new Error(`모르는 이름: ${unknown.join(', ')}`)
const wanted = asked.length > 0 ? (asked as SkinId[]) : SKIN_IDS
mkdirSync(CACHE, { recursive: true })
mkdirSync(OUT, { recursive: true })
if (wanted.length > AT_ONCE) {
  // 셈이 무거워 프로세스 넷에 나눠 맡긴다
  const run = (ids: readonly SkinId[]) =>
    new Promise<void>((done, fail) => {
      const child = spawn(process.execPath, [import.meta.filename, ...ids], { stdio: 'inherit' })
      child.on('exit', (code) => (code === 0 ? done() : fail(new Error(`${ids}: 실패 ${code}`))))
    })
  const groups = Array.from({ length: AT_ONCE }, (_, i) =>
    wanted.filter((_, k) => k % AT_ONCE === i),
  )
  // 한 묶음이 넷을 넘으면 다시 나뉘므로 넷씩 끊어 차례로 맡긴다
  await Promise.all(
    groups.map(async (ids) => {
      for (let i = 0; i < ids.length; i += AT_ONCE) await run(ids.slice(i, i + AT_ONCE))
    }),
  )
} else {
  const painter = await openPainter()
  try {
    for (const id of wanted) console.log(await build(id, painter))
  } finally {
    await painter.close()
  }
}
