// @ts-self-types="./engine.d.ts"
// The adapter isolates the serialization contract of majiang-core 1.4.1.
// Only state produced by the server may be passed to restore().
import Core from '@kobalab/majiang-core'

export class InvalidMove extends Error {}

function randomBelow(limit) {
  const cutoff = 2 ** 32 - (2 ** 32 % limit)
  const word = new Uint32Array(1)
  do { crypto.getRandomValues(word) } while (word[0] >= cutoff)
  return word[0] % limit
}

export function shuffledWall() {
  const ids = Array.from({ length: 136 }, (_, i) => i)
  for (let i = ids.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1)
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
  }
  return ids
}

export function tileOf(id) {
  const kind = Math.floor(id / 4)
  const suit = 'mpsz'[Math.floor(kind / 9)]
  const rank = kind % 9 + 1
  return suit + (rank === 5 && suit !== 'z' && id % 4 === 0 ? 0 : rank)
}

class Table extends Core.Game {
  constructor(format) {
    super([], null, Core.rule({ '場数': format === 'east' ? 1 : 2, '延長戦方式': 0 }), '四風荘')
    this._sync = true
  }
  qipai() {
    const tiles = shuffledWall().map(tileOf)
    const wall = Object.assign(Object.create(Core.Shan.prototype), {
      _rule: this._rule, _pai: tiles, _baopai: [tiles[4]], _fubaopai: [tiles[9]],
      _weikaigang: false, _closed: false,
    })
    super.qipai(wall)
  }
  // Do not keep full match logs or send library messages to clients.
  add_paipu(event) { this.event = event }
  notify_players() {}
  call_players(type) {
    this._status = type
    this._reply = [null, null, null, null]
  }
}

function options(g, seat) {
  if (g._reply[seat] || g._status === 'jieju') return []
  const m = g.model, l = m.player_id.indexOf(seat), turn = m.lunban
  const status = g._status, actions = []
  if (['hule', 'pingju'].includes(status)) return ['next']
  if (['zimo','gangzimo','fulou'].includes(status) && l === turn) {
    if (status === 'fulou' && g._gang) return []
    if (status !== 'fulou') {
      if (g.allow_hule()) actions.push('tsumo')
      if (g.allow_pingju()) actions.push('abort')
      for (const meld of g.get_gang_mianzi() || []) actions.push('kan:' + meld)
      for (const p of g.allow_lizhi() || []) actions.push('riichi:' + p)
    }
    for (const p of g.get_dapai()) actions.push('discard:' + p)
  }
  if (l !== turn && (status === 'dapai' || (status === 'gang' && !/\d{4}$/.test(g._gang)))) {
    if (g.allow_hule(l)) actions.push('ron')
    if (status === 'dapai') {
      for (const meld of g.get_gang_mianzi(l) || []) actions.push('openkan:' + meld)
      for (const meld of g.get_peng_mianzi(l) || []) actions.push('pon:' + meld)
      if (l === (turn+1)%4)
        for (const meld of g.get_chi_mianzi(l) || []) actions.push('chi:' + meld)
    }
    if (actions.length) actions.push('pass')
  }
  return actions
}

function advance(g) {
  while (g._status !== 'jieju') {
    for (let seat = 0; seat < 4; seat++)
      if (!g._reply[seat] && !options(g, seat).length) g._reply[seat] = {}
    if (g._reply.some(reply => !reply)) return
    g.next()
  }
}
const snapshot = game => JSON.parse(JSON.stringify(game))
function restore(state) {
  const g = Object.assign(new Table('east'), structuredClone(state))
  const m = g.model
  if (m.shan) Object.setPrototypeOf(m.shan, Core.Shan.prototype)
  m.shoupai.forEach(hand => Object.setPrototypeOf(hand, Core.Shoupai.prototype))
  m.he.forEach(river => Object.setPrototypeOf(river, Core.He.prototype))
  return g
}
export function startGame(format) {
  const g = new Table(format)
  g.kaiju(randomBelow(4))
  advance(g)
  return snapshot(g)
}

function reply(action) {
  const [verb, value] = action.split(':')
  switch (verb) {
    case 'riichi': return { dapai: value + '*' }
    case 'discard': return { dapai: value }
    case 'kan': return { gang: value }
    case 'pon': case 'chi': case 'openkan': return { fulou: value }
    case 'ron': case 'tsumo': return { hule: true }
    case 'abort': return { daopai: true }
    default: return {}
  }
}

export function play(state, seat, action) {
  const g = restore(state)
  if (!Number.isInteger(seat) || seat < 0 || seat > 3 || !options(g, seat).includes(action))
    throw new InvalidMove('この操作は選べません。')
  g._reply[seat] = reply(action)
  advance(g)
  return snapshot(g)
}
export function fallback(actions) {
  return actions.find(a => ['pass','next'].includes(a)) ?? actions.filter(a => a.startsWith('discard:')).at(-1)
}

function handTiles(hand) {
  const groups = hand.toString().split(',')[0].match(/[mpsz]\d+/g) || []
  return groups.flatMap(group => [...group.slice(1)].map(n => group[0] + n))
}

export function seatView(state, seat) {
  if (!Number.isInteger(seat) || seat < 0 || seat > 3) throw new InvalidMove('席がありません。')
  const g = restore(state), m = g.model
  const win = g._status === 'hule' && g.event.hule
  const draw = g._status === 'pingju' && g.event.pingju
  return {
    round: '東南西北'[m.zhuangfeng] + (m.jushu+1) + '局', repeats: m.changbang,
    pot: g._status === 'jieju' ? 0 : m.lizhibang, remaining: m.shan.paishu, dora: m.shan.baopai,
    turn: m.player_id[m.lunban] ?? -1, phase: g._status, ranks: g._paipu.rank,
    hand: handTiles(m.shoupai[m.player_id.indexOf(seat)]),
    drawn: m.shoupai[m.player_id.indexOf(seat)]._zimo?.length === 2,
    players: [0,1,2,3].map(id => {
      const l = m.player_id.indexOf(id), hand = m.shoupai[l]
      return { wind: '東南西北'[l], points: m.defen[id], river: m.he[l]._pai,
        melds: hand._fulou, count: handTiles(hand).length, riichi: hand.lizhi }
    }),
    actions: options(g, seat),
    result: win ? { title: win.baojia == null ? 'ツモ和了' : 'ロン和了',
      winner: m.player_id[win.l], yaku: win.hupai.map(y => y.name), han: win.fanshu,
      fu: win.fu, score: win.defen, delta: [0,1,2,3].map(i => win.fenpei[m.player_id.indexOf(i)]) }
      : draw ? { title: draw.name === '荒牌平局' ? '流局' : draw.name,
        delta: [0,1,2,3].map(i => draw.fenpei[m.player_id.indexOf(i)]) } : null,
  }
}
