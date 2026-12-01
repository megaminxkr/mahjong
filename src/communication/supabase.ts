import { createClient } from '@supabase/supabase-js'

// Future room commands call this adapter. Rendering the lobby needs no session.
export function createBrowserClient() {
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) throw new Error('Supabase の公開設定が必要です。')
  return createClient(url, key)
}
