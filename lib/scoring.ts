import { getBucketPoints, getCardTokenPoints, VARIANT_CONFIGS } from "@/lib/rules"
import {
  TOTAL_PHASES,
  type CardBucketKey,
  type CardToken,
  type GameState,
  type GameVariant,
  type Player,
  type PlayerRoundDraft,
  type RoundRecord,
  type ScoringInputMode,
} from "@/types/game"

export interface ComputedPlayerProgress {
  player: Player
  completedPhases: number
  /** Current phase being attempted (1..10), or null if all 10 phases are completed */
  currentPhase: number | null
  totalScore: number
  roundsWon: number
  phaseCompletionRate: number
  longestStuckStreak: number
  longestStuckPhase: number | null
}

export interface RankedPlayerEntry extends ComputedPlayerProgress {
  rank: number
  isTied: boolean
}

export interface GameResolution {
  isComplete: boolean
  needsTiebreaker: boolean
  winnerId: number | null
  wonByScoreTiebreaker: boolean
  wonByReplayTiebreaker: boolean
  tiedFinisherIds: number[]
}

export interface PlayerScoreSeries {
  player: Player
  points: number[]
}

export interface RoundComputedMeta {
  roundNumber: number
  dealerIndex: number
  wentOutPlayerId: number
  phaseAttemptedByPlayer: Record<number, number>
}

export function createEmptyPlayerDraft(defaultMode: ScoringInputMode = "buckets"): PlayerRoundDraft {
  return {
    completedPhase: false,
    inputMode: defaultMode,
    buckets: {},
    cards: [],
    manualScore: "",
    touched: false,
  }
}

function tokenToBucketKey(token: CardToken, variant: GameVariant): CardBucketKey {
  if (token === "skip") return variant === "classic" ? "skip" : "star"
  if (token === "wild") return variant === "classic" ? "wild" : "star"
  if (token === "star") return variant === "flip" ? "star" : "wild"
  return Number.parseInt(token, 10) >= 10 ? "high" : "low"
}

/**
 * Carry over entered points when switching scoring input modes so users never lose work:
 * - cards -> buckets: losslessly buckets every tapped card
 * - buckets/cards -> manual: prefills manualScore with current calculated total
 * - manual -> buckets/cards: switches cleanly (keeps existing card taps if any)
 */
export function convertDraftInputMode(
  prev: PlayerRoundDraft,
  nextMode: ScoringInputMode,
  variant: GameVariant,
): PlayerRoundDraft {
  if (prev.inputMode === nextMode) return prev

  const { points } = calculateDraftPoints(prev, variant)

  if (nextMode === "manual") {
    return {
      ...prev,
      inputMode: "manual",
      manualScore: points > 0 ? String(points) : prev.manualScore,
    }
  }

  if (prev.inputMode === "cards" && nextMode === "buckets") {
    const nextBuckets: Partial<Record<CardBucketKey, number>> = {}
    for (const tok of prev.cards) {
      const k = tokenToBucketKey(tok, variant)
      nextBuckets[k] = (nextBuckets[k] || 0) + 1
    }
    return {
      ...prev,
      inputMode: "buckets",
      buckets: nextBuckets,
    }
  }

  return {
    ...prev,
    inputMode: nextMode,
  }
}

export function calculateDraftPoints(
  draft: PlayerRoundDraft,
  variant: GameVariant,
): { points: number; cardCount: number | null } {
  if (draft.inputMode === "buckets") {
    const validKeys = new Set(VARIANT_CONFIGS[variant].buckets.map((b) => b.key))
    let points = 0
    let count = 0
    for (const [k, rawCount] of Object.entries(draft.buckets)) {
      const key = k as CardBucketKey
      if (!validKeys.has(key)) continue
      const c = Math.max(0, Math.floor(rawCount || 0))
      points += c * getBucketPoints(key)
      count += c
    }
    return { points, cardCount: count }
  }

  if (draft.inputMode === "cards") {
    let points = 0
    for (const token of draft.cards) {
      points += getCardTokenPoints(token)
    }
    return { points, cardCount: draft.cards.length }
  }

  const parsed = Number.parseInt(draft.manualScore.trim(), 10)
  return {
    points: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
    cardCount: null,
  }
}

