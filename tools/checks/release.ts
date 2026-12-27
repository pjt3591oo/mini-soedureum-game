// 배포 빌드 검사(06의 17.1절). 실행: node tools/checks/release.ts
// vite build 뒤에 돌린다. dist에 디버그 API, 시나리오, 재는 코드가 남아 있으면 실패한다.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'

/** 배포 빌드에 들면 안 되는 파일과, 압축해도 그대로 남는 그 파일만의 글 */
export const DEBUG_MARKERS: Readonly<Record<string, string>> = {
  'src/app/main.tsx': '__game',
  'src/app/debugApi.ts': '장면은 고정 뷰라 명령을 받지 않는다',
  'src/app/drawGuard.ts': 'sim 상태를 고쳤다',
  'src/app/scenarios.ts': 'look.foes',
  'src/app/urlParams.ts': '주소의 매개변수가 잘못됐다',
  'src/render/look/lookReport.ts': 'telegraphContrast',
}
const DEBUG_CHUNK = /^(debugApi|drawGuard|scenarios|urlParams|lookReport)-/

/** 문제를 한 줄씩 돌려준다. files는 dist 기준 경로와 내용이다 */
export function checkRelease(files: Readonly<Record<string, string>>): string[] {
  const code = Object.entries(files).filter(([path]) => /\.(js|html)$/.test(path))
  if (!code.some(([path]) => path.endsWith('.js'))) {
    return ['js 파일이 하나도 없다. vite build를 먼저 돌린다']
  }
  return code.flatMap(([path, text]) => [
    ...(DEBUG_CHUNK.test(basename(path)) ? [`${path}: 디버그 청크가 배포 빌드에 들어갔다`] : []),
    ...Object.entries(DEBUG_MARKERS)
      .filter(([, marker]) => text.includes(marker))
      .map(([source, marker]) => `${path}: ${source}의 코드가 들어갔다("${marker}")`),
  ])
}

function main(): void {
  const dist = resolve(import.meta.dirname, '../../dist')
  const paths = existsSync(dist)
    ? readdirSync(dist, { recursive: true, encoding: 'utf8' }).filter((path) =>
        /\.(js|html)$/.test(path),
      )
    : []
  const files = Object.fromEntries(
    paths.map((path) => [path, readFileSync(join(dist, path), 'utf8')]),
  )
  const problems = checkRelease(files)
  for (const problem of problems) console.error(`[배포 빌드] ${problem}`)
  if (problems.length > 0) {
    console.error(`[배포 빌드] 실패 ${problems.length}건`)
    process.exitCode = 1
  } else {
    console.log(`[배포 빌드] 통과: 파일 ${paths.length}개에 디버그 코드가 없다`)
  }
}

if (import.meta.main) main()
