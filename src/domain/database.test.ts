import { it,expect } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
it('migration enforces per-user reads, server-only writes, version CAS and atomic receipts',async()=>{
  const db=new PGlite(), uid='00000000-0000-4000-8000-000000000001', outsider='00000000-0000-4000-8000-000000000002'
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql as $$ select current_setting('request.jwt.claim.sub',true)::uuid $$;
      grant usage on schema auth to authenticated; create publication supabase_realtime;
      insert into auth.users values ('${uid}'), ('${outsider}')`)
    await db.exec(readFileSync('supabase/migrations/20261201000100_game.sql','utf8'))
    await db.exec('set role service_role')
    const save=(version:number,nonce:string)=>db.query<{revision:number}>('select public.shifuso_save($1,$2,$3,$4,$5,$6) as revision',
      ['ABC234',version,JSON.stringify({seats:[{uid},null,null,null]}),uid,nonce,'ready'])
    const nonce=crypto.randomUUID()
    expect((await save(0,nonce)).rows[0].revision).toBe(1)
    expect((await save(0,crypto.randomUUID())).rows[0].revision).toBe(0)
    await expect(save(1,nonce)).rejects.toThrow()
    expect((await db.query('select shifuso_receipt($1,$2) as id',[uid,nonce])).rows).toEqual([{id:'ABC234'}])
    await db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${uid}'`)
    expect((await db.query('select room_id,version from public.shifuso_updates')).rows).toEqual([{room_id:'ABC234',version:1}])
    await db.exec(`set request.jwt.claim.sub='${outsider}'`)
    expect((await db.query('select * from public.shifuso_updates')).rows).toEqual([])
    await expect(db.query("select shifuso_load('ABC234')")).rejects.toThrow(/permission denied/)
    await expect(db.query('select * from shifuso.rooms')).rejects.toThrow(/permission denied/)
    await expect(db.query('update public.shifuso_updates set version=99')).rejects.toThrow(/permission denied/)
    await db.exec('reset role; set role anon')
    await expect(db.query('select * from public.shifuso_updates')).rejects.toThrow(/permission denied/)
  } finally {await db.close()}
},20000)
