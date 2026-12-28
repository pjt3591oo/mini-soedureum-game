import { defineConfig } from 'vitest/config'

// 이 파일이 있으면 Vitest는 vite.config.ts를 읽지 않는다
export default defineConfig({
  test: {
    environment: 'node',
    // 완주를 통째로 돌리는 시험이 있다. 다른 일이 함께 도는 기계에서도 시간 제한만으로 떨어지지 않게 한다
    testTimeout: 60_000,
    hookTimeout: 60_000,
    include: ['src/**/*.test.ts', 'tools/**/*.test.ts'],
    coverage: { provider: 'v8', include: ['src/sim/**/*.ts'] },
  },
})
