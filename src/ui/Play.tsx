import { useCallback, useEffect, useRef, useState } from 'react'
import { connection, onlineConfigured, request, session } from '../communication/online'
import { Table } from './Table'
import type { Command, RoomView } from '../../supabase/functions/_shared/room'
import { fallback, play, seatView, startGame } from '../../supabase/functions/_shared/engine.js'
import type { Format, GameState } from '../../supabase/functions/_shared/engine.js'

const savedRoom='shifuso.room', savedName='shifuso.name'
function localRoom(format:Format,name:string) {
  let state=startGame(format)
  function simulate(game:GameState):RoomView {
    state=game
    while(seatView(state,0).phase!=='jieju' && !seatView(state,0).actions.length) {
      let moved=false
      for(let i=1;i<4;i++) {
        const actions=seatView(state,i).actions
        const a=actions.find(a=>a==='ron'||a==='tsumo') || fallback(actions)
        if(a) {state=play(state,i,a);moved=true;break}
      }
      if(!moved) throw new Error('進行できる席がありません。')
    }
    return {id:'LOCAL',version:0,seat:0,host:true,deadline:0,format,
      seats:[name,'南風','西風','北風'].map(name=>({name,ready:true})),game:seatView(state,0)}
  }
  return {initial:simulate(state), act:(a:string)=>simulate(play(state,0,a))}
}

