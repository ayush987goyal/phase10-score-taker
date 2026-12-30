"use client"

import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { ThemeToggle } from "@/components/theme-toggle"
import {
  BookOpen,
  Layers,
  Repeat2,
  RotateCcw,
  PlusCircle,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronUp,
  Shuffle,
  Check,
  Trophy,
  Sparkles,
  SunMedium,
} from "lucide-react"
import { getPhaseDefinition, VARIANT_CONFIGS } from "@/lib/rules"
import {
  computePlayerProgress,
  getDealerIndexForRound,
  getRankedPlayers,
} from "@/lib/scoring"
import { TOTAL_PHASES, type FlipSide, type GameState } from "@/types/game"

interface GameBoardProps {
  gameState: GameState
  onStartScoreRound: () => void
  onEditRound: (roundIndex: number) => void
  onUndoLastRound: () => void
  onOpenReference: (focusPhase?: number) => void
  onToggleFlipSide: (side: FlipSide) => void
  onRotateDealer: () => void
  onReset: () => void
}

type WakeLockSentinelLike = {
  released: boolean
  release: () => Promise<void>
}

export default function GameBoard({
  gameState,
  onStartScoreRound,
  onEditRound,
  onUndoLastRound,
  onOpenReference,
  onToggleFlipSide,
  onRotateDealer,
  onReset,
}: GameBoardProps) {
  const [showHistory, setShowHistory] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmUndo, setConfirmUndo] = useState(false)
  const [sortMode, setSortMode] = useState<"standings" | "seating">("standings")
  const [wakeSupported, setWakeSupported] = useState(false)
  const [wakeActive, setWakeActive] = useState(false)
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null)

  useEffect(() => {
    setWakeSupported(typeof navigator !== "undefined" && "wakeLock" in navigator)
  }, [])

  useEffect(() => {
    const requestLock = async () => {
      try {
        const wl = (navigator as unknown as { wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> } }).wakeLock
        if (!wl) return
        wakeLockRef.current = await wl.request("screen")
      } catch {
        setWakeActive(false)
      }
    }

    if (wakeActive) {
      requestLock()
    } else if (wakeLockRef.current && !wakeLockRef.current.released) {
      wakeLockRef.current.release().catch(() => {})
      wakeLockRef.current = null
    }

    const handleVisibility = () => {
      if (wakeActive && document.visibilityState === "visible") {
        requestLock()
      }
    }
    document.addEventListener("visibilitychange", handleVisibility)
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility)
      if (wakeLockRef.current && !wakeLockRef.current.released) {
        wakeLockRef.current.release().catch(() => {})
        wakeLockRef.current = null
      }
    }
  }, [wakeActive])

  const variantConfig = VARIANT_CONFIGS[gameState.variant]
  const isFlip = gameState.variant === "flip"
  const isWildSide = isFlip && gameState.flipSide === "wild"
  const isCompactDensity = gameState.players.length >= 6

  const { roundMeta } = computePlayerProgress(gameState.players, gameState.rounds)
  const rankedPlayers = getRankedPlayers(gameState)
  const displayEntries =
    sortMode === "standings"
      ? rankedPlayers
      : [...rankedPlayers].sort((a, b) => a.player.id - b.player.id)

  const nextRoundNumber = gameState.rounds.length + 1
  const currentDealerIndex = getDealerIndexForRound(
    gameState.players.length,
    gameState.rounds.length,
    gameState.dealerOffset,
  )
  const currentDealer = gameState.players[currentDealerIndex]

  return (
    <div className="space-y-4 pb-28">
      {/* Row 1: Single-Line Title + R# Pill + Compact Utility Icons */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 shadow-xs transition-colors ${
              isWildSide
                ? "bg-flip-wild text-flip-wild-foreground"
                : isFlip
                  ? "bg-flip text-flip-foreground"
                  : "bg-primary text-primary-foreground"
            }`}
          >
            {isFlip ? <Repeat2 className="w-4 h-4" /> : <Layers className="w-4 h-4" />}
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <h1 className="text-base sm:text-lg font-bold text-foreground truncate">{variantConfig.name}</h1>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground tabular-nums whitespace-nowrap shrink-0">
              R{nextRoundNumber}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {wakeSupported && (
            <Button
              type="button"
              variant={wakeActive ? "secondary" : "ghost"}
              size="icon"
              onClick={() => setWakeActive((v) => !v)}
              aria-label={wakeActive ? "Allow screen to sleep" : "Keep screen awake"}
              title={wakeActive ? "Screen staying awake" : "Keep screen awake"}
              className={`size-8 sm:size-9 rounded-xl ${wakeActive ? "text-amber-500" : ""}`}
            >
              <SunMedium className="w-4 h-4" />
            </Button>
          )}
          <ThemeToggle />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setConfirmReset((v) => !v)}
            aria-label="New game"
            title="New game"
            className="size-8 sm:size-9 rounded-xl"
          >
            <RotateCcw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Row 2: Dealer Override Pill + Phases Reference Button */}
      <div className="flex items-center justify-between gap-2">
        {currentDealer && (
          <button
            type="button"
            id="dealer-rotate-btn"
            onClick={onRotateDealer}
            title="Tap to change dealer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-secondary/75 hover:bg-secondary text-xs text-muted-foreground hover:text-foreground transition cursor-pointer min-w-0"
          >
            <Shuffle className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              Dealer: <strong className="text-foreground">{currentDealer.name}</strong>
            </span>
          </button>
        )}

        <Button
          id="open-reference-btn"
          variant="outline"
          size="sm"
          onClick={() => onOpenReference()}
          className="h-8 px-2.5 gap-1.5 shrink-0"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Phases</span>
        </Button>
      </div>

      {/* Row 3: Standings/Table Order + (Flip! Color/Wild Side) */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex rounded-xl bg-secondary p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            id="sort-standings-btn"
            onClick={() => setSortMode("standings")}
            className={`px-2.5 py-1 rounded-lg transition cursor-pointer whitespace-nowrap ${
              sortMode === "standings" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
            }`}
          >
            Standings
          </button>
          <button
            type="button"
            id="sort-seating-btn"
            onClick={() => setSortMode("seating")}
            className={`px-2.5 py-1 rounded-lg transition cursor-pointer whitespace-nowrap ${
              sortMode === "seating" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
            }`}
          >
            Table Order
          </button>
        </div>

        {isFlip && (
          <div
            className={`inline-flex rounded-xl border p-0.5 gap-0.5 transition-colors ml-auto ${
              isWildSide
                ? "border-flip-wild/45 bg-flip-wild/10"
                : "border-flip/35 bg-flip/8"
            }`}
          >
            <button
              type="button"
              id="flip-side-color"
              onClick={() => onToggleFlipSide("color")}
              className={`py-1 px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition cursor-pointer whitespace-nowrap ${
                !isWildSide
                  ? "bg-flip text-flip-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Color
            </button>
            <button
              type="button"
              id="flip-side-wild"
              onClick={() => onToggleFlipSide("wild")}
              className={`py-1 px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition cursor-pointer whitespace-nowrap ${
                isWildSide
                  ? "bg-flip-wild text-flip-wild-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Sparkles className="w-3 h-3" />
              Wild Side
            </button>
          </div>
        )}
      </div>

      {/* Inline Reset Confirmation */}
      {confirmReset && (
        <Card className="p-3.5 border-destructive/30 bg-destructive/8 flex items-center justify-between gap-3">
          <p className="text-xs font-medium text-foreground">Start a brand new game? Current progress will be cleared.</p>
          <div className="flex gap-2 shrink-0">
            <Button size="sm" variant="outline" onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
            <Button size="sm" variant="destructive" onClick={onReset}>
              Reset
            </Button>
          </div>
        </Card>
      )}

      {/* Live Player Standings & Active Phase Cards */}
      <div className={isCompactDensity ? "space-y-2" : "space-y-2.5"}>
        {displayEntries.map((entry) => {
          const { player, rank, isTied, completedPhases, currentPhase, totalScore } = entry
          const isDealer = player.id === currentDealer?.id
          const activePhaseDef = currentPhase ? getPhaseDefinition(gameState.variant, currentPhase) : null

          return (
            <Card key={player.id} className={isCompactDensity ? "p-3 transition-all" : "p-4 transition-all"}>
              <div className="flex items-start justify-between gap-3">
                {/* Left: Rank + Name + Tappable Current Phase Requirement */}
                <div className="flex items-start gap-2.5 sm:gap-3 min-w-0 flex-1">
                  <div className="pt-0.5 shrink-0 min-w-[2rem]">
                    <span
                      className={`text-sm font-extrabold tabular-nums ${
                        rank === 1 && gameState.rounds.length > 0
                          ? isWildSide
                            ? "text-flip-wild"
                            : isFlip
                              ? "text-flip"
                              : "text-primary"
                          : "text-muted-foreground"
                      }`}
                    >
                      {isTied ? `T#${rank}` : `#${rank}`}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-base text-foreground truncate">{player.name}</span>
                      {isDealer && (
                        <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-secondary text-secondary-foreground whitespace-nowrap">
                          Dealer
                        </span>
                      )}
                    </div>

                    {activePhaseDef ? (
                      <button
                        type="button"
                        onClick={() => onOpenReference(activePhaseDef.number)}
                        className="mt-1.5 flex items-center gap-2 flex-wrap text-left group cursor-pointer"
                        title="Tap to see card examples for this phase"
                      >
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold tabular-nums whitespace-nowrap transition group-hover:opacity-80 ${
                            isWildSide
                              ? "bg-flip-wild/15 text-flip-wild"
                              : isFlip
                                ? "bg-flip/15 text-flip"
                                : "bg-primary/15 text-primary"
                          }`}
                        >
                          Phase {activePhaseDef.number}
                        </span>
                        <span className="text-xs sm:text-sm font-medium text-foreground group-hover:underline">
                          {activePhaseDef.title}
                        </span>
                      </button>
                    ) : (
                      <div className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        <Trophy className="w-3.5 h-3.5" />
                        All 10 Phases Complete!
                      </div>
                    )}
                  </div>
                </div>

                {/* Right: Penalty Points */}
                <div className="text-right shrink-0">
                  <p className="text-xl font-extrabold tabular-nums text-foreground leading-none">{totalScore}</p>
                  <p className="text-[11px] text-muted-foreground mt-1">pts</p>
                </div>
              </div>

              {/* 10-Phase Progress Strip */}
              <div
                className="mt-2.5 pl-10 sm:pl-11 flex items-center gap-1"
                aria-label={`${completedPhases} of 10 phases completed`}
              >
                {Array.from({ length: TOTAL_PHASES }, (_, idx) => {
                  const pNum = idx + 1
                  const done = pNum <= completedPhases
                  const current = pNum === currentPhase
                  return (
                    <div
                      key={pNum}
                      className={`h-1.5 flex-1 rounded-full transition-colors ${
                        done
                          ? isWildSide
                            ? "bg-flip-wild"
                            : isFlip
                              ? "bg-flip"
                              : "bg-primary"
                          : current
                            ? isWildSide
                              ? "bg-flip-wild/35"
                              : isFlip
                                ? "bg-flip/35"
                                : "bg-primary/35"
                            : "bg-secondary"
                      }`}
                    />
                  )
                })}
                <span className="text-[10px] font-semibold text-muted-foreground tabular-nums ml-1.5 shrink-0">
                  {completedPhases}/10
                </span>
              </div>
            </Card>
          )
        })}
      </div>

      {/* Round History & Edit / Undo */}
      {gameState.rounds.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              id="toggle-history-btn"
              onClick={() => setShowHistory((v) => !v)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground transition cursor-pointer py-1.5"
            >
              {showHistory ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              Round History ({gameState.rounds.length})
            </button>

            {!confirmUndo ? (
              <button
                type="button"
                onClick={() => setConfirmUndo(true)}
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-destructive transition cursor-pointer py-1.5 px-2"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Undo R{gameState.rounds.length}
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmUndo(false)}
                  className="text-xs px-2.5 py-1.5 rounded-lg border border-border text-muted-foreground cursor-pointer"
                >
                  Keep
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmUndo(false)
                    onUndoLastRound()
                  }}
                  className="text-xs px-2.5 py-1.5 rounded-lg bg-destructive text-white font-semibold cursor-pointer"
                >
                  Delete R{gameState.rounds.length}
                </button>
              </div>
            )}
          </div>

          {showHistory && (
            <div className="space-y-2">
              {[...gameState.rounds].reverse().map((round) => {
                const roundIdx = round.roundNumber - 1
                const meta = roundMeta[roundIdx]
                const winnerName =
                  gameState.players.find((p) => p.id === round.wentOutPlayerId)?.name ?? "—"
                return (
                  <Card key={round.roundNumber} className="p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-foreground">Round {round.roundNumber}</span>
                        <span className="text-xs text-muted-foreground"> · {winnerName} won</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onEditRound(roundIdx)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer px-2 py-1 shrink-0"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {gameState.players.map((p) => {
                        const e = round.entries[p.id]
                        if (!e) return null
                        const attempted = meta?.phaseAttemptedByPlayer[p.id] ?? 1
                        const wentOut = round.wentOutPlayerId === p.id
                        return (
                          <div
                            key={p.id}
                            className="rounded-lg bg-secondary/60 px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-foreground truncate">{p.name}</p>
                              <p
                                className={`text-[10px] font-semibold flex items-center gap-0.5 truncate ${
                                  e.completedPhase
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-muted-foreground"
                                }`}
                              >
                                {e.completedPhase ? (
                                  <>
                                    <Check className="w-2.5 h-2.5 shrink-0" />
                                    <span className="truncate">Phase {attempted}</span>
                                  </>
                                ) : (
                                  <>
                                    <RotateCcw className="w-2.5 h-2.5 shrink-0" />
                                    <span className="truncate">Phase {attempted}</span>
                                  </>
                                )}
                              </p>
                            </div>
                            <span
                              className={`font-bold tabular-nums shrink-0 ${
                                wentOut ? "text-emerald-600 dark:text-emerald-400" : "text-foreground"
                              }`}
                            >
                              {wentOut ? "0" : `+${e.points}`}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Sticky Bottom CTA with iOS safe-area inset */}
      <div className="fixed bottom-0 inset-x-0 bg-background/95 backdrop-blur border-t border-border px-3.5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] z-20">
        <div className="max-w-lg mx-auto">
          <Button
            id="score-round-btn"
            onClick={onStartScoreRound}
            size="lg"
            className={`w-full ${
              isWildSide
                ? "bg-flip-wild text-flip-wild-foreground hover:opacity-90"
                : isFlip
                  ? "bg-flip text-flip-foreground hover:opacity-90"
                  : ""
            }`}
          >
            <PlusCircle className="w-5 h-5" />
            Score Round {nextRoundNumber}
          </Button>
        </div>
      </div>
    </div>
  )
}
