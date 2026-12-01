import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/mahjong/',
  plugins: [react()],
  build: { license: { fileName: 'THIRD-PARTY-LICENSES.md' } },
  test: { include: ['src/**/*.test.{ts,js}'], environment: 'node' },
})
