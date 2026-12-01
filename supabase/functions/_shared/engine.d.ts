export class InvalidMove extends Error {}
export type GameState = object
export type Format = 'east' | 'hanchan'
export interface GameView {
  round: string; repeats: number; pot: number; remaining: number; dora: string[];
  turn: number; phase: string; ranks: number[]; hand: string[]; drawn: boolean;
  players: { wind: string; points: number; river: string[]; melds: string[]; count: number; riichi: boolean }[];
  actions: string[];
  result: null | {title: string; winner?: number; yaku?: string[]; han?: number; fu?: number; score?: number; delta: number[]}
}
export function shuffledWall(): number[]
export function tileOf(id: number): string
export function startGame(format: Format): GameState
export function play(state: GameState, seat: number, action: string): GameState
export function seatView(state: GameState, seat: number): GameView
export function fallback(actions: string[]): string | undefined
