// 라이선스 검사(06의 18.2절 5번, 07의 R-04). 실행: node tools/checks/licenses.ts
// vite build 뒤에 돌린다. 설치된 패키지 전체의 라이선스와 dist의 고지 파일을 본다.
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

/** 배포 번들에 들어가는 런타임 의존성(R-04 ①) */
export const RUNTIME_ALLOWED: ReadonlySet<string> = new Set([
  'MIT',
  'Apache-2.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'ISC',
  '0BSD',
  'OFL-1.1',
])

/** 배포하지 않는 개발 도구(R-04 ②) */
export const DEV_ALLOWED: ReadonlySet<string> = new Set([
  ...RUNTIME_ALLOWED,
  'MPL-2.0',
  'CC-BY-4.0',
  'CC0-1.0',
  'Unlicense',
  'BlueOak-1.0.0',
])

export type Verdict = 'allowed' | 'denied' | 'unknown'

/**
 * SPDX 식을 판정한다. OR는 한쪽만, AND는 양쪽 모두 허용 목록에 있어야 한다. AND가 OR보다 먼저 묶인다.
 * 읽을 수 없는 식(빈 값, UNLICENSED, SEE LICENSE IN …, WITH 예외)은 unknown이고 실패로 다룬다.
 */
export function judgeLicense(expression: string, allowed: ReadonlySet<string>): Verdict {
  const tokens = expression.match(/[()]|[^\s()]+/g) ?? []
  let at = 0

  function parseOr(): boolean {
    let ok = parseAnd()
    while (tokens[at] === 'OR') {
      at++
      const right = parseAnd()
      ok = ok || right
    }
    return ok
  }
  function parseAnd(): boolean {
    let ok = parseTerm()
    while (tokens[at] === 'AND') {
      at++
      const right = parseTerm()
      ok = ok && right
    }
    return ok
  }
  function parseTerm(): boolean {
    const token = tokens[at++]
    if (token === '(') {
      const ok = parseOr()
      if (tokens[at++] !== ')') throw new SyntaxError('괄호가 닫히지 않았다')
      return ok
    }
    if (token === undefined || !/^[A-Za-z0-9][A-Za-z0-9.+-]*$/.test(token)) {
      throw new SyntaxError('라이선스 이름이 아니다')
    }
    if (['OR', 'AND', 'WITH', 'UNLICENSED'].includes(token)) {
      throw new SyntaxError('라이선스 이름이 아니다')
    }
    return allowed.has(token)
  }

  try {
    const ok = parseOr()
    if (at !== tokens.length) return 'unknown'
    return ok ? 'allowed' : 'denied'
  } catch (error) {
    if (error instanceof SyntaxError) return 'unknown'
    throw error
  }
}

interface PackageJson {
  name?: string
  version?: string
  license?: unknown
  licenses?: unknown
  dependencies?: Record<string, string>
  optionalDependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  peerDependenciesMeta?: Record<string, { optional?: boolean }>
}

/** package.json의 라이선스를 식 하나로 읽는다. 옛 배열 꼴은 뜻이 분명하지 않아 모두 만족해야 하는 것으로 본다 */
export function licenseExpression(pkg: Pick<PackageJson, 'license' | 'licenses'>): string {
  const typeOf = (value: unknown): string => {
    if (typeof value === 'string') return value
    if (typeof value === 'object' && value !== null && 'type' in value) return String(value.type)
    return ''
  }
  if (pkg.license !== undefined) return typeOf(pkg.license)
  if (Array.isArray(pkg.licenses)) {
    // 하나라도 읽지 못하면 빈 괄호가 되어 unknown으로 떨어진다
    return pkg.licenses.map((entry) => `(${typeOf(entry)})`).join(' AND ')
  }
  return typeOf(pkg.licenses)
}

function readPackage(dir: string): PackageJson {
  return JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
}

/** node_modules 폴더 하나에 든 패키지 폴더들. @scope는 한 단계 더 들어간다 */
function packageDirs(modulesDir: string): string[] {
  return readdirSync(modulesDir)
    .filter((name) => !name.startsWith('.'))
    .flatMap((name) =>
      name.startsWith('@')
        ? readdirSync(join(modulesDir, name)).map((sub) => join(modulesDir, name, sub))
        : [join(modulesDir, name)],
    )
}

/** 설치된 모든 패키지의 실제 폴더. pnpm은 실물을 .pnpm에 두고 나머지는 심볼릭 링크로 잇는다 */
function installedPackages(root: string): Set<string> {
  const store = join(root, 'node_modules/.pnpm')
  const found = new Set(packageDirs(join(root, 'node_modules')).map((dir) => realpathSync(dir)))
  for (const entry of readdirSync(store)) {
    const modulesDir = join(store, entry, 'node_modules')
    if (entry === 'node_modules' || !existsSync(modulesDir)) continue
    for (const dir of packageDirs(modulesDir)) {
      if (!lstatSync(dir).isSymbolicLink()) found.add(realpathSync(dir))
    }
  }
  return found
}

