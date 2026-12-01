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

// Fixed decision fixtures exercise the adapter's reply ordering independently
// from the complete, physically conserved walls tested above.
function decisionWith(hands) {
  const state=startGame('east')
  state._model.shoupai=hands.map(hand=>Core.Shoupai.fromString(hand))
  // These fixtures score without dora; the indicator must not come from the random deal.
  state._model.shan._baopai=['m9']
  return state
}
it('resolves a pon ahead of a competing chi in either response order',()=>{
  const initial=decisionWith(['m123456789p1234m3','m12p123456789z12','m33p123456789z12','m999p123s456789z1'])
  const [dealer,next,opposite]=initial._model.player_id
  const offer=play(initial,dealer,'discard:m3_')
  const chi=seatView(offer,next).actions.find(a=>a.startsWith('chi:'))
  const pon=seatView(offer,opposite).actions.find(a=>a.startsWith('pon:'))
  expect(chi).toBeTruthy();expect(pon).toBeTruthy()
  for(const order of [[[next,chi],[opposite,pon]],[[opposite,pon],[next,chi]]]) {
    let s=offer
    for(const [seat,a] of order)s=play(s,seat,a)
    const v=seatView(s,opposite)
    expect(v.turn).toBe(opposite)
    expect(v.players[opposite].melds).toHaveLength(1)
    expect(v.players[next].melds).toHaveLength(0)
  }
})
it('settles ron once, acknowledges results, and moves points on the next hand',()=>{
  const initial=decisionWith(['m123456789p1234z5','m2244p6688s1133z5','m123456p123s789z1','m456789p123s456z2'])
  const [dealer,winner]=initial._model.player_id
  const offered=play(initial,dealer,'discard:z5_')
  const won=play(offered,winner,'ron')
  const v=seatView(won,winner)
  expect(v.result).toMatchObject({winner,title:'ロン和了',score:1600,han:2,fu:25})
  expect(v.result.delta[dealer]).toBe(-1600)
  let settled=won
  for(const seat of [0,1,2,3])settled=play(settled,seat,'next')
  expect(seatView(settled,winner).players[winner].points).toBe(26600)
})
it('riichi deposits exactly one stick and locks the next discard',()=>{
  const initial=decisionWith(['m123456789p44s45z7','m234567p147s148z1','m345678p258s258z2','m456789p369s369z3'])
  const [dealer]=initial._model.player_id
  let state=play(initial,dealer,'riichi:z7_')
  for(let n=0;n<30;n++) {
    const v=seatView(state,dealer)
    if(v.turn===dealer && v.actions.some(a=>a.startsWith('discard:'))) {
      expect(v.pot).toBe(1)
      expect(v.players[dealer].points).toBe(24000)
      expect(v.actions.filter(a=>a.startsWith('discard:'))).toHaveLength(1)
      expect(v.actions.find(a=>a.startsWith('discard:'))).toMatch(/_$/)
      return
    }
    const i=[0,1,2,3].find(i=>seatView(state,i).actions.length)
    state=play(state,i,fallback(seatView(state,i).actions))
  }
  throw new Error('親の次の手番に到達しませんでした')
})
