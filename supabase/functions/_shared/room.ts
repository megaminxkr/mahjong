import { InvalidMove, startGame, play, seatView, fallback } from './engine.js'
import type { Format, GameState } from './engine.js'

export type Member = { uid: string; name: string; ready: boolean }
export type Room = { format: Format; seats: (Member | null)[]; owner: string; game: GameState | null; deadline: number }
export type Command = { type: string; name?: string; format?: Format; action?: string; ready?: boolean; version?: number }
export function seatOf(room: Room, uid: string) { return room.seats.findIndex(p => p?.uid === uid) }
function member(uid: string, name: unknown) {
  if (typeof name !== 'string' || !name.trim() || [...name.trim()].length > 16 || /[\p{Cc}\p{Cf}]/u.test(name))
    throw new InvalidMove('表示名は1〜16文字で入力してください。')
  return { uid, name: name.trim(), ready: false }
}
export function createRoom(uid: string, cmd: Command): Room {
  if (cmd.format !== 'east' && cmd.format !== 'hanchan') throw new InvalidMove('対局形式を選んでください。')
  return { owner: uid, format: cmd.format, seats: [member(uid, cmd.name),null,null,null], game: null, deadline: 0 }
}
function renew(room: Room, now: number) {
  const phase = seatView(room.game!, 0).phase
  room.deadline = phase === 'jieju' ? 0 : now + (['gang','dapai'].includes(phase) ? 10000 : 30000)
}
export function changeRoom(previous: Room, uid: string, cmd: Command, now: number) {
  const room = structuredClone(previous)
  const seat = seatOf(room, uid)
  if (cmd.type === 'join') {
    if (seat >= 0) return room
    const free = room.seats.indexOf(null)
    if (room.game || free < 0 || !room.owner) throw new InvalidMove('この卓には参加できません。')
    room.seats[free] = member(uid, cmd.name)
    return room
  }
  if (seat < 0) throw new InvalidMove('この卓には参加していません。')
  if (cmd.type === 'leave' && (!room.game || seatView(room.game,seat).phase === 'jieju')) {
    room.seats[seat] = null
    if (uid === room.owner) room.owner = room.seats.find(Boolean)?.uid ?? ''
  } else if (cmd.type === 'ready' && !room.game && typeof cmd.ready === 'boolean') room.seats[seat]!.ready = cmd.ready
  else if (cmd.type === 'start' && !room.game && uid === room.owner && room.seats.every(p => p?.ready)) {
    room.game = startGame(room.format)
    renew(room, now)
  } else if (room.game && (cmd.type === 'play' || cmd.type === 'tick')) {
    if (!room.deadline) throw new InvalidMove('対局は終了しました。')
    if (now >= room.deadline) {
      // Resolve only the seats pending at the expired decision, never the next turn.
      const timed = room.seats.map((_,i) => fallback(seatView(room.game!,i).actions))
      timed.forEach((action,i) => { if (action) room.game = play(room.game!, i, action) })
    } else if (cmd.type === 'play' && typeof cmd.action === 'string') {
      room.game = play(room.game,seat,cmd.action)
    } else throw new InvalidMove('まだ応答時間内です。')
    renew(room, now)
  } else throw new InvalidMove('現在この操作はできません。')
  return room
}
export function project(room: Room, uid: string, id: string, version: number) {
  const seat = seatOf(room, uid)
  if (seat < 0) throw new InvalidMove('この卓には参加していません。')
  return { id, version, seat, host: room.owner === uid, format: room.format, deadline: room.deadline,
    seats: room.seats.map(p => p && ({name:p.name, ready:p.ready})),
    game: room.game && seatView(room.game,seat) }
}
export type RoomView = ReturnType<typeof project>