/** Node의 방식대로 위로 올라가며 의존 패키지의 폴더를 찾는다 */
function findDependency(from: string, name: string): string | null {
  for (let dir = from; ; dir = dirname(dir)) {
    const candidate = join(dir, 'node_modules', name)
    if (existsSync(join(candidate, 'package.json'))) return realpathSync(candidate)
    if (dir === dirname(dir)) return null
  }
}

/** package.json의 dependencies에서 닿는 패키지. 나머지는 모두 개발 도구다 */
function runtimePackages(root: string, problems: string[]): Set<string> {
  const reached = new Set<string>()
  const visit = (from: string, pkg: PackageJson) => {
    const names = new Set([
      ...Object.keys(pkg.dependencies ?? {}),
      ...Object.keys(pkg.optionalDependencies ?? {}),
      ...Object.keys(pkg.peerDependencies ?? {}),
    ])
    for (const name of names) {
      const dir = findDependency(from, name)
      if (dir === null) {
        const optional =
          pkg.optionalDependencies?.[name] !== undefined ||
          pkg.peerDependenciesMeta?.[name]?.optional === true
        if (!optional) problems.push(`${pkg.name}의 의존성 ${name}이 설치돼 있지 않다`)
        continue
      }
      if (reached.has(dir)) continue
      reached.add(dir)
      visit(dir, readPackage(dir))
    }
  }
  visit(root, readPackage(root))
  return reached
}

/** 배포물의 고지를 본다: Vite가 만든 고지 파일, 서체 LICENSE 사본(R-04 ③) */
function checkNotices(root: string, runtime: ReadonlySet<string>, problems: string[]): void {
  const noticePath = join(root, 'dist/.vite/license.md')
  if (!existsSync(noticePath)) {
    problems.push('dist/.vite/license.md가 없다. build.license를 켜고 vite build를 먼저 돌린다')
  } else {
    const runtimeNames = new Set([...runtime].map((dir) => readPackage(dir).name))
    const bundled = [...readFileSync(noticePath, 'utf8').matchAll(/^## (\S+) - \S+ \(.*\)$/gm)]
    if (bundled.length === 0) problems.push('고지 파일에서 패키지를 하나도 읽지 못했다')
    for (const [, name] of bundled) {
      if (!runtimeNames.has(name)) {
        problems.push(`${name}이 번들에 들어갔지만 런타임 의존성이 아니다`)
      }
    }
  }

  for (const dir of runtime) {
    const { name } = readPackage(dir)
    if (!name?.startsWith('@fontsource/')) continue
    const original = readFileSync(join(dir, 'LICENSE'), 'utf8')
    const file = `licenses/${name.slice('@fontsource/'.length)}.txt`
    for (const copy of [`public/${file}`, `dist/${file}`]) {
      const path = join(root, copy)
      if (!existsSync(path)) problems.push(`${name}의 LICENSE 사본 ${copy}가 없다`)
      else if (readFileSync(path, 'utf8') !== original) {
        problems.push(`${copy}가 설치된 ${name}의 LICENSE와 다르다`)
      }
    }
  }
}

/** 밖에서 들인 그림과 모형(R-05). 적힌 묶음마다 라이선스가 CC0이고 고지에 출처가 있어야 한다 */
function checkAssets(root: string, problems: string[]): void {
  const kits: { name: string; source: string; license: string }[] = JSON.parse(
    readFileSync(join(root, 'assets/ASSETS.json'), 'utf8'),
  )
  for (const copy of ['public/licenses/art-kits.txt', 'dist/licenses/art-kits.txt']) {
    const path = join(root, copy)
    const notice = existsSync(path) ? readFileSync(path, 'utf8') : ''
    for (const { name, source } of kits) {
      if (!notice.includes(source)) problems.push(`${copy}에 ${name}의 출처가 없다`)
    }
  }
  for (const { name, license } of kits) {
    if (license !== 'CC0-1.0') problems.push(`${name}의 라이선스 ${license}는 허용 목록에 없다`)
  }
}

function main(): void {
  const root = resolve(import.meta.dirname, '../..')
  const problems: string[] = []
  const runtime = runtimePackages(root, problems)
  const installed = new Set([...installedPackages(root), ...runtime])

  for (const dir of installed) {
    const pkg = readPackage(dir)
    const isRuntime = runtime.has(dir)
    const expression = licenseExpression(pkg)
    const verdict = judgeLicense(expression, isRuntime ? RUNTIME_ALLOWED : DEV_ALLOWED)
    if (verdict === 'allowed') continue
    const kind = isRuntime ? '런타임' : '개발'
    const reason = verdict === 'denied' ? '허용 목록 밖이다' : '알 수 없는 라이선스다'
    problems.push(`${kind} ${pkg.name}@${pkg.version}: "${expression}"은 ${reason}`)
  }
  checkNotices(root, runtime, problems)
  checkAssets(root, problems)

  for (const problem of problems) console.error(`[라이선스] ${problem}`)
  if (problems.length > 0) {
    console.error(`[라이선스] 실패 ${problems.length}건`)
    process.exitCode = 1
  } else {
    const dev = installed.size - runtime.size
    console.log(`[라이선스] 통과: 런타임 ${runtime.size}개, 개발 ${dev}개`)
  }
}

if (import.meta.main) main()
