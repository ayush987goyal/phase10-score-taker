"use client"

import type React from "react"
import { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ThemeToggle } from "@/components/theme-toggle"
import {
  Layers,
  Repeat2,
  Play,
  X,
  Users,
  BookOpen,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  AlertTriangle,
} from "lucide-react"
import { VARIANT_CONFIGS } from "@/lib/rules"
import { MAX_PLAYERS, MIN_PLAYERS, type ActivePhase10Session, type GameVariant, type Player } from "@/types/game"

interface SetupScreenProps {
  onSetupComplete: (variant: GameVariant, players: Player[]) => void
  onOpenReference: (variant: GameVariant) => void
  savedSession?: ActivePhase10Session | null
  onResumeSession?: () => void
  onDiscardSession?: () => void
  recentRosters?: string[][]
  onRemoveRoster?: (index: number) => void
}

const QUICK_COUNTS = [2, 3, 4, 5, 6]
const EXTRA_COUNTS = [7, 8]

export default function SetupScreen({
  onSetupComplete,
  onOpenReference,
  savedSession,
  onResumeSession,
  onDiscardSession,
  recentRosters = [],
  onRemoveRoster,
}: SetupScreenProps) {
  const [variant, setVariant] = useState<GameVariant>("classic")
  const [playerCount, setPlayerCount] = useState<number>(4)
  const [players, setPlayers] = useState<string[]>([])
  const [showNameInput, setShowNameInput] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const playerInputRefs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    if (showNameInput && playerInputRefs.current[0]) {
      playerInputRefs.current[0]?.focus()
    }
  }, [showNameInput])

  const variantConfig = VARIANT_CONFIGS[variant]
  const isFlip = variant === "flip"

  const handleContinueToNames = () => {
    if (playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS) return
    // Preserve any already-typed names when going Back and returning
    setPlayers((prev) =>
      Array.from({ length: playerCount }, (_, idx) => prev[idx] ?? ""),
    )
    setShowNameInput(true)
  }

  const handleSelectRecentRoster = (roster: string[], startImmediately = false) => {
    if (startImmediately) {
      onSetupComplete(
        variant,
        roster.map((name, i) => ({ id: i, name: name.trim() })),
      )
      return
    }
    setPlayerCount(roster.length)
    setPlayers([...roster])
    setShowNameInput(true)
  }

  const handlePlayerNameChange = (index: number, name: string) => {
    const next = [...players]
    next[index] = name
    setPlayers(next)
  }

  const handleMovePlayer = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= players.length) return
    setPlayers((prev) => {
      const copy = [...prev]
      const tmp = copy[index]
      copy[index] = copy[target]
      copy[target] = tmp
      return copy
    })
  }

  const trimmedNames = players.map((n) => n.trim())
  const isPlayersValid = players.length >= MIN_PLAYERS && trimmedNames.every((n) => n.length > 0)
  const hasDuplicateNames =
    isPlayersValid && new Set(trimmedNames.map((n) => n.toLowerCase())).size < trimmedNames.length

  const handleStartGame = () => {
    if (!isPlayersValid) return
    onSetupComplete(
      variant,
      trimmedNames.map((name, i) => ({
        id: i,
        name,
      })),
    )
  }

  const handlePlayerNameKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === "Enter") {
      e.preventDefault()
      const nextIndex = index + 1
      if (nextIndex < players.length) {
        playerInputRefs.current[nextIndex]?.focus()
      } else if (isPlayersValid) {
        handleStartGame()
      }
    }
  }

  const flipBtnClass = "bg-flip text-flip-foreground hover:opacity-90"

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4 py-6 sm:p-6">
      <div className="w-full max-w-md space-y-5">
        {/* Header with Theme Toggle */}
        <div className="relative text-center space-y-1.5 pt-1 px-11">
          <div className="absolute right-0 top-0">
            <ThemeToggle />
          </div>
          <div className="inline-flex items-center justify-center gap-2">
            <div
              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shadow-sm transition-colors shrink-0 ${
                isFlip ? "bg-flip text-flip-foreground" : "bg-primary text-primary-foreground"
              }`}
            >
              {isFlip ? <Repeat2 className="w-5 h-5" /> : <Layers className="w-5 h-5" />}
            </div>
            <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-foreground whitespace-nowrap">
              {isFlip ? "Phase 10 Flip!" : "Phase 10"}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground">Card scorekeeper &amp; phase tracker</p>
        </div>

        {/* Resume Saved Session Banner (2-tap discard confirmation, no accidental X) */}
        {savedSession && onResumeSession && onDiscardSession && (
          <Card className="p-4 border-primary/30 bg-primary/5">
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-sm font-semibold text-foreground">Game in progress</span>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${
                    savedSession.gameState.variant === "flip"
                      ? "bg-flip/15 text-flip"
                      : "bg-primary/15 text-primary"
                  }`}
                >
                  {VARIANT_CONFIGS[savedSession.gameState.variant].name}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {savedSession.gameState.rounds.length === 0
                  ? "Round 1 · Just started"
                  : `After Round ${savedSession.gameState.rounds.length}`}
                {savedSession.view === "scoring" ? " · Scoring round" : ""}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5 truncate">
                {savedSession.gameState.players.map((p) => p.name).join(", ")}
              </p>
            </div>
            {!confirmDiscard ? (
              <div className="flex gap-2 mt-3">
                <Button onClick={onResumeSession} size="sm" className="flex-1 h-10">
                  <Play className="w-3.5 h-3.5" />
                  Resume Game
                </Button>
                <Button
                  onClick={() => setConfirmDiscard(true)}
                  size="sm"
                  variant="outline"
                  className="h-10"
                >
                  Discard
                </Button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-border">
                <span className="text-xs font-medium text-destructive">Erase saved game?</span>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setConfirmDiscard(false)}>
                    Keep
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => {
                      setConfirmDiscard(false)
                      onDiscardSession()
                    }}
                  >
                    Confirm Discard
                  </Button>
                </div>
              </div>
            )}
          </Card>
        )}

        {!showNameInput ? (
          <div className="space-y-5">
            {/* Variant Picker */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-sm font-semibold text-foreground">Game Edition</label>
                <button
                  type="button"
                  onClick={() => onOpenReference(variant)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline cursor-pointer py-1"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  View 10 Phases
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {(["classic", "flip"] as GameVariant[]).map((v) => {
                  const cfg = VARIANT_CONFIGS[v]
                  const selected = variant === v
                  const flipCard = v === "flip"
                  return (
                    <button
                      key={v}
                      type="button"
                      id={`variant-${v}`}
                      onClick={() => setVariant(v)}
                      className={`text-left p-3 sm:p-3.5 rounded-2xl border-2 transition-all cursor-pointer active:scale-[0.99] flex flex-col justify-between ${
                        selected
                          ? flipCard
                            ? "border-flip bg-flip/10 shadow-xs"
                            : "border-primary bg-primary/8 shadow-xs"
                          : "border-border bg-card hover:bg-secondary/50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5 mb-2">
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            selected
                              ? flipCard
                                ? "bg-flip text-flip-foreground"
                                : "bg-primary text-primary-foreground"
                              : "bg-secondary text-muted-foreground"
                          }`}
                        >
                          {flipCard ? <Repeat2 className="w-4 h-4" /> : <Layers className="w-4 h-4" />}
                        </span>
                        {flipCard && (
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-flip bg-flip/15 px-1.5 py-0.5 rounded-md whitespace-nowrap shrink-0">
                            2-Sided
                          </span>
                        )}
                      </div>
                      <div>
                        <p className="font-bold text-sm text-foreground">{cfg.name}</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                          {flipCard ? "Color runs · ★ Star 20" : "Skip 15 · Wild 25"}
                        </p>
                      </div>
                    </button>
                  )
                })}
              </div>

              <p className="text-xs text-muted-foreground px-0.5">{variantConfig.scoringSummary}</p>
            </div>

            {/* Player Count Picker */}
            <Card className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-semibold text-foreground">Number of Players</label>
                <span className="text-xs text-muted-foreground">Official: 2–6</span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {QUICK_COUNTS.map((count) => {
                  const selected = playerCount === count
                  return (
                    <button
                      key={count}
                      type="button"
                      id={`player-count-${count}`}
                      onClick={() => setPlayerCount(count)}
                      className={`h-12 rounded-xl font-bold text-lg tabular-nums transition-all cursor-pointer border ${
                        selected
                          ? isFlip
                            ? "bg-flip text-flip-foreground border-flip shadow-sm"
                            : "bg-primary text-primary-foreground border-primary shadow-sm"
                          : "bg-background text-foreground border-border hover:bg-secondary/60"
                      }`}
                    >
                      {count}
                    </button>
                  )
                })}
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-muted-foreground">Big group?</span>
                <div className="flex gap-1.5">
                  {EXTRA_COUNTS.map((count) => {
                    const selected = playerCount === count
                    return (
                      <button
                        key={count}
                        type="button"
                        id={`player-count-${count}`}
                        onClick={() => setPlayerCount(count)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold tabular-nums transition cursor-pointer border ${
                          selected
                            ? isFlip
                              ? "bg-flip text-flip-foreground border-flip"
                              : "bg-primary text-primary-foreground border-primary"
                            : "bg-background text-muted-foreground border-border hover:text-foreground"
                        }`}
                      >
                        {count} players
                      </button>
                    )
                  })}
                </div>
              </div>
            </Card>

            <Button
              id="setup-continue-btn"
              onClick={handleContinueToNames}
              size="lg"
              className={`w-full ${isFlip ? flipBtnClass : ""}`}
            >
              Continue with {playerCount} Players
            </Button>

            {/* Recent Rosters */}
            {recentRosters.length > 0 && (
              <div className="pt-2 border-t border-border">
                <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-2.5">
                  <Users className="w-3.5 h-3.5" />
                  Recent groups
                </p>
                <div className="space-y-2">
                  {recentRosters.map((roster, idx) => (
                    <div
                      key={`${roster.join("-")}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 hover:bg-secondary/30 transition"
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectRecentRoster(roster, false)}
                        className="flex-1 text-left min-w-0 cursor-pointer py-0.5"
                      >
                        <p className="text-sm font-medium text-foreground truncate">{roster.join(", ")}</p>
                        <p className="text-xs text-muted-foreground">{roster.length} players · tap to edit</p>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleSelectRecentRoster(roster, true)}
                          className="h-8 px-2.5 text-xs"
                        >
                          <Play className="w-3 h-3" />
                          Play
                        </Button>
                        {onRemoveRoster && (
                          <button
                            type="button"
                            onClick={() => onRemoveRoster(idx)}
                            className="p-2 text-muted-foreground hover:text-foreground transition rounded cursor-pointer"
                            aria-label={`Remove ${roster.join(", ")}`}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <Card className="p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-foreground">Player Names</h2>
                <p className="text-xs text-muted-foreground">Clockwise seating order (dealer rotates)</p>
              </div>
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap shrink-0 ${
                  isFlip ? "bg-flip/15 text-flip" : "bg-primary/15 text-primary"
                }`}
              >
                {variantConfig.name}
              </span>
            </div>

            <div className="space-y-3">
              {players.map((name, index) => (
                <div key={index}>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">
                    Player {index + 1}
                    {index === 0 ? " · Deals Round 1" : ""}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      ref={(el) => {
                        playerInputRefs.current[index] = el
                      }}
                      id={`player-name-${index}`}
                      type="text"
                      value={name}
                      onChange={(e) => handlePlayerNameChange(index, e.target.value)}
                      onKeyDown={(e) => handlePlayerNameKeyDown(e, index)}
                      placeholder={`Player ${index + 1}`}
                      enterKeyHint={index === players.length - 1 ? "done" : "next"}
                    />
                    {players.length > 2 && (
                      <div className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          onClick={() => handleMovePlayer(index, -1)}
                          disabled={index === 0}
                          className="w-8 h-10 rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground disabled:opacity-30 flex items-center justify-center cursor-pointer"
                          aria-label={`Move Player ${index + 1} up`}
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMovePlayer(index, 1)}
                          disabled={index === players.length - 1}
                          className="w-8 h-10 rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground disabled:opacity-30 flex items-center justify-center cursor-pointer"
                          aria-label={`Move Player ${index + 1} down`}
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {hasDuplicateNames && (
              <div className="flex items-center gap-2 rounded-xl bg-amber-500/10 border border-amber-500/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" />
                <span>Duplicate player names — add an initial so scores stay clear.</span>
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <Button
                onClick={() => setShowNameInput(false)}
                variant="outline"
                className="flex-1"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </Button>
              <Button
                id="start-game-btn"
                onClick={handleStartGame}
                disabled={!isPlayersValid}
                className={`flex-1 ${isFlip ? flipBtnClass : ""}`}
              >
                Start Game
              </Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  )
}
