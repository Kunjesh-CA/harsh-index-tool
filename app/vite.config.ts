import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { readFileSync } from 'node:fs'

// package.json is the single source of the app version (Phase 11); injected
// as __APP_VERSION__ so the header badge can't drift from it.
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

// Inlines JS/CSS into one dist/index.html so the tool stays a single file
// the team can open directly, matching the current _V16.html delivery model.
export default defineConfig({
  plugins: [viteSingleFile()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  // `npm run dev` against a local API (server/, `npm start` there) for "Load from server".
  server: { proxy: { '/api': 'http://127.0.0.1:3001' } },
  // server/ is a separate package with its own tests (cd server && npm test).
  test: { include: ['src/**/*.test.ts'] },
})
