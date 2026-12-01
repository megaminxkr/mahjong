import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js'
import { createBrowserClient } from './supabase'
import type { RoomView, Command } from '../../supabase/functions/_shared/room'
let client:ReturnType<typeof createBrowserClient> | undefined
export const onlineConfigured=Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)
export function connection() { return client ??= createBrowserClient() }
export async function session(create:boolean) {
  const auth=connection().auth
  const {data,error}=await auth.getSession()
  if(error) throw error
  if(data.session) return data.session.user.id
  if(!create) return null
  const login=await auth.signInAnonymously()
  if(login.error || !login.data.user) throw new Error('匿名認証に失敗しました。接続と認証設定を確認してください。')
  return login.data.user.id
}
export async function request(command:Command & {id?:string;nonce?:string}):Promise<RoomView|null> {
  const invoke=()=>connection().functions.invoke('game',{body:command})
  let result=await invoke()
  // A lost response can follow a committed action. Reuse the original nonce.
  const transient=result.error instanceof FunctionsFetchError ||
    (result.error instanceof FunctionsHttpError && [500,502,503,504].includes(result.error.context.status))
  if(transient && (command.nonce || command.type==='view')) {
    await new Promise(resolve=>setTimeout(resolve,350))
    result=await invoke()
  }
  if(result.error) {
    if(result.error instanceof FunctionsHttpError) {
      const message=await result.error.context.json().catch(()=>null)
      throw new Error(message?.error || '卓の状態を確認してください。')
    }
    throw new Error('サーバーに接続できませんでした。')
  }
  return result.data
}
