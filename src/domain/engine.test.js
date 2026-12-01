import { expect, it } from 'vitest'
import Core from '@kobalab/majiang-core'
import { startGame, play, seatView, shuffledWall, tileOf, fallback } from '../../supabase/functions/_shared/engine.js'

it('136 physical tiles: four copies per face and precisely three red fives',()=>{
  const ids=shuffledWall()
  expect(new Set(ids).size).toBe(136)
  expect(Math.min(...ids)).toBe(0)
  expect(Math.max(...ids)).toBe(135)
  const faces=ids.map(tileOf)
  expect(faces.filter(p=>p[1]==='0').sort()).toEqual(['m0','p0','s0'])
  expect(Object.values(Object.groupBy(faces,p=>p.replace('0','5')))).toHaveLength(34)
  for(const group of Object.values(Object.groupBy(faces,p=>p.replace('0','5'))))expect(group).toHaveLength(4)
})
it.each(['east','hanchan'])('scores and tiles conserved through final ranking (%s)',format=>{
  let state=startGame(format),steps=0
  while(steps++<2400) {
    const views=[0,1,2,3].map(i=>seatView(state,i)), g=views[0]
    expect(g.players.reduce((s,p)=>s+p.points,1000*g.pot)).toBe(100000)
    const faces=[...state._model.shan._pai,...views.flatMap(v=>v.hand)]
    for(const p of g.players) {
      faces.push(...p.river.filter(t=>!/[+=-]$/.test(t)).map(t=>t.slice(0,2)))
      for(const meld of p.melds)faces.push(...meld.match(/\d/g).map(n=>meld[0]+n))
    }
    expect(faces.length).toBe(136)
    for(const group of Object.values(Object.groupBy(faces,p=>p.replace('0','5'))))expect(group).toHaveLength(4)
    if(g.phase==='jieju'){expect([...g.ranks].sort()).toEqual([1,2,3,4]);return}
    const seat=views.findIndex(v=>v.actions.length)
    const actions=views[seat].actions
    state=play(state,seat,actions.find(a=>['tsumo','ron'].includes(a))||fallback(actions))
  }
  throw Error('終局しませんでした')
})
it('illegal turn, fabricated call and hidden information',()=>{
  const s=startGame('east'),active=seatView(s,0).turn, other=(active+1)%4
  expect(()=>play(s,other,'discard:m1')).toThrow()
  expect(()=>play(s,active,'pon:z111+')).toThrow()
  const v=seatView(s,other)
  expect(v.players.every(p=>Object.keys(p).sort().join() === 'count,melds,points,riichi,river,wind')).toBe(true)
  expect(v.hand.length).toBe(13)
  expect(Object.keys(v).sort()).toEqual(['round','repeats','pot','remaining','dora','turn','phase','ranks','hand','drawn','players','actions','result'].sort())
})
const hands=[
  ['m123456p234s78z22','s9+',1,0,0,0],
  ['m123456p234s78z22','s9+',0,1500,30,1],
  ['m123456p234s78z22s9',null,1,1100,30,1],
  ['m2244p6688s1133z5','z5+',1,1600,25,2],
  ['m19p19s19z1234567','m1+',1,64000,0,0],
  ['m1112223334445','m5+',1,64000,0,0],
  ['m123456789p44s45','s6+',1,3900,30,3],
  ['m22233p345s34567','s8+',1,1300,40,1],
  ['m123p123s12z11122','s3+',1,8000,50,5],
]
it.each(hands)('score %s win %s wind %i', (hand,tile,wind,score,fu,han)=>{
  const h=Core.Util.hule(Core.Shoupai.fromString(hand),tile,{rule:Core.rule(),zhuangfeng:0,menfeng:wind,hupai:{},baopai:[],jicun:{changbang:0,lizhibang:0}})
  expect([h.defen,h.fu??0,h.fanshu??0]).toEqual([score,fu,han])
  if(h.fenpei)expect(h.fenpei.reduce((a,b)=>a+b)).toBe(0)
})
it('riichi and dora stack; waits and furiten restrict ron',()=>{
  const hand=Core.Shoupai.fromString('m123456p234s78z22')
  expect(Core.Util.tingpai(hand).sort()).toEqual(['s6','s9'])
  expect(Core.Game.allow_hule(Core.rule(),hand,'s9+',0,1,true,false)).toBe(false)
  const scored=Core.Util.hule(hand,'s9+',{rule:Core.rule(),zhuangfeng:0,menfeng:1,hupai:{lizhi:1},baopai:['s8'],jicun:{changbang:0,lizhibang:0}})
  expect([scored.fanshu,scored.fu,scored.defen]).toEqual([2,40,2600])
})
