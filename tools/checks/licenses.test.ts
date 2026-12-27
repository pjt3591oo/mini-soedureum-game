import { expect, test } from 'vitest'
import { DEV_ALLOWED, judgeLicense, licenseExpression, RUNTIME_ALLOWED } from './licenses.ts'

test.each([
  ['MIT', 'allowed', 'allowed'],
  ['OFL-1.1', 'allowed', 'allowed'],
  ['MPL-2.0', 'denied', 'allowed'],
  ['CC-BY-4.0', 'denied', 'allowed'],
  ['CC-BY-NC-4.0', 'denied', 'denied'],
  ['GPL-3.0-only', 'denied', 'denied'],
  ['MIT OR GPL-3.0-only', 'allowed', 'allowed'],
  ['(GPL-2.0-only OR MPL-2.0)', 'denied', 'allowed'],
  ['MIT AND GPL-3.0-only', 'denied', 'denied'],
  // AND가 먼저 묶인다
  ['MIT OR ISC AND GPL-3.0-only', 'allowed', 'allowed'],
  ['(MIT OR ISC) AND GPL-3.0-only', 'denied', 'denied'],
  ['', 'unknown', 'unknown'],
  ['UNLICENSED', 'unknown', 'unknown'],
  ['SEE LICENSE IN LICENSE.txt', 'unknown', 'unknown'],
  ['MIT OR', 'unknown', 'unknown'],
  ['(MIT', 'unknown', 'unknown'],
  ['Apache-2.0 WITH LLVM-exception', 'unknown', 'unknown'],
])('"%s"는 런타임에서 %s, 개발에서 %s', (expression, runtime, dev) => {
  expect(judgeLicense(expression, RUNTIME_ALLOWED)).toBe(runtime)
  expect(judgeLicense(expression, DEV_ALLOWED)).toBe(dev)
})

test('package.json의 옛 표기를 읽고, 없으면 unknown이 된다', () => {
  expect(licenseExpression({ license: 'MIT' })).toBe('MIT')
  expect(licenseExpression({ license: { type: 'ISC' } })).toBe('ISC')
  const both = licenseExpression({ licenses: [{ type: 'MIT' }, { type: 'GPL-2.0-only' }] })
  expect(judgeLicense(both, DEV_ALLOWED)).toBe('denied')
  expect(judgeLicense(licenseExpression({}), DEV_ALLOWED)).toBe('unknown')
  expect(judgeLicense(licenseExpression({ licenses: [{}] }), DEV_ALLOWED)).toBe('unknown')
})