export function Play({format,invite}:{format:Format;invite:string|null}) {
  const [name,setName]=useState(()=>localStorage.getItem(savedName)||'')
  const [code,setCode]=useState(invite||'')
  const [room,setRoom]=useState<RoomView|null>(null), [busy,setBusy]=useState(false)
  const [message,setMessage]=useState(''), [network,setNetwork]=useState('')
  const [large,setLarge]=useState(()=>localStorage.getItem('shifuso.large')==='1')
  const local=useRef<ReturnType<typeof localRoom>|null>(null), lock=useRef(false)
  const rid=room?.id, rev=room?.version, deadline=room?.deadline
  const accept=useCallback((r:RoomView|null)=>setRoom(old=>r&&old?.id===r.id&&old.version>r.version?old:r),[])
  useEffect(()=>{
    const id=localStorage.getItem(savedRoom)
    if(!id||!onlineConfigured||(invite&&invite!==id)) return
    let active=true
    void session(false).then(uid=>uid ? request({type:'view',id}) : null).then(r=>{
      if(active&&r&&!local.current)accept(r)
    }).catch(()=>{if(active)setMessage('前回の卓に復帰できません。ルームIDで参加し直してください。')})
    return ()=>{active=false}
  },[invite,accept])
  useEffect(()=>{
    if(!rid||rid==='LOCAL')return
    let active=true, subscribed=false, reading=false, again=false, failures=0
    let retry:ReturnType<typeof setTimeout>
    async function refresh() {
      if(!active)return
      if(reading){again=true;return}
      clearTimeout(retry)
      reading=true
      try {
        const r=await request({type:'view',id:rid})
        if(active){accept(r);failures=0;setNetwork(subscribed?'接続中':'再接続待ち')}
      } catch {
        if(active){
          setNetwork('再接続待ち')
          retry=setTimeout(refresh,Math.min(15000,500*2**Math.min(failures++,5)))
        }
      } finally {
        reading=false
        if(active&&again){again=false;void refresh()}
      }
    }
    const channel=connection().channel('table-'+rid).on('postgres_changes',{
      event:'*',schema:'public',table:'shifuso_updates',filter:'room_id=eq.'+rid
    },()=>{void refresh()}).subscribe(status=>{
      if(!active)return
      subscribed=status==='SUBSCRIBED'
      setNetwork(subscribed?'接続中':'再接続待ち')
      if(status==='SUBSCRIBED')void refresh()
    })
    window.addEventListener('online',refresh)
    window.addEventListener('focus',refresh)
    return ()=>{active=false;clearTimeout(retry);window.removeEventListener('online',refresh);window.removeEventListener('focus',refresh);void connection().removeChannel(channel)}
  },[rid,accept])
  useEffect(()=>{
    if(!rid||!deadline)return
    let active=true, timer:ReturnType<typeof setTimeout>
    const tick=async()=>{
      try{
        const r=await request({type:'tick',id:rid,version:rev,nonce:crypto.randomUUID()})
        if(active)accept(r)
      }catch{
        try{const r=await request({type:'view',id:rid});if(active)accept(r)}catch{/* retry after reconnect */}
      }
      if(active)timer=setTimeout(tick,5000)
    }
    timer=setTimeout(tick,Math.max(100,deadline-Date.now()+400))
    return ()=>{active=false;clearTimeout(timer)}
  },[rid,deadline,rev,accept])
  async function send(cmd:Command) {
    if(lock.current)return
    lock.current=true;setBusy(true);setMessage('')
    try{
      const entering=['create','join'].includes(cmd.type)
      if(entering&&!name.trim())throw new Error('表示名を入力してください。')
      if(!await session(entering))throw new Error('セッションがありません。')
      localStorage.setItem(savedName,name.trim())
      const command={...cmd,id:rid??code.toUpperCase(),name,format,version:rev,nonce:crypto.randomUUID()}
      const r=await request(command)
      if(r){localStorage.setItem(savedRoom,r.id);history.replaceState(null,'','#/room/'+r.id)}
      else {localStorage.removeItem(savedRoom);history.replaceState(null,'',location.pathname)}
      accept(r)
    }catch(e){setMessage(e instanceof Error?e.message:'通信に失敗しました。')
      if(rid)try{accept(await request({type:'view',id:rid}))}catch{/* retain last known view */}
    }finally{lock.current=false;setBusy(false)}
  }
  const alert=message&&<p role="alert">{message}</p>
  if(!room)return <section className="paper setup"><h2>卓に着く</h2>
    <label>表示名<input maxLength={16} value={name} onChange={e=>setName(e.target.value)} placeholder="ニックネーム"/></label>
    <button className="primary" disabled={busy||!onlineConfigured} onClick={()=>void send({type:'create'})}>卓を作る</button>
    <label>ルームID<input maxLength={6} value={code} onChange={e=>setCode(e.target.value.toUpperCase())} placeholder="ABC234"/></label>
    <button disabled={busy||!onlineConfigured||!/^[A-Z2-9]{6}$/.test(code)} onClick={()=>void send({type:'join'})}>参加する</button>
    {!onlineConfigured&&<p>オンライン対戦にはSupabaseの公開設定が必要です。</p>}
    <button disabled={busy} onClick={()=>{local.current=localRoom(format,name.trim()||'あなた');setRoom(local.current.initial);setMessage('')}}>ローカル練習を開始</button>{alert}</section>
  return <section data-version={room.version} className={'play-area '+(large?'large':'')}><div className="toolbar"><b>{rid==='LOCAL'?'ローカル練習':'ルーム '+room.id}</b>
    {rid!=='LOCAL'&&<small>{network||'接続確認中'}</small>}
    <details><summary>設定</summary><label><input type="checkbox" checked={large} onChange={e=>{setLarge(e.target.checked);localStorage.setItem('shifuso.large',e.target.checked?'1':'0')}}/>文字を大きくする</label></details>
    {(rid==='LOCAL'||!room.game||room.game.phase==='jieju')&&<button disabled={busy} onClick={()=>{if(local.current){local.current=null;setRoom(null)}else void send({type:'leave'})}}>退出</button>}</div>
    {alert}
    {room.game?<Table room={room} busy={busy} act={action=>{if(local.current)setRoom(local.current.act(action));else void send({type:'play',action})}}/>:
      <div className="paper"><h2>待機卓 ・ {room.format==='east'?'東風戦':'半荘戦'}</h2>
      <label>招待URL<input readOnly value={location.origin+location.pathname+'#/room/'+room.id} onFocus={e=>e.target.select()}/></label>
      <ol>{room.seats.map((p,i)=><li key={i}>{p?.name??'空席'} {p&&(p.ready?'準備完了':'準備中')}</li>)}</ol>
      <button disabled={busy} onClick={()=>void send({type:'ready',ready:!room.seats[room.seat]?.ready})}>{room.seats[room.seat]?.ready?'準備を取り消す':'準備完了'}</button>
      {room.host&&<button className="primary" disabled={busy||!room.seats.every(p=>p?.ready)} onClick={()=>void send({type:'start'})}>対局開始</button>}</div>}
  </section>
}
