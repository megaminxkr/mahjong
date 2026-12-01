export const honors = ['','東','南','西','北','白','發','中']
export const numbers = '〇一二三四五六七八九'
export function tileName(tile: string) {
  const [s,n]=tile
  return s==='z' ? honors[+n] : (n==='0'?'赤五':numbers[+n]) + ({m:'萬',p:'筒',s:'索'}[s] ?? '')
}
