// 계층 경계 검사(06의 2.1절 표와 2.2절). src의 import를 모두 모아 표와 대조하고,
// shared·data·sim에서 결정성을 깨는 것(시계, 난수, 로캘, 비동기, 브라우저 전역)을 찾는다.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { type ESTree, parseSync, Visitor } from 'vite'
import { describe, expect, test } from 'vitest'

const SRC = resolve(import.meta.dirname, '../../src')
const TOOLS = resolve(import.meta.dirname, '..')

interface LayerRule {
  /** 값과 타입을 모두 가져올 수 있는 경로(src 기준 접두어) */
  readonly from: readonly string[]
  /** import type으로만 가져올 수 있는 경로 */
  readonly typesFrom?: readonly string[]
  /** sim/에서는 읽기 전용 타입(SIM_READONLY)만 가져올 수 있다 */
  readonly readonlySim?: true
  /** new Worker(new URL(…))로 띄울 수 있는가 */
  readonly spawnsWorkers?: true
  /** 쓸 수 있는 외부 패키지 */
  readonly packages: readonly string[]
}

const PREACT = ['preact', '@preact/signals'] as const
const FONTS = ['@fontsource/cinzel', '@fontsource/gowun-batang', '@fontsource/song-myung'] as const

/**
 * 06의 2.1절 표. 더 긴 접두어가 먼저 맞는다.
 * render/build와 audio/synth는 Worker와 함께 쓰는 순수 함수라 자기 계층의 나머지도 가져오지 못한다.
 */
const RULES: Readonly<Record<string, LayerRule>> = {
  'shared/': { from: ['shared/'], packages: [] },
  'data/': { from: ['shared/', 'data/'], packages: [] },
  'sim/': { from: ['shared/', 'data/', 'sim/'], packages: [] },
  'render/build/': {
    from: ['shared/', 'data/', 'render/build/'],
    typesFrom: ['sim/'],
    readonlySim: true,
    packages: [],
  },
  'render/': {
    from: ['shared/', 'data/', 'render/'],
    typesFrom: ['sim/', 'workers/'],
    readonlySim: true,
    spawnsWorkers: true,
    packages: ['three'],
  },
  'ui/': {
    from: ['shared/', 'data/', 'ui/'],
    typesFrom: ['sim/'],
    readonlySim: true,
    packages: [...PREACT, ...FONTS],
  },
  'audio/synth/': { from: ['shared/', 'data/', 'audio/synth/'], packages: [] },
  'audio/': {
    from: ['shared/', 'data/', 'audio/'],
    typesFrom: ['sim/', 'workers/'],
    readonlySim: true,
    spawnsWorkers: true,
    packages: [],
  },
  'input/': { from: ['shared/', 'input/'], packages: [] },
  'workers/': {
    from: ['shared/', 'data/', 'sim/world/', 'render/build/', 'audio/synth/', 'workers/'],
    typesFrom: ['sim/', 'render/'],
    packages: [],
  },
  // render는 바깥에 index.ts만 연다(05의 4.1절). 엔진은 render 안에서만 쓴다
  'app/': {
    from: ['shared/', 'data/', 'sim/', 'render/index.ts', 'ui/', 'audio/', 'input/', 'app/'],
    typesFrom: ['render/', 'workers/'],
    spawnsWorkers: true,
    packages: [...PREACT, ...FONTS],
  },
}

const PURE_LAYERS = ['shared/', 'data/', 'sim/']

/**
 * render·ui·audio가 sim에서 가져올 수 있는 타입의 이름. TypeScript는 읽기 전용 값을 쓰기 가능한 타입에
 * 넣는 것을 막지 않으므로, 쓰기 가능한 타입(*Data, *State)은 이름부터 닿지 못하게 한다(06의 16.1절).
 */
const SIM_READONLY = /^(\w+View|PlayerMotion)$/

type EdgeKind = 'value' | 'type' | 'worker'
interface Edge {
  readonly specifier: string
  readonly kind: EdgeKind
  /** 타입 간선이 가져오는 이름. 모듈 전체면 null */
  readonly names: readonly string[] | null
}

interface ParsedSource {
  readonly edges: readonly Edge[]
  readonly problems: readonly string[]
}

