import { defineConfig } from 'vitest/config'
import { loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({mode}) => {
  const env=loadEnv(mode,process.cwd(),'VITE_')
  const key=env.VITE_SUPABASE_PUBLISHABLE_KEY
  if(key && !key.startsWith('sb_publishable_')) {
    let role:unknown
    try {
      role=JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role
    } catch { /* Only public legacy anon JWTs can be embedded. */ }
    if(role !== 'anon') throw new Error('Supabaseの公開キーを設定してください。')
  }
  return {
    base: '/mahjong/',
    plugins: [react()],
    build: { license: { fileName: 'THIRD-PARTY-LICENSES.md' } },
    test: { include: ['src/**/*.test.{ts,js}'], environment: 'node' },
  }
})
