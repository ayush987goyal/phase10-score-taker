"use client"

import { useState, useEffect, useCallback } from "react"
import SetupScreen from "@/components/setup-screen"
import GameBoard from "@/components/game-board"
import RoundScorer from "@/components/round-scorer"
import FinalRecap from "@/components/final-recap"
import PhaseReferenceModal from "@/components/phase-reference-modal"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Trophy, Pencil } from "lucide-react"
import { getPhaseDefinition, VARIANT_CONFIGS } from "@/lib/rules"
import {
  calculateDraftPoints,
  computePlayerProgress,
  createEmptyPlayerDraft,
  getDealerIndexForRound,
  resolveGame,
} from "@/lib/scoring"
import {
  clearActiveSession,
  getActiveSession,
  getPreferredInputMode,
  getRecentRosters,
  removeRecentRoster,
  saveActiveSession,
  saveRecentRoster,
} from "@/lib/storage"
import type {
  ActivePhase10Session,
  ActiveView,
  FlipSide,
  GameState,
  GameVariant,
  Player,
  PlayerRoundDraft,
  RoundDraft,
  RoundPlayerEntry,
  RoundRecord,
} from "@/types/game"

function createInitialGameState(variant: GameVariant, players: Player[]): GameState {
  return {
    variant,
    players: players.map((p, i) => ({ id: i, name: p.name })),
    rounds: [],
    tiebreakerWinnerId: null,
    dealerOffset: 0,
    flipSide: "color",
  }
}

function buildFreshRoundDraft(players: Player[], editingRoundIndex: number | null): RoundDraft {
  const defaultMode = getPreferredInputMode()
  const entries: Record<number, PlayerRoundDraft> = {}
  for (const p of players) {
    entries[p.id] = createEmptyPlayerDraft(defaultMode)
  }
  return {
    editingRoundIndex,
    wentOutPlayerId: null,
    activePlayerId: null,
    entries,
  }
}

function buildEditRoundDraft(round: RoundRecord, roundIndex: number, players: Player[]): RoundDraft {
  const defaultMode = getPreferredInputMode()
  const entries: Record<number, PlayerRoundDraft> = {}
  for (const p of players) {
    const saved = round.entries[p.id]
    if (!saved) {
      entries[p.id] = createEmptyPlayerDraft(defaultMode)
      continue
    }
    const mode = saved.inputMode ?? (saved.buckets ? "buckets" : saved.cards ? "cards" : "manual")
    entries[p.id] = {
      completedPhase: saved.completedPhase,
      inputMode: mode,
      buckets: saved.buckets ? { ...saved.buckets } : {},
      cards: saved.cards ? [...saved.cards] : [],
      manualScore: mode === "manual" ? String(saved.points) : "",
      touched: true,
    }
  }
  const firstOther = players.find((p) => p.id !== round.wentOutPlayerId)
  return {
    editingRoundIndex: roundIndex,
    wentOutPlayerId: round.wentOutPlayerId,
    activePlayerId: firstOther?.id ?? null,
    entries,
  }
}