export function formatBucketFormula(draft: PlayerRoundDraft, variant: GameVariant): string {
  const parts: string[] = []
  for (const bucket of VARIANT_CONFIGS[variant].buckets) {
    const count = draft.buckets[bucket.key] || 0
    if (count > 0) {
      parts.push(`${count}×${bucket.points}`)
    }
  }
  return parts.join(" + ")
}

export function computePlayerProgress(
  players: Player[],
  rounds: RoundRecord[],
): {
  progressById: Record<number, ComputedPlayerProgress>
  roundMeta: RoundComputedMeta[]
} {
  const completed: Record<number, number> = {}
  const score: Record<number, number> = {}
  const roundsWon: Record<number, number> = {}
  const currentStuck: Record<number, number> = {}
  const longestStuck: Record<number, number> = {}
  const longestStuckPhase: Record<number, number | null> = {}

  for (const p of players) {
    completed[p.id] = 0
    score[p.id] = 0
    roundsWon[p.id] = 0
    currentStuck[p.id] = 0
    longestStuck[p.id] = 0
    longestStuckPhase[p.id] = null
  }

  const roundMeta: RoundComputedMeta[] = []

  for (const round of rounds) {
    const phaseAttemptedByPlayer: Record<number, number> = {}

    for (const p of players) {
      const attempting = Math.min(TOTAL_PHASES, completed[p.id] + 1)
      phaseAttemptedByPlayer[p.id] = attempting
      const entry = round.entries[p.id]
      if (!entry) continue

      score[p.id] += entry.points
      if (round.wentOutPlayerId === p.id) {
        roundsWon[p.id] += 1
      }

      if (completed[p.id] < TOTAL_PHASES) {
        if (entry.completedPhase) {
          completed[p.id] += 1
          currentStuck[p.id] = 0
        } else {
          currentStuck[p.id] += 1
          if (currentStuck[p.id] > longestStuck[p.id]) {
            longestStuck[p.id] = currentStuck[p.id]
            longestStuckPhase[p.id] = attempting
          }
        }
      }
    }

    roundMeta.push({
      roundNumber: round.roundNumber,
      dealerIndex: round.dealerIndex,
      wentOutPlayerId: round.wentOutPlayerId,
      phaseAttemptedByPlayer,
    })
  }

  const totalRounds = rounds.length
  const progressById: Record<number, ComputedPlayerProgress> = {}
  for (const p of players) {
    const c = completed[p.id]
    progressById[p.id] = {
      player: p,
      completedPhases: c,
      currentPhase: c >= TOTAL_PHASES ? null : c + 1,
      totalScore: score[p.id],
      roundsWon: roundsWon[p.id],
      phaseCompletionRate: totalRounds > 0 ? Math.round((c / totalRounds) * 100) : 0,
      longestStuckStreak: longestStuck[p.id],
      longestStuckPhase: longestStuckPhase[p.id],
    }
  }

  return { progressById, roundMeta }
}

export function resolveGame(gameState: GameState): GameResolution {
  const { progressById } = computePlayerProgress(gameState.players, gameState.rounds)
  const finishers = Object.values(progressById).filter((p) => p.completedPhases >= TOTAL_PHASES)

  if (finishers.length === 0) {
    return {
      isComplete: false,
      needsTiebreaker: false,
      winnerId: null,
      wonByScoreTiebreaker: false,
      wonByReplayTiebreaker: false,
      tiedFinisherIds: [],
    }
  }

  if (finishers.length === 1) {
    return {
      isComplete: true,
      needsTiebreaker: false,
      winnerId: finishers[0].player.id,
      wonByScoreTiebreaker: false,
      wonByReplayTiebreaker: false,
      tiedFinisherIds: [],
    }
  }

  const minScore = Math.min(...finishers.map((f) => f.totalScore))
  const topFinishers = finishers.filter((f) => f.totalScore === minScore)

  if (topFinishers.length === 1) {
    return {
      isComplete: true,
      needsTiebreaker: false,
      winnerId: topFinishers[0].player.id,
      wonByScoreTiebreaker: true,
      wonByReplayTiebreaker: false,
      tiedFinisherIds: [],
    }
  }

  const tiedIds = topFinishers.map((f) => f.player.id)
  if (gameState.tiebreakerWinnerId !== null && tiedIds.includes(gameState.tiebreakerWinnerId)) {
    return {
      isComplete: true,
      needsTiebreaker: false,
      winnerId: gameState.tiebreakerWinnerId,
      wonByScoreTiebreaker: false,
      wonByReplayTiebreaker: true,
      tiedFinisherIds: tiedIds,
    }
  }

  return {
    isComplete: false,
    needsTiebreaker: true,
    winnerId: null,
    wonByScoreTiebreaker: false,
    wonByReplayTiebreaker: false,
    tiedFinisherIds: tiedIds,
  }
}