function literal(node: ESTree.Node | null | undefined): string | null {
  return node?.type === 'Literal' && typeof node.value === 'string' ? node.value : null
}

function isImportMeta(node: ESTree.Node, property: string): boolean {
  return (
    node.type === 'MemberExpression' &&
    node.object.type === 'MetaProperty' &&
    node.property.type === 'Identifier' &&
    node.property.name === property
  )
}

/** 소스 하나에서 다른 모듈로 가는 길을 모두 모은다 */
function parseSource(path: string, source: string): ParsedSource {
  const { program, errors } = parseSync(path, source)
  const edges: Edge[] = []
  const problems = errors.map((error) => `구문 오류: ${error.message}`)

  const add = (kind: EdgeKind, node: ESTree.Node, names: Edge['names'] = null) => {
    const specifier = literal(node)
    if (specifier === null) problems.push('경로가 문자열이 아닌 import는 검사할 수 없다')
    else edges.push({ specifier, kind, names })
  }
  // 선언 전체가 import type일 때만 타입 간선이다. import { type X }는 verbatimModuleSyntax에서
  // 빈 import로 남아 대상 모듈이 실행되고 번들에 들어간다
  const kindOf = (declaration: string | null | undefined) =>
    declaration === 'type' ? 'type' : 'value'
  const nameOf = (node: ESTree.Node) =>
    node.type === 'Identifier' ? node.name : (literal(node) ?? '')

  new Visitor({
    ImportDeclaration(node) {
      const whole = node.specifiers.some((each) => each.type !== 'ImportSpecifier')
      const names = node.specifiers.flatMap((each) =>
        each.type === 'ImportSpecifier' ? [nameOf(each.imported)] : [],
      )
      add(kindOf(node.importKind), node.source, whole ? null : names)
    },
    ExportNamedDeclaration(node) {
      if (!node.source) return
      const names = node.specifiers.map((each) => nameOf(each.local))
      add(kindOf(node.exportKind), node.source, names)
    },
    ExportAllDeclaration(node) {
      add(kindOf(node.exportKind), node.source)
    },
    ImportExpression(node) {
      add('value', node.source)
    },
    TSImportType(node) {
      let first: ESTree.Node | null = node.qualifier
      while (first?.type === 'TSQualifiedName') first = first.left
      add('type', node.source, first ? [nameOf(first)] : null)
    },
    TSExternalModuleReference(node) {
      add('value', node.expression)
    },
    CallExpression(node) {
      if (node.callee.type === 'Identifier' && node.callee.name === 'require') {
        problems.push('require를 쓰지 않는다')
      }
      // 그림에는 import가 없다. 그림만 고르는 한 줄짜리 꼴은 계층을 어길 수 없다
      const [pattern] = node.arguments
      const isArt = /^\.\/[\w/]+\/\*\.webp$/.test(literal(pattern) ?? '')
      if (isImportMeta(node.callee, 'glob') && !isArt) {
        problems.push('import.meta.glob은 계층을 검사할 수 없어 쓰지 않는다')
      }
    },
    NewExpression(node) {
      const [target, base] = node.arguments
      if (node.callee.type !== 'Identifier' || node.callee.name !== 'URL') return
      if (target && base && isImportMeta(base, 'url')) add('worker', target)
    },
  }).visit(program)

  return { edges, problems }
}

function ruleKeyFor(path: string): string | undefined {
  return Object.keys(RULES)
    .filter((prefix) => path.startsWith(prefix))
    .sort((a, b) => b.length - a.length)[0]
}

const matches = (path: string, prefixes: readonly string[] = []) =>
  prefixes.some((prefix) => path.startsWith(prefix))

