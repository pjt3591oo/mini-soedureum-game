import preact from '@preact/preset-vite'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [preact()],
  // 기본값 iife는 모듈 Worker와 어긋난다
  worker: { format: 'es' },
  // 번들에 든 패키지의 고지 파일(dist/.vite/license.md)을 만든다
  build: {
    license: true,
    // 4 KiB보다 작은 글꼴 조각이 CSS에 박히면 쓰지 않는 글자까지 처음에 내려받는다
    assetsInlineLimit: (path) => (/\.woff2?$/.test(path) ? false : undefined),
  },
})
