import { useState } from 'react'
import { Tile } from './Tile'
import { tileName } from '../domain/tileName'
import type { RoomView } from '../../supabase/functions/_shared/room'
const verbs:Record<string,string>={tsumo:'ツモ和了',ron:'ロン',pass:'見送り',abort:'九種九牌',next:'確認',kan:'カン',openkan:'明槓',pon:'ポン',chi:'チー',riichi:'リーチ'}
const positions=['self','right','across','left']
export function Table({room,busy,act}:{room:RoomView;busy:boolean;act:(action:string)=>void}) {
  const g=room.game!
  const [selection,setSelection]=useState('')
  const choice=g.actions.includes(selection)?selection:''
  function submit(a:string) {setSelection('');act(a)}
  if(g.phase==='jieju') return <section className="paper"><h2>最終順位</h2><ol>{g.ranks.map((_,i)=>g.ranks.indexOf(i+1)).map(i=><li key={i}>{room.seats[i]?.name} {g.players[i].points.toLocaleString()} 点</li>)}</ol></section>
  return <>
    <section className="felt" aria-label="麻雀卓">
      {g.players.map((p,id)=>{
        const pos=(id-room.seat+4)%4
        return <div className={'player '+positions[pos]} key={id}>
          <div className={'nameplate '+(g.turn===id?'current':'')}><b>{p.wind}</b> {room.seats[id]?.name} <strong>{p.points.toLocaleString()}</strong> {p.riichi?'立直':''}</div>
          {pos!==0&&<div className="backs" aria-label={`手牌${p.count}枚`}>{Array.from({length:p.count},(_,i)=><i key={i}/>)}</div>}
          <div className="river">{p.river.map((t,i)=><span key={i} className={/[+=-]$/.test(t)?'called':''}><Tile tile={t}/></span>)}</div>
          {p.melds.length>0&&<div className="meld">{p.melds.map((m,i)=><span key={i}>{[...m.slice(1)].filter(n=>/\d/.test(n)).map((n,j)=><Tile key={j} tile={m[0]+n}/>)}</span>)}</div>}
        </div>
      })}
      <div className="table-center"><strong>{g.round}</strong><div>{g.repeats} 本場 ・ 供託 {g.pot}</div><div>残り {g.remaining} 枚</div><div className="dora">ドラ表示 {g.dora.map((t,i)=><Tile key={i} tile={t}/>)}</div></div>
    </section>
    <section className="hand-panel" aria-label="あなたの手牌">
      {g.result&&<div role="status"><h2>{g.result.title} {g.result.winner!=null&&room.seats[g.result.winner]?.name}</h2>
        <p>{g.result.yaku?.join('・')} {g.result.fu&&g.result.fu+'符'} {g.result.han&&g.result.han+'翻'} {g.result.score&&g.result.score+'点'}</p>
        <p>{g.result.delta.map((v,i)=>`${room.seats[i]?.name} ${v>0?'+':''}${v}`).join(' ／ ')}</p></div>}
      <div className="hand">{g.hand.map((t,i)=>{
        const drawn=g.drawn&&i===g.hand.length-1, a='discard:'+t+(drawn?'_':'')
        return <button key={i} className={drawn?'drawn':''} disabled={busy||!g.actions.includes(a)} aria-pressed={a===choice} aria-label={tileName(t)+(drawn?' ツモ牌':'')} onClick={()=>setSelection(a)}><Tile tile={t}/></button>
      })}</div>
      <div className="moves">{g.actions.filter(a=>!a.startsWith('discard:')).map(a=>{
        const [v,p]=a.split(':')
        const pieces=p?.match(/\d/g)?.map(n=>tileName(p[0]+n)).join(' ')
        return <button key={a} disabled={busy} onClick={()=>setSelection(a)} aria-pressed={choice===a}>{verbs[v]} {pieces}</button>
      })}{choice&&<button className="primary" disabled={busy} onClick={()=>submit(choice)}>{choice.startsWith('discard:')?tileName(choice.split(':')[1])+'を打つ':'操作を確定'}</button>}
      {!g.actions.length&&<small>他のプレイヤーの応答を待っています</small>}</div>
    </section>
  </>
}