export default function Home() {
  const [gameState, setGameState] = useState<GameState | null>(null)
  const [view, setView] = useState<ActiveView>("board")
  const [draftRound, setDraftRound] = useState<RoundDraft | null>(null)
  const [savedSession, setSavedSession] = useState<ActivePhase10Session | null>(null)
  const [recentRosters, setRecentRosters] = useState<string[][]>([])
  const [referenceOpen, setReferenceOpen] = useState(false)
  const [referenceVariant, setReferenceVariant] = useState<GameVariant>("classic")
  const [referenceFocusPhase, setReferenceFocusPhase] = useState<number | null>(null)

  useEffect(() => {
    setSavedSession(getActiveSession())
    setRecentRosters(getRecentRosters())
  }, [])

  const syncSession = useCallback(
    (nextGameState: GameState, nextView: ActiveView, nextDraft: RoundDraft | null) => {
      setGameState(nextGameState)
      setView(nextView)
      setDraftRound(nextDraft)
      saveActiveSession({
        gameState: nextGameState,
        view: nextView,
        draftRound: nextDraft,
      })
    },
    [],
  )

  const handleSetupComplete = (variant: GameVariant, players: Player[]) => {
    const initial = createInitialGameState(variant, players)
    saveRecentRoster(players.map((p) => p.name))
    setRecentRosters(getRecentRosters())
    setSavedSession(null)
    syncSession(initial, "board", null)
  }

  const handleResumeSession = () => {
    if (!savedSession) return
    setGameState(savedSession.gameState)
    setView(savedSession.view)
    setDraftRound(savedSession.draftRound)
    setSavedSession(null)
  }

  const handleDiscardSession = () => {
    clearActiveSession()
    setSavedSession(null)
  }

  const handleRemoveRoster = (index: number) => {
    setRecentRosters(removeRecentRoster(index))
  }

  const handleStartScoreRound = () => {
    if (!gameState) return
    const fresh = buildFreshRoundDraft(gameState.players, null)
    syncSession(gameState, "scoring", fresh)
  }

  const handleEditRound = (roundIndex: number) => {
    if (!gameState) return
    const target = gameState.rounds[roundIndex]
    if (!target) return
    const draft = buildEditRoundDraft(target, roundIndex, gameState.players)
    syncSession(gameState, "scoring", draft)
  }

  const handleDraftChange = (nextDraft: RoundDraft) => {
    if (!gameState) return
    syncSession(gameState, "scoring", nextDraft)
  }

  const handleCancelScoring = () => {
    if (!gameState) return
    const resolution = resolveGame(gameState)
    const fallbackView: ActiveView = resolution.isComplete
      ? "final"
      : resolution.needsTiebreaker
        ? "tiebreaker"
        : "board"
    syncSession(gameState, fallbackView, null)
  }

  const handleToggleFlipSide = (side: FlipSide) => {
    if (!gameState) return
    syncSession({ ...gameState, flipSide: side }, view, draftRound)
  }

  const handleRotateDealer = () => {
    if (!gameState || gameState.players.length === 0) return
    const nextOffset = (gameState.dealerOffset + 1) % gameState.players.length
    syncSession({ ...gameState, dealerOffset: nextOffset }, view, draftRound)
  }

  const handleCommitRound = (draft: RoundDraft) => {
    if (!gameState || draft.wentOutPlayerId === null) return

    const isEditing = draft.editingRoundIndex !== null
    const targetIndex = isEditing ? draft.editingRoundIndex! : gameState.rounds.length
    const roundNumber = targetIndex + 1
    const dealerIndex = getDealerIndexForRound(
      gameState.players.length,
      targetIndex,
      gameState.dealerOffset,
    )

    const entries: Record<number, RoundPlayerEntry> = {}
    for (const p of gameState.players) {
      if (p.id === draft.wentOutPlayerId) {
        entries[p.id] = {
          points: 0,
          completedPhase: true,
          cardCount: 0,
        }
      } else {
        const pd = draft.entries[p.id] ?? createEmptyPlayerDraft()
        const { points, cardCount } = calculateDraftPoints(pd, gameState.variant)
        entries[p.id] = {
          points,
          completedPhase: pd.completedPhase,
          cardCount: cardCount ?? undefined,
          inputMode: pd.inputMode,
          buckets: pd.inputMode === "buckets" ? { ...pd.buckets } : undefined,
          cards: pd.inputMode === "cards" ? [...pd.cards] : undefined,
        }
      }
    }

    const record: RoundRecord = {
      roundNumber,
      dealerIndex,
      wentOutPlayerId: draft.wentOutPlayerId,
      entries,
    }

    const nextRounds = isEditing
      ? gameState.rounds.map((r, i) => (i === targetIndex ? record : r))
      : [...gameState.rounds, record]

    const nextGameState: GameState = {
      ...gameState,
      rounds: nextRounds,
      tiebreakerWinnerId: null,
      // New Flip! rounds always start back on the Color Side per official rules
      flipSide: isEditing ? gameState.flipSide : "color",
    }

    const resolution = resolveGame(nextGameState)
    const nextView: ActiveView = resolution.isComplete
      ? "final"
      : resolution.needsTiebreaker
        ? "tiebreaker"
        : "board"

    syncSession(nextGameState, nextView, null)
  }

  const handleUndoLastRound = () => {
    if (!gameState || gameState.rounds.length === 0) return
    const nextGameState: GameState = {
      ...gameState,
      rounds: gameState.rounds.slice(0, -1),
      tiebreakerWinnerId: null,
    }
    syncSession(nextGameState, "board", null)
  }

  const handleResolveTiebreaker = (winnerId: number) => {
    if (!gameState) return
    const nextGameState: GameState = {
      ...gameState,
      tiebreakerWinnerId: winnerId,
    }
    syncSession(nextGameState, "final", null)
  }

  const handleReset = () => {
    clearActiveSession()
    setSavedSession(null)
    setGameState(null)
    setView("board")
    setDraftRound(null)
  }

  const handlePlayAgainSamePlayers = (variantOverride?: GameVariant) => {
    if (!gameState) return
    const nextVariant = variantOverride ?? gameState.variant
    const next = createInitialGameState(nextVariant, gameState.players)
    syncSession(next, "board", null)
  }

  if (!gameState) {
    return (
      <>
        <SetupScreen
          onSetupComplete={handleSetupComplete}
          onOpenReference={(v) => {
            setReferenceVariant(v)
            setReferenceFocusPhase(null)
            setReferenceOpen(true)
          }}
          savedSession={savedSession}
          onResumeSession={handleResumeSession}
          onDiscardSession={handleDiscardSession}
          recentRosters={recentRosters}
          onRemoveRoster={handleRemoveRoster}
        />
        <PhaseReferenceModal
          open={referenceOpen}
          variant={referenceVariant}
          focusPhaseNumber={referenceFocusPhase}
          onClose={() => setReferenceOpen(false)}
          onSwitchPreviewVariant={(v) => setReferenceVariant(v)}
        />
      </>
    )
  }

  const { progressById } = computePlayerProgress(gameState.players, gameState.rounds)
  const resolution = resolveGame(gameState)

  const roundsBeforeScoring =
    draftRound && draftRound.editingRoundIndex !== null
      ? gameState.rounds.slice(0, draftRound.editingRoundIndex)
      : gameState.rounds
  const { progressById: progressBeforeRound } = computePlayerProgress(
    gameState.players,
    roundsBeforeScoring,
  )

  return (
    <main className="min-h-screen bg-background px-3.5 sm:px-4 py-4 sm:py-8">
      <div className="max-w-lg mx-auto">
        {view === "board" && (
          <GameBoard
            gameState={gameState}
            onStartScoreRound={handleStartScoreRound}
            onEditRound={handleEditRound}
            onUndoLastRound={handleUndoLastRound}
            onOpenReference={(focusPhase) => {
              setReferenceVariant(gameState.variant)
              setReferenceFocusPhase(focusPhase ?? null)
              setReferenceOpen(true)
            }}
            onToggleFlipSide={handleToggleFlipSide}
            onRotateDealer={handleRotateDealer}
            onReset={handleReset}
          />
        )}

        {view === "scoring" && draftRound && (
          <RoundScorer
            variant={gameState.variant}
            flipSide={gameState.flipSide}
            roundNumber={
              draftRound.editingRoundIndex !== null
                ? draftRound.editingRoundIndex + 1
                : gameState.rounds.length + 1
            }
            isEditing={draftRound.editingRoundIndex !== null}
            players={gameState.players}
            progressBeforeRound={progressBeforeRound}
            draft={draftRound}
            onDraftChange={handleDraftChange}
            onCancel={handleCancelScoring}
            onCommit={handleCommitRound}
          />
        )}

        {view === "tiebreaker" && (
          <div className="space-y-5 py-6">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                <Trophy className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-extrabold text-foreground">Official Phase 10 Tiebreaker!</h2>
              <p className="text-sm text-muted-foreground">
                Multiple players completed Phase 10 in the same round with the exact same lowest score. Per official{" "}
                {VARIANT_CONFIGS[gameState.variant].name} rules, the tied players replay{" "}
                <span className="font-semibold text-foreground">
                  Phase 10 ({getPhaseDefinition(gameState.variant, 10).title})
                </span>
                — the first one to go out wins!
              </p>
            </div>

            <Card className="p-5 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Tap who won the tiebreaker hand
              </p>
              <div className="space-y-2.5">
                {resolution.tiedFinisherIds.map((id) => {
                  const prog = progressById[id]
                  if (!prog) return null
                  return (
                    <Button
                      key={id}
                      onClick={() => handleResolveTiebreaker(id)}
                      size="lg"
                      className="w-full justify-between"
                    >
                      <span>{prog.player.name} went out first</span>
                      <span className="text-xs opacity-80 tabular-nums">{prog.totalScore} pts</span>
                    </Button>
                  )
                })}
              </div>
            </Card>

            <div className="text-center">
              <button
                type="button"
                onClick={() => handleEditRound(gameState.rounds.length - 1)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer py-1.5"
              >
                <Pencil className="w-3.5 h-3.5" />
                Made a typo? Edit Round {gameState.rounds.length}
              </button>
            </div>
          </div>
        )}

        {view === "final" && (
          <FinalRecap
            gameState={gameState}
            onPlayAgainSamePlayers={() => handlePlayAgainSamePlayers()}
            onSwitchVariantSamePlayers={() =>
              handlePlayAgainSamePlayers(gameState.variant === "classic" ? "flip" : "classic")
            }
            onNewPlayers={handleReset}
            onEditRound={handleEditRound}
          />
        )}
      </div>

      <PhaseReferenceModal
        open={referenceOpen}
        variant={gameState.variant}
        focusPhaseNumber={referenceFocusPhase}
        onClose={() => setReferenceOpen(false)}
        playerProgress={progressById}
      />
    </main>
  )
}
