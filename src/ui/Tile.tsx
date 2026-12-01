import { tileName,honors,numbers } from '../domain/tileName'
export function Tile({tile}:{tile:string}) {
  const [s,n]=tile, rank=Number(n)||5
  const color=n==='0' || tile==='z7'?'#ab352a':tile==='z6'||s==='s'?'#21644d':'#202c32'
  return <svg className="mahjong-tile" viewBox="0 0 36 50" role="img" aria-label={tileName(tile)}>
    <rect x="1" y="1" width="34" height="48" rx="3" fill="#bea273"/>
    <rect x="1" y="1" width="34" height="44" rx="3" fill="#fff9e9" stroke="#d8c9b0"/>
    {s==='z' ? tile==='z5'?<rect x="8" y="8" width="20" height="30" rx="2" fill="none" stroke="#687e9e" strokeWidth="2"/>:
      <text x="18" y="32" textAnchor="middle" fill={color} fontFamily="serif" fontSize="26">{honors[rank]}</text> :
      s==='m'?<g textAnchor="middle" fontFamily="serif" fontWeight="bold"><text x="18" y="21" fontSize="20" fill={color}>{numbers[rank]}</text><text x="18" y="39" fontSize="18" fill="#ac392d">萬</text></g> :
      Array.from({length:rank},(_,i)=>{
        const cols=rank<=3?1:rank<=6?2:3, rows=Math.ceil(rank/cols)
        const x=18+(i%cols-(Math.min(cols,rank-Math.floor(i/cols)*cols)-1)/2)*9
        const y=23+(Math.floor(i/cols)-(rows-1)/2)*11
        const ink=n==='0'?'#ac392d':s==='p'&&i%3===1?'#a34235':s==='p'?'#2e5365':color
        return s==='p'?<g key={i}><circle cx={x} cy={y} r={rank===1?9:4} fill="none" stroke={ink} strokeWidth="2"/><circle cx={x} cy={y} r="1.6" fill={ink}/></g>:
          <g key={i} stroke={ink} strokeWidth="2"><path d={`M${x-1} ${y-5}v10m3-10v10M${x-4} ${y}h8`}/></g>
      })}
  </svg>
}