/** 파일 하나의 위반을 한 줄씩 돌려준다. path는 src 기준 경로다 */
function checkLayers(
  path: string,
  source: string,
  fileExists: (path: string) => boolean = (each) => existsSync(join(SRC, each)),
): string[] {
  const key = ruleKeyFor(path)
  const rule = key === undefined ? undefined : RULES[key]
  if (!rule) return [`${path}: 계층 표에 없는 폴더다`]

  const { edges, problems } = parseSource(path, source)
  const violations = [...problems]
  for (const { specifier, kind, names } of edges) {
    if (!specifier.startsWith('.')) {
      const name = specifier
        .split('/')
        .slice(0, specifier.startsWith('@') ? 2 : 1)
        .join('/')
      if (!rule.packages.includes(name)) violations.push(`쓸 수 없는 패키지 ${specifier}`)
      continue
    }
    const target = relative(SRC, resolve(SRC, dirname(path), specifier.replace(/\?.*$/, '')))
    if (!fileExists(target)) {
      violations.push(`${specifier}가 없다. 상대 import는 확장자까지 적는다`)
    } else if (TEST_FILE.test(target)) {
      violations.push(`${target}를 import할 수 없다. 테스트 파일은 계층과 결정성을 검사하지 않는다`)
    } else if (kind === 'worker') {
      if (!rule.spawnsWorkers || !target.startsWith('workers/')) {
        violations.push(`${target}를 Worker로 띄울 수 없다`)
      }
    } else if (
      !matches(target, rule.from) &&
      !(kind === 'type' && matches(target, rule.typesFrom))
    ) {
      const hint = matches(target, rule.typesFrom) ? '(타입만 된다)' : ''
      violations.push(`${target}를 import할 수 없다${hint}`)
    } else if (rule.readonlySim && target.startsWith('sim/')) {
      const writable = names?.filter((name) => !SIM_READONLY.test(name)) ?? ['모듈 전체']
      if (writable.length > 0) {
        violations.push(
          `${target}에서 ${writable.join(', ')}를 가져올 수 없다. 읽기 전용 타입(*View)만 된다`,
        )
      }
    }
  }
  return violations.map((violation) => `${path}: ${violation}`)
}

/**
 * shared·data·sim에서 쓸 수 없는 전역. 앞 묶음은 ES 표준이라 tsc가 막지 못한다. 뒤 묶음은
 * tsconfig.sim.json의 lib이 막지만, 타입이 새어 들어와도 걸리도록 여기서 한 번 더 본다.
 */
const BANNED_GLOBALS = new Set([
  // globalThis를 거치면 다른 이름을 모두 가릴 수 있어 식별자 자체를 막는다
  ...['globalThis', 'eval', 'Function', 'Date', 'Intl'],
  ...['Promise', 'WeakRef', 'FinalizationRegistry'],
  ...['performance', 'window', 'document', 'navigator', 'console', 'process', 'crypto', 'fetch'],
  ...['localStorage', 'sessionStorage', 'indexedDB', 'queueMicrotask', 'requestAnimationFrame'],
  ...['setTimeout', 'setInterval', 'setImmediate', 'clearTimeout', 'clearInterval'],
])
/** 실행하는 곳의 로캘에 따라 결과가 달라지는 메서드 */
const LOCALE_METHOD = /^(localeCompare|toLocale\w*)$/

