import { expect,it } from 'vitest'
import { changeRoom,createRoom,project } from '../../supabase/functions/_shared/room'
it('validates room membership and readiness before serving four distinct seats',()=>{
  let room=createRoom('a',{type:'create',format:'east',name:'甲'})
  expect(()=>project(room,'b','ABC234',1)).toThrow()
  expect(()=>changeRoom(room,'a',{type:'start'},100)).toThrow()
  for(const uid of ['b','c','d'])room=changeRoom(room,uid,{type:'join',name:uid},100)
  expect(()=>changeRoom(room,'e',{type:'join',name:'e'},100)).toThrow()
  for(const uid of ['a','b','c','d'])room=changeRoom(room,uid,{type:'ready',ready:true},100)
  expect(()=>changeRoom(room,'b',{type:'start'},100)).toThrow()
  room=changeRoom(room,'a',{type:'start'},100)
  const before=project(room,'a','ABC234',10)
  expect(before.seats[0]).toEqual({name:'甲',ready:true})
  expect(before.game!.remaining).toBe(69)
  expect(()=>changeRoom(room,'a',{type:'tick'},101)).toThrow()
  const next=changeRoom(room,'a',{type:'tick'},room.deadline)
  expect(project(next,'a','ABC234',11).game!.players.flatMap(p=>p.river)).toHaveLength(1)
})
