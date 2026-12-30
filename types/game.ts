export const MIN_PLAYERS = 2
export const MAX_PLAYERS = 8
export const TOTAL_PHASES = 10

export type GameVariant = "classic" | "flip"

export type FlipSide = "color" | "wild"

export type ThemeMode = "light" | "dark"

export type ScoringInputMode = "buckets" | "cards" | "manual"

export type CardBucketKey = "low" | "high" | "skip" | "wild" | "star"

export type CardToken =
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "10"
  | "11"
  | "12"
  | "skip"
  | "wild"
  | "star"

export interface Player {
  id: number
  name: string
}

export interface PlayerRoundDraft {
  completedPhase: boolean
  inputMode: ScoringInputMode
  buckets: Partial<Record<CardBucketKey, number>>
  cards: CardToken[]
  manualScore: string
  touched: boolean
}

export interface RoundDraft {
  editingRoundIndex: number | null
  wentOutPlayerId: number | null
  activePlayerId: number | null
  entries: Record<number, PlayerRoundDraft>
}

export interface RoundPlayerEntry {
  points: number
  completedPhase: boolean
  cardCount?: number
  inputMode?: ScoringInputMode
  buckets?: Partial<Record<CardBucketKey, number>>
  cards?: CardToken[]
}

export interface RoundRecord {
  roundNumber: number
  dealerIndex: number
  wentOutPlayerId: number
  entries: Record<number, RoundPlayerEntry>
}

export interface GameState {
  variant: GameVariant
  players: Player[]
  rounds: RoundRecord[]
  tiebreakerWinnerId: number | null
  dealerOffset: number
  flipSide: FlipSide
}

export type ActiveView = "board" | "scoring" | "tiebreaker" | "final"

export interface ActivePhase10Session {
  version: 1
  savedAt: number
  gameState: GameState
  view: ActiveView
  draftRound: RoundDraft | null
}