/** 같은 명령 기록이 다른 결과를 내게 하거나 상태를 해시에서 숨기는 코드를 찾는다(T-12, 06의 5절) */
function checkDeterminism(path: string, source: string): string[] {
  const found = new Set<string>()
  // 이름이 같은 속성(stats.performance, { performance: 1 })은 전역이 아니므로 뺀다
  const propertyNames = new Set<ESTree.Node>()
  const allowedMath = new Set<ESTree.Node>()

  const { program, comments } = parseSync(path, source)
  for (const { value } of comments) {
    if (/^\/\s*<(reference|amd-)/.test(value)) found.add('/// 지시문. 막아 둔 타입이 들어온다')
    if (/^[\s/*]*@ts-(ignore|expect-error|nocheck)\b/.test(value)) {
      found.add('@ts- 주석. tsc의 검사가 꺼진다')
    }
  }

  const banAsync = (node: { async: boolean }) => {
    if (node.async) found.add('async')
  }
  const banAmbient = (node: { declare?: boolean }) => {
    if (node.declare) found.add('declare. 없는 전역이 있는 것처럼 꾸민다')
  }
  new Visitor({
    MemberExpression(node) {
      const { object, property, computed } = node
      const name = !computed && property.type === 'Identifier' ? property.name : literal(property)
      if (object.type === 'Identifier' && object.name === 'Math') {
        if (name !== null && name !== 'random') allowedMath.add(object)
      }
      if (computed && name !== null && LOCALE_METHOD.test(name)) found.add(name)
      if (!computed) propertyNames.add(property)
    },
    Property(node) {
      if (!node.computed && !node.shorthand) propertyNames.add(node.key)
    },
    PropertyDefinition(node) {
      if (!node.computed) propertyNames.add(node.key)
    },
    TSPropertySignature(node) {
      if (!node.computed) propertyNames.add(node.key)
    },
    PrivateIdentifier(node) {
      found.add(`#${node.name}. hashState가 읽지 못한다. private을 쓴다`)
    },
    AccessorProperty() {
      found.add('accessor. hashState가 읽지 못한다')
    },
    FunctionDeclaration: banAsync,
    FunctionExpression: banAsync,
    ArrowFunctionExpression: banAsync,
    AwaitExpression() {
      found.add('await')
    },
    ForOfStatement(node) {
      if (node.await) found.add('await')
    },
    ImportExpression() {
      found.add('import()')
    },
    VariableDeclaration: banAmbient,
    TSDeclareFunction: banAmbient,
    ClassDeclaration: banAmbient,
    TSModuleDeclaration: banAmbient,
  }).visit(program)
  new Visitor({
    Identifier(node) {
      if (LOCALE_METHOD.test(node.name)) found.add(node.name)
      if (propertyNames.has(node)) return
      if (BANNED_GLOBALS.has(node.name)) found.add(node.name)
      if (node.name === 'Math' && !allowedMath.has(node)) found.add('Math.random')
    },
  }).visit(program)

  return [...found].map((name) => `${path}: 쓸 수 없다: ${name}`)
}

const TEST_FILE = /\.(test|spec)\.\w+$/
const SOURCE_FILE = /\.tsx?$/
/** 코드가 들어 있지 않아 import를 볼 필요가 없는 파일 */
const ASSET_FILE = /\.(css|glsl|vert|frag|webp)$/

/** 도는 검사가 하나도 없는 파일이면 그 까닭을 돌려준다 */
function findUnchecked(path: string, layer: 'src' | 'tools'): string | null {
  if (TEST_FILE.test(path)) {
    return path.endsWith('.test.ts') ? null : `${path}: 테스트는 *.test.ts만 실행된다`
  }
  if (layer === 'tools' || SOURCE_FILE.test(path) || ASSET_FILE.test(path)) return null
  return `${path}: 모르는 확장자다. 계층과 결정성을 검사할 수 없다`
}

function filesIn(root: string): string[] {
  return readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((path) => !basename(path).startsWith('.') && statSync(join(root, path)).isFile())
    .sort()
}

describe('src', () => {
  const paths = filesIn(SRC)
  const files = paths
    .filter((path) => SOURCE_FILE.test(path) && !TEST_FILE.test(path))
    .map((path) => ({ path, source: readFileSync(join(SRC, path), 'utf8') }))

  test('검사할 파일이 있다', () => {
    expect(files.length).toBeGreaterThan(0)
  })

  test('검사에서 빠지는 파일이 없다', () => {
    const unchecked = [
      ...paths.map((path) => findUnchecked(path, 'src')),
      ...filesIn(TOOLS).map((path) => findUnchecked(path, 'tools')),
    ]
    expect(unchecked.filter((each) => each !== null)).toEqual([])
  })

  test('계층 사이의 import가 표와 같다', () => {
    expect(files.flatMap(({ path, source }) => checkLayers(path, source))).toEqual([])
  })

  test('shared·data·sim에 결정성을 깨는 코드가 없다', () => {
    const pure = files.filter(({ path }) => matches(path, PURE_LAYERS))
    expect(pure.flatMap(({ path, source }) => checkDeterminism(path, source))).toEqual([])
  })
})

describe('검사기: import', () => {
  const check = (path: string, source: string) => checkLayers(path, source, () => true)

  test.each([
    ['sim/a.ts', `import { x } from '../data/x.ts'`],
    ['render/a.ts', `import type { SimView } from '../sim/view.ts'`],
    ['render/a.ts', `import type { EnemyView, PlayerMotion } from '../sim/view.ts'`],
    ['render/a.ts', `type V = import('../sim/view.ts').EnemyView`],
    ['app/a.ts', `import type { EnemyData } from '../sim/view.ts'`],
    ['render/a.ts', `import { Color } from 'three'; import 'three/addons/x.js'`],
    ['render/materials/a.ts', `import glsl from '../shaders/common.glsl?raw'`],
    [
      'render/world/a.ts',
      `new Worker(new URL('../../workers/chunk.worker.ts', import.meta.url), { type: 'module' })`,
    ],
    ['workers/a.ts', `import { mesh } from '../render/build/propMesh.ts'`],
    ['workers/a.ts', `import { generate } from '../sim/world/generate.ts'`],
    ['app/a.ts', `import { createRenderer } from '../render/index.ts'`],
    ['ui/a.tsx', `import { signal } from '@preact/signals'`],
    ['sim/a.ts', `// import 'three'\nconst text = "import x from 'three'"`],
  ])('%s: %s 는 된다', (path, source) => {
    expect(check(path, source)).toEqual([])
  })

  test.each([
    ['shared/a.ts', `import { x } from '../data/x.ts'`],
    ['data/a.ts', `import type { x } from '../sim/x.ts'`],
    ['sim/a.ts', `import { Vector3 } from 'three'`],
    ['sim/a.ts', `import type { Vector3 } from 'three'`],
    ['sim/a.ts', `import { x } from '../render/index.ts'`],
    ['sim/a.ts', `export * from '../ui/x.ts'`],
    ['sim/a.ts', `const x = await import('../app/x.ts')`],
    ['sim/a.ts', `type X = import('../render/x.ts').X`],
    ['render/a.ts', `import { step } from '../sim/sim.ts'`],
    ['render/a.ts', `import { type SimView, step } from '../sim/sim.ts'`],
    ['render/a.ts', `import { x } from '../ui/x.ts'`],
    ['render/build/a.ts', `import { Color } from 'three'`],
    ['render/build/a.ts', `import { x } from '../engine/targets.ts'`],
    ['ui/a.ts', `import { x } from '../audio/x.ts'`],
    ['input/a.ts', `import type { SimView } from '../sim/view.ts'`],
    ['workers/a.ts', `import { x } from '../render/engine/x.ts'`],
    ['workers/a.ts', `import { x } from '../sim/sim.ts'`],
    ['app/a.ts', `import { x } from '../render/engine/x.ts'`],
    ['app/a.ts', `import { Color } from 'three'`],
    ['app/a.ts', 'const x = await import(name)'],
    ['app/a.ts', `const x = import.meta.glob('../sim/*.ts')`],
    ['ui/a.ts', `new Worker(new URL('../workers/x.ts', import.meta.url))`],
    ['misc/a.ts', ''],
    // 이름마다 붙인 type은 빈 import로 남아 대상 모듈이 실행된다
    ['render/a.ts', `import { type SimView } from '../sim/view.ts'`],
    ['render/a.ts', `export { type SimView } from '../sim/view.ts'`],
    // sim의 쓰기 가능한 타입
    ['render/a.ts', `import type { TransformData } from '../sim/view.ts'`],
    ['render/a.ts', `import type { SimView, TransformData as View } from '../sim/view.ts'`],
    ['render/a.ts', `import type * as Sim from '../sim/view.ts'`],
    ['render/a.ts', `export type * from '../sim/view.ts'`],
    ['render/a.ts', `type T = import('../sim/view.ts').TransformData`],
    ['render/build/a.ts', `import type { Collider } from '../../sim/world/world.ts'`],
    ['ui/a.ts', `import type { PlayerState } from '../sim/state.ts'`],
    ['audio/a.ts', `import type { SimViewData } from '../sim/view.ts'`],
    ['sim/a.ts', `export { leak } from './leak.test.ts'`],
  ])('%s: %s 는 막힌다', (path, source) => {
    expect(check(path, source)).toHaveLength(1)
  })

  test('확장자를 빼면 막힌다', () => {
    const exists = (path: string) => path === 'data/x.ts'
    expect(checkLayers('sim/a.ts', `import { x } from '../data/x'`, exists)).toHaveLength(1)
    expect(checkLayers('sim/a.ts', `import { x } from '../data/x.ts'`, exists)).toEqual([])
  })
})

describe('검사기: 파일', () => {
  test.each(['sim/a.ts', 'ui/a.tsx', 'sim/a.test.ts', 'ui/a.module.css', 'render/shaders/a.frag'])(
    '%s 는 된다',
    (path) => {
      expect(findUnchecked(path, 'src')).toBeNull()
    },
  )

  test.each([
    ...['sim/a.mts', 'sim/a.cts', 'sim/a.js', 'ui/a.jsx', 'sim/a.mjs'],
    ...['ui/a.test.tsx', 'sim/a.spec.ts', 'sim/a.test.mts'],
  ])('%s 는 막힌다', (path) => {
    expect(findUnchecked(path, 'src')).not.toBeNull()
  })

  test('tools의 테스트도 실행되는 이름만 쓴다', () => {
    expect(findUnchecked('browser/a.test.tsx', 'tools')).not.toBeNull()
    expect(findUnchecked('browser/a.mjs', 'tools')).toBeNull()
  })
})

describe('검사기: 결정성', () => {
  test.each([
    'const a = Math.floor(1.5) + Math.PI',
    'const a = stats.performance',
    'interface A { performance: number }',
    '// Math.random, Date.now()를 쓰지 않는다',
    '/// 세 줄 빗금 설명',
    'class A { private stamina = 1 }',
    'function f(a: number) { return a }',
  ])('%s 는 된다', (source) => {
    expect(checkDeterminism('sim/a.ts', source)).toEqual([])
  })

  test.each([
    ['Math.random', 'const a = Math.random()'],
    ['Math.random', `const a = Math['random']()`],
    ['Math.random', 'const { random } = Math'],
    ['Date', 'const a = Date.now()'],
    ['Date', 'const a = new Date()'],
    ['Date', 'function f(at: Date) {}'],
    ['performance', 'const a = performance.now()'],
    ['performance', 'const a = { performance }'],
    ['globalThis', 'const a = globalThis.Date.now()'],
    ['globalThis', 'const { Date: Clock } = globalThis; Clock.now()'],
    ['globalThis', 'const { Math: M } = globalThis; M.random()'],
    ['globalThis', 'const root = globalThis; root.Date.now()'],
    [
      'globalThis',
      '(globalThis as unknown as { performance: { now(): number } }).performance.now()',
    ],
    ['globalThis', '(globalThis as unknown as { window: { innerWidth: number } }).window'],
    ['window', 'const a = window.innerWidth'],
    ['document', 'const a = document.title'],
    ['setTimeout', 'setTimeout(f, 1)'],
    ['console', 'console.log(1)'],
    ['Function', `Function('return 1')()`],
    ['/// 지시문', '/// <reference lib="dom" />\nconst a = 1'],
    ['/// 지시문', '/// <reference types="node" />\nconst a = 1'],
    ['@ts- 주석', '// @ts-expect-error\nconst a = innerWidth'],
    ['declare', 'declare const innerWidth: number'],
    ['declare', 'declare global { const innerWidth: number }'],
    ['Intl', `new Intl.DateTimeFormat('en', { second: 'numeric' }).format()`],
    ['localeCompare', `'ä'.localeCompare('z')`],
    ['localeCompare', `'ä'['localeCompare']('z')`],
    ['toLocaleString', '(1.5).toLocaleString()'],
    ['toLocaleUpperCase', `const { toLocaleUpperCase } = 'i'`],
    ['Promise', 'const a = Promise.resolve()'],
    ['WeakRef', 'const a = new WeakRef(b)'],
    ['FinalizationRegistry', 'const a = new FinalizationRegistry(f)'],
    ['async', 'const f = async () => {}'],
    ['async', 'class A { async f() {} }'],
    ['await', 'await f()'],
    ['await', 'for await (const a of b) {}'],
    ['import()', `import('./b.ts')`],
    ['#stamina', 'class A { #stamina = 1 }'],
    ['accessor', 'class A { accessor stamina = 1 }'],
  ])('%s: %s 는 막힌다', (name, source) => {
    const problems = checkDeterminism('sim/a.ts', source)
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain(`쓸 수 없다: ${name}`)
  })

  test('비동기로 상태를 바꾸는 함수는 까닭마다 막힌다', () => {
    const source = 'const f = async (s) => { await Promise.resolve(); s.x += 1 }'
    expect(checkDeterminism('sim/a.ts', source)).toHaveLength(3)
  })
})
