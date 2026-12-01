import { useState, useSyncExternalStore } from 'react'
import { matchFormats, type MatchFormat } from '../domain/match'
import { Play } from './Play'
import { readInvitation } from '../communication/invite'

function subscribeToHash(change: () => void) {
  window.addEventListener('hashchange', change)
  return () => window.removeEventListener('hashchange', change)
}

function Tiles() {
  return <div className="tiles" aria-hidden="true">
    <span className="tile back">發</span>
    <span className="tile middle">中</span>
    <span className="tile circles">{Array.from({ length: 5 }, (_, i) => <i key={i} />)}</span>
  </div>
}

export function App() {
  const [format, setFormat] = useState<MatchFormat>('east')
  const hash = useSyncExternalStore(subscribeToHash, () => location.hash)
  const room = readInvitation(hash)
  const selected = matchFormats[format]
  return <>
    <header><div className="bar"><span className="brand"><span className="seal" aria-hidden="true">四</span>四風荘</span><span className="header-note">四人打ちリーチ麻雀</span></div></header>
    <main>
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy"><p className="eyebrow">SHIFŪSŌ <span>／</span> ONLINE MAHJONG</p>
          <h1 id="hero-title">四風荘<span>。</span></h1><p className="lead">友人と囲む、四人の麻雀卓。</p>
        </div><Tiles />
      </section>
      {room && <aside className="invitation">招待されたルーム <strong>{room}</strong></aside>}
      <div className="panels">
        <section className="panel"><h2>対局形式</h2>
          <div role="group" aria-label="対局形式の説明を切り替える" className="switch">
            {(Object.keys(matchFormats) as MatchFormat[]).map(key => <button key={key} type="button" aria-pressed={format === key} onClick={() => setFormat(key)}>{matchFormats[key].label}</button>)}
          </div>
          <div aria-live="polite"><p className="rounds">{selected.rounds}</p><p className="detail">{selected.description}</p></div>
        </section>
        <section className="panel"><h2>遊び方</h2>
          <ol><li>ルームを作り、対局形式を選ぶ</li><li>ルームIDか招待URLを友人に共有する</li><li>4人がそろったら対局を始める</li></ol>

        </section>
      </div>
      <Play key={room ?? "home"} format={format} invite={room}/>
    </main>
  </>
}
