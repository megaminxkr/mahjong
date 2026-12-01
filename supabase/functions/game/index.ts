import { InvalidMove } from '../_shared/engine.js'
import { createClient } from '@supabase/supabase-js'
import { changeRoom, createRoom, project, seatOf } from '../_shared/room.ts'
import type { Command, Room } from '../_shared/room.ts'

const origins = new Set((Deno.env.get('GAME_ORIGINS') || 'https://megaminxkr.github.io').split(','))
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } })
const verbs = ['create','join','leave','ready','start','play','tick','view']
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ23456789'
function code() {
  let id = ''
  while (id.length < 6) {
    const n = crypto.getRandomValues(new Uint8Array(1))[0]
    if (n < 256 - 256 % alphabet.length) id += alphabet[n % alphabet.length]
  }
  return id
}
class Problem extends Error {
  constructor(message: string, readonly status: number) { super(message) }
}
async function rpc(name: string, params: Record<string, unknown>) {
  const {data,error} = await db.rpc('shifuso_' + name, params)
  if (error?.code === '23505' && name === 'save') return 0
  if (error) throw new Problem('状態の保存・取得に失敗しました。再接続してください。',503)
  return data
}
async function load(id: string): Promise<{state: Room; version: number} | null> {
  return await rpc('load',{code:id})
}
async function body(req: Request) {
  const reader=req.body?.getReader()
  if (!reader) throw new Problem('要求が空です。',400)
  const bytes = new Uint8Array(2048)
  let used=0
  for (;;) {
    const part=await reader.read()
    if (part.done) break
    if (used+part.value.length>bytes.length) { await reader.cancel(); throw new Problem('要求が大きすぎます。',413) }
    bytes.set(part.value,used); used+=part.value.length
  }
  try { return JSON.parse(new TextDecoder().decode(bytes.subarray(0,used))) }
  catch { throw new Problem('JSON形式を確認してください。',400) }
}
Deno.serve(async req => {
  const origin=req.headers.get('origin')
  const headers = { 'Access-Control-Allow-Origin': origin && origins.has(origin) ? origin : 'null',
    'Vary':'Origin','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store' }
  const output=(data:unknown,status=200)=>Response.json(data,{status,headers})
  try {
    if (origin && !origins.has(origin)) throw new Problem('許可されていない接続元です。',403)
    if (req.method==='OPTIONS') return new Response(null,{status:204,headers})
    if (req.method!=='POST') throw new Problem('POSTを使用してください。',405)
    const jwt=req.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1]
    if (!jwt) throw new Problem('認証が必要です。',401)
    const {data,error}=await db.auth.getUser(jwt)
    if(error || !data.user) throw new Problem('セッションを確認してください。',401)
    const uid=data.user.id, msg=await body(req)
    if (!msg || !verbs.includes(msg.type)) throw new Problem('操作が不明です。',400)
    const cmd: Command=msg
    if (!await rpc('budget',{actor_id:uid,cost: ['create','join'].includes(cmd.type)?12:1}))
      throw new Problem('少し待ってから再度お試しください。',429)
    let id=msg.id
    if (cmd.type!=='create' && !(typeof id==='string' && /^[A-Z2-9]{6}$/.test(id))) throw new Problem('ルームIDを確認してください。',400)
    if (cmd.type === 'view') {
      const entry=await load(id)
      if (!entry || seatOf(entry.state,uid)<0) throw new Problem('参加中の卓が見つかりません。',404)
      return output(project(entry.state,uid,id,entry.version))
    }
    if (typeof msg.nonce!=='string' || !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(msg.nonce)) throw new Problem('操作IDが不正です。',400)
    const receipt={actor_id:uid,nonce:msg.nonce}
    for (let retry=0;retry<4;retry++) {
      const done=await rpc('receipt',receipt)
      if(done) {
        const entry=await load(done)
        return output(entry && seatOf(entry.state,uid)>=0 ? project(entry.state,uid,done,entry.version) : null)
      }
      let state:Room, expected=0
      if(cmd.type==='create') { id=code(); state=createRoom(uid,cmd) }
      else {
        const entry=await load(id)
        if(!entry || (cmd.type!=='join' && seatOf(entry.state,uid)<0)) throw new Problem('卓が見つかりません。',404)
        expected=entry.version
        if(!['join','ready'].includes(cmd.type) && cmd.version!==expected) throw new Problem('卓が更新されました。',409)
        state=changeRoom(entry.state,uid,cmd,Date.now())
      }
      const revision=await rpc('save',{code:id,expected,payload:state,...receipt,verb:cmd.type})
      if(revision) return output(cmd.type==='leave'?null:project(state,uid,id,revision))
    }
    throw new Problem('卓が更新されました。再試行してください。',409)
  } catch(error) {
    if (error instanceof Problem || error instanceof InvalidMove)
      return output({error: error.message}, error instanceof Problem ? error.status : 400)
    return output({error:'処理に失敗しました。卓の状態を再取得してください。'},500)
  }
})