export function getRankedPlayers(gameState: GameState): RankedPlayerEntry[] {
  const { progressById } = computePlayerProgress(gameState.players, gameState.rounds)
  const resolution = resolveGame(gameState)

  const sorted = Object.values(progressById).sort((a, b) => {
    if (resolution.wonByReplayTiebreaker) {
      if (a.player.id === resolution.winnerId) return -1
      if (b.player.id === resolution.winnerId) return 1
    }
    if (b.completedPhases !== a.completedPhases) {
      return b.completedPhases - a.completedPhases
    }
    if (a.totalScore !== b.totalScore) {
      return a.totalScore - b.totalScore
    }
    return a.player.id - b.player.id
  })

  const keyFor = (p: ComputedPlayerProgress) => {
    const tb = resolution.wonByReplayTiebreaker && p.player.id === resolution.winnerId ? "W" : "N"
    return `${tb}:${p.completedPhases}:${p.totalScore}`
  }

  const counts = new Map<string, number>()
  for (const p of sorted) {
    const k = keyFor(p)
    counts.set(k, (counts.get(k) || 0) + 1)
  }

  let prevKey: string | null = null
  let prevRank = 1

  return sorted.map((entry, idx) => {
    const k = keyFor(entry)
    const rank = k === prevKey ? prevRank : idx + 1
    prevKey = k
    prevRank = rank
    return {
      ...entry,
      rank,
      isTied: (counts.get(k) || 0) > 1,
    }
  })
}

export function getCumulativeScoreSeries(gameState: GameState): PlayerScoreSeries[] {
  return gameState.players.map((player) => {
    let running = 0
    const points = gameState.rounds.map((round) => {
      running += round.entries[player.id]?.points ?? 0
      return running
    })
    return { player, points }
  })
}

export function getDealerIndexForRound(
  playerCount: number,
  roundIndexZeroBased: number,
  dealerOffset = 0,
): number {
  if (playerCount <= 0) return 0
  return (((roundIndexZeroBased + dealerOffset) % playerCount) + playerCount) % playerCount
}

export function formatShareSummary(gameState: GameState): string {
  const variantConfig = VARIANT_CONFIGS[gameState.variant]
  const ranked = getRankedPlayers(gameState)
  const resolution = resolveGame(gameState)

  const lines: string[] = [
    `🃏 ${variantConfig.name} — Final Results (${gameState.rounds.length} rounds)`,
    "",
  ]

  for (const entry of ranked) {
    const rankLabel = entry.isTied ? `T#${entry.rank}` : `#${entry.rank}`
    const crown = entry.rank === 1 && resolution.isComplete ? " 🏆" : ""
    const phaseLabel =
      entry.completedPhases >= TOTAL_PHASES
        ? "All 10 Phases ✓"
        : `Phase ${entry.completedPhases}/10`
    lines.push(`${rankLabel} ${entry.player.name}${crown} — ${phaseLabel} · ${entry.totalScore} pts`)
  }

  if (resolution.wonByScoreTiebreaker) {
    lines.push("")
    lines.push("Won Phase 10 tiebreaker on lowest total score.")
  } else if (resolution.wonByReplayTiebreaker) {
    lines.push("")
    lines.push("Won official Phase 10 replay tiebreaker.")
  }

  return lines.join("\n")
}
