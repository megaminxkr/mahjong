export const matchFormats = {
  east: { label: '東風戦', rounds: '東一局 〜 東四局', description: '東場のみを遊ぶ、短めの対局です。' },
  hanchan: { label: '半荘戦', rounds: '東一局 〜 南四局', description: '東場と南場を通して、じっくり遊ぶ対局です。' },
} as const
export type MatchFormat = keyof typeof matchFormats
