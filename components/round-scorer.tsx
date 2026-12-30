"use client"

import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Check,
  ChevronRight,
  Minus,
  RotateCcw,
  Sparkles,
  AlertTriangle,
  ArrowLeft,
  Delete,
  Layers,
  Grid3X3,
  Keyboard,
  X,
} from "lucide-react"
import {
  getCardTokenLabel,
  getCardTokenPoints,
  getPhaseDefinition,
  NUMBER_CARD_TOKENS,
  VARIANT_CONFIGS,
} from "@/lib/rules"
import {
  calculateDraftPoints,
  convertDraftInputMode,
  createEmptyPlayerDraft,
  formatBucketFormula,
  type ComputedPlayerProgress,
} from "@/lib/scoring"
import { savePreferredInputMode } from "@/lib/storage"
import type {
  CardBucketKey,
  CardToken,
  FlipSide,
  GameVariant,
  Player,
  PlayerRoundDraft,
  RoundDraft,
  ScoringInputMode,
} from "@/types/game"

interface RoundScorerProps {
  variant: GameVariant
  flipSide: FlipSide
  roundNumber: number
  isEditing: boolean
  players: Player[]
  progressBeforeRound: Record<number, ComputedPlayerProgress>
  draft: RoundDraft
  onDraftChange: (next: RoundDraft) => void
  onCancel: () => void
  onCommit: (draft: RoundDraft) => void
}

const BUCKET_STYLES: Record<string, { base: string; badge: string }> = {
  slate: {
    base: "border-slate-300/80 bg-slate-100/80 text-slate-900 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100",
    badge: "bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900",
  },
  blue: {
    base: "border-blue-300/80 bg-blue-50/90 text-blue-950 dark:border-blue-700/70 dark:bg-blue-950/50 dark:text-blue-100",
    badge: "bg-blue-600 text-white dark:bg-blue-500",
  },
  teal: {
    base: "border-teal-300/80 bg-teal-50/90 text-teal-950 dark:border-teal-700/70 dark:bg-teal-950/50 dark:text-teal-100",
    badge: "bg-teal-700 text-white dark:bg-teal-400 dark:text-slate-950",
  },
  amber: {
    base: "border-amber-300/80 bg-amber-50/90 text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/45 dark:text-amber-100",
    badge: "bg-amber-600 text-white dark:bg-amber-400 dark:text-slate-950",
  },
  rose: {
    base: "border-rose-300/80 bg-rose-50/90 text-rose-950 dark:border-rose-700/70 dark:bg-rose-950/45 dark:text-rose-100",
    badge: "bg-rose-600 text-white dark:bg-rose-500",
  },
}

const INPUT_MODE_TABS: { id: ScoringInputMode; label: string; icon: typeof Layers }[] = [
  { id: "buckets", label: "Quick Tap", icon: Layers },
  { id: "cards", label: "1–12 Pad", icon: Grid3X3 },
  { id: "manual", label: "Manual", icon: Keyboard },
]

function triggerHaptic() {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(10)
    } catch {
      // Ignore unsupported haptic contexts
    }
  }
}

function getCardChipStyle(token: CardToken): string {
  if (token === "wild") {
    return "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-100"
  }
  if (token === "skip" || token === "star") {
    return "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-100"
  }
  const n = Number.parseInt(token, 10)
  if (n >= 10) {
    return "border-blue-300 bg-blue-50 text-blue-950 dark:border-blue-700 dark:bg-blue-950/60 dark:text-blue-100"
  }
  return "border-border bg-card text-foreground"
}

export default function RoundScorer({
  variant,
  flipSide,
  roundNumber,
  isEditing,
  players,
  progressBeforeRound,
  draft,
  onDraftChange,
  onCancel,
  onCommit,
}: RoundScorerProps) {
  const variantConfig = VARIANT_CONFIGS[variant]
  const isFlip = variant === "flip"
  const [confirmUnscored, setConfirmUnscored] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [editingWentOut, setEditingWentOut] = useState(draft.wentOutPlayerId === null)
  const tabRefs = useRef<Record<number, HTMLButtonElement | null>>({})

  const getEntry = (playerId: number): PlayerRoundDraft => {
    return draft.entries[playerId] ?? createEmptyPlayerDraft()
  }

  const remainingPlayers =
    draft.wentOutPlayerId === null ? [] : players.filter((p) => p.id !== draft.wentOutPlayerId)

  const activePlayer =
    remainingPlayers.find((p) => p.id === draft.activePlayerId) ?? remainingPlayers[0] ?? null

  // Keep active player tab centered in horizontal strip when switching players
  useEffect(() => {
    if (!activePlayer) return
    const el = tabRefs.current[activePlayer.id]
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" })
    }
  }, [activePlayer?.id])

  const updatePlayerEntry = (playerId: number, updater: (prev: PlayerRoundDraft) => PlayerRoundDraft) => {
    const prev = getEntry(playerId)
    const nextEntry = updater(prev)
    onDraftChange({
      ...draft,
      entries: {
        ...draft.entries,
        [playerId]: nextEntry,
      },
    })
  }

  const handleSelectWentOut = (playerId: number) => {
    const remaining = players.filter((p) => p.id !== playerId)
    const nextActive =
      draft.activePlayerId !== null && draft.activePlayerId !== playerId
        ? draft.activePlayerId
        : remaining[0]?.id ?? null

    const updatedEntries: Record<number, PlayerRoundDraft> = { ...draft.entries }
    const prevWentOut = draft.wentOutPlayerId
    if (prevWentOut !== null && prevWentOut !== playerId) {
      // Fully reset previous went-out player so they don't keep stale completedPhase: true / 0 pts
      const prevMode = updatedEntries[prevWentOut]?.inputMode ?? "buckets"
      updatedEntries[prevWentOut] = createEmptyPlayerDraft(prevMode)
    }

    const existingWinnerDraft = updatedEntries[playerId] ?? createEmptyPlayerDraft()
    updatedEntries[playerId] = {
      ...existingWinnerDraft,
      completedPhase: true,
      buckets: {},
      cards: [],
      manualScore: "0",
      touched: true,
    }

    setConfirmUnscored(false)
    setEditingWentOut(false)
    onDraftChange({
      ...draft,
      wentOutPlayerId: playerId,
      activePlayerId: nextActive,
      entries: updatedEntries,
    })
  }

  const handleSetInputMode = (playerId: number, mode: ScoringInputMode) => {
    savePreferredInputMode(mode)
    const updatedEntries: Record<number, PlayerRoundDraft> = { ...draft.entries }
    for (const p of players) {
      if (p.id === draft.wentOutPlayerId) continue
      const current = updatedEntries[p.id] ?? createEmptyPlayerDraft(mode)
      if (p.id === playerId) {
        updatedEntries[p.id] = convertDraftInputMode(current, mode, variant)
      } else if (!current.touched) {
        updatedEntries[p.id] = { ...current, inputMode: mode }
      }
    }
    onDraftChange({
      ...draft,
      entries: updatedEntries,
    })
  }

  const handleAdjustBucket = (playerId: number, key: CardBucketKey, delta: number) => {
    triggerHaptic()
    updatePlayerEntry(playerId, (prev) => {
      const currentCount = prev.buckets[key] || 0
      const nextCount = Math.max(0, currentCount + delta)
      const nextBuckets = { ...prev.buckets }
      if (nextCount === 0) {
        delete nextBuckets[key]
      } else {
        nextBuckets[key] = nextCount
      }
      return {
        ...prev,
        inputMode: "buckets",
        buckets: nextBuckets,
        touched: true,
      }
    })
  }

  const handleAddCardToken = (playerId: number, token: CardToken) => {
    triggerHaptic()
    updatePlayerEntry(playerId, (prev) => ({
      ...prev,
      inputMode: "cards",
      cards: [...prev.cards, token],
      touched: true,
    }))
  }

  const handleRemoveCardIndex = (playerId: number, index: number) => {
    triggerHaptic()
    updatePlayerEntry(playerId, (prev) => ({
      ...prev,
      inputMode: "cards",
      cards: prev.cards.filter((_, i) => i !== index),
      touched: true,
    }))
  }

  const handleClearPlayerScore = (playerId: number) => {
    updatePlayerEntry(playerId, (prev) => ({
      ...prev,
      buckets: {},
      cards: [],
      manualScore: "",
      touched: true,
    }))
  }

  // Shared helper so button label and navigation target ALWAYS match
  const getNextTargetPlayer = (): Player | null => {
    if (!activePlayer || remainingPlayers.length <= 1) return null
    const idx = remainingPlayers.findIndex((p) => p.id === activePlayer.id)
    const nextUnscoredAfter = remainingPlayers
      .slice(idx + 1)
      .find((p) => !getEntry(p.id).touched)
    if (nextUnscoredAfter) return nextUnscoredAfter
    const anyUnscored = remainingPlayers.find((p) => p.id !== activePlayer.id && !getEntry(p.id).touched)
    if (anyUnscored) return anyUnscored
    return null
  }

  const nextTargetPlayer = getNextTargetPlayer()

  const handleGoNextPlayer = () => {
    if (!activePlayer) return
    const current = getEntry(activePlayer.id)
    const nextEntries = {
      ...draft.entries,
      [activePlayer.id]: { ...current, touched: true },
    }
    const target = nextTargetPlayer
    onDraftChange({
      ...draft,
      activePlayerId: target ? target.id : activePlayer.id,
      entries: nextEntries,
    })
  }

  const unscoredRemaining = remainingPlayers.filter((p) => {
    const entry = getEntry(p.id)
    const { points } = calculateDraftPoints(entry, variant)
    return !entry.touched && points === 0
  })

  const hasAnyProgress = remainingPlayers.some((p) => getEntry(p.id).touched)

  const handleCancelClick = () => {
    if (hasAnyProgress && !confirmCancel) {
      setConfirmCancel(true)
      return
    }
    onCancel()
  }

  const handleTryCommit = () => {
    if (draft.wentOutPlayerId === null) return
    if (unscoredRemaining.length > 0 && !confirmUnscored) {
      setConfirmUnscored(true)
      return
    }
    onCommit(draft)
  }

  const wentOutPlayer =
    draft.wentOutPlayerId !== null ? players.find((p) => p.id === draft.wentOutPlayerId) ?? null : null
  const wentOutPhaseNum =
    wentOutPlayer !== null ? progressBeforeRound[wentOutPlayer.id]?.currentPhase ?? 10 : 1

  const flipPrimaryBtn = "bg-flip text-flip-foreground hover:opacity-90"

  return (
    <div className="space-y-4 pb-28">
      {/* Compact Balanced Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleCancelClick}
          className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground transition cursor-pointer py-1.5 pr-2 shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          Cancel
        </button>
        <div className="text-right min-w-0">
          <h2 className="text-sm sm:text-base font-bold text-foreground truncate">
            {isEditing ? `Edit Round ${roundNumber}` : `Score Round ${roundNumber}`}
          </h2>
          <p className="text-[11px] text-muted-foreground truncate">
            {isFlip
              ? `Active: ${flipSide === "wild" ? "Wild Side" : "Color Side"} · Facing side only`
              : "Count leftover cards in hand"}
          </p>
        </div>
      </div>

      {/* Cancel confirmation nudge if user already scored players */}
      {confirmCancel && (
        <Card className="p-3.5 border-destructive/35 bg-destructive/8 flex items-center justify-between gap-3">
          <p className="text-xs font-medium text-foreground">Discard scores entered for Round {roundNumber}?</p>
          <div className="flex gap-2 shrink-0">
            <Button size="sm" variant="outline" onClick={() => setConfirmCancel(false)}>
              Keep
            </Button>
            <Button size="sm" variant="destructive" onClick={onCancel}>
              Discard
            </Button>
          </div>
        </Card>
      )}

      {/* Step 1: Who went out? — collapses to 1-line summary once selected */}
      {wentOutPlayer && !editingWentOut ? (
        <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Check className="w-3 h-3" />
            </span>
            <p className="text-xs sm:text-sm font-semibold text-foreground truncate">
              <span className="font-bold">{wentOutPlayer.name}</span>{" "}
              <span className="text-muted-foreground font-medium">
                out · P{wentOutPhaseNum} ✓<span className="hidden sm:inline"> · 0 pts</span>
              </span>
            </p>
          </div>
          <button
            type="button"
            id="change-went-out-btn"
            onClick={() => setEditingWentOut(true)}
            className="text-xs font-semibold text-primary hover:underline cursor-pointer px-1.5 py-1 shrink-0"
          >
            Change
          </button>
        </div>
      ) : (
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Step 1</p>
              <h3 className="text-sm font-bold text-foreground">Who went out (0 cards left)?</h3>
            </div>
            {wentOutPlayer && (
              <button
                type="button"
                onClick={() => setEditingWentOut(false)}
                className="text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
              >
                Done
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {players.map((p) => {
              const isSelected = draft.wentOutPlayerId === p.id
              const prog = progressBeforeRound[p.id]
              const phaseNum = prog?.currentPhase ?? 10
              return (
                <button
                  key={p.id}
                  type="button"
                  id={`went-out-${p.id}`}
                  onClick={() => handleSelectWentOut(p.id)}
                  className={`px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer border flex items-center gap-1.5 ${
                    isSelected
                      ? isFlip
                        ? "bg-flip text-flip-foreground border-flip shadow-xs"
                        : "bg-primary text-primary-foreground border-primary shadow-xs"
                      : "bg-background text-foreground border-border hover:bg-secondary/60"
                  }`}
                >
                  {isSelected && <Check className="w-3.5 h-3.5" />}
                  <span>{p.name}</span>
                  <span className={`text-[11px] ${isSelected ? "opacity-80" : "text-muted-foreground"}`}>
                    P{phaseNum}
                  </span>
                </button>
              )
            })}
          </div>
        </Card>
      )}

      {/* Step 2: Score Remaining Players */}
      {draft.wentOutPlayerId !== null && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Leftover cards
            </h3>
            <span className="text-xs font-semibold text-muted-foreground tabular-nums whitespace-nowrap">
              {remainingPlayers.filter((p) => getEntry(p.id).touched).length}/{remainingPlayers.length} scored
            </span>
          </div>

          {/* Horizontal Player Switcher Strip */}
          <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
            {remainingPlayers.map((p) => {
              const entry = getEntry(p.id)
              const { points } = calculateDraftPoints(entry, variant)
              const isActive = activePlayer?.id === p.id
              return (
                <button
                  key={p.id}
                  ref={(el) => {
                    tabRefs.current[p.id] = el
                  }}
                  type="button"
                  id={`score-tab-${p.id}`}
                  onClick={() => {
                    setConfirmUnscored(false)
                    onDraftChange({ ...draft, activePlayerId: p.id })
                  }}
                  className={`shrink-0 px-3 py-2 rounded-xl border text-left transition-all cursor-pointer min-w-[96px] ${
                    isActive
                      ? isFlip
                        ? "border-flip bg-flip/10 shadow-xs"
                        : "border-primary bg-primary/10 shadow-xs"
                      : entry.touched
                        ? "border-border bg-card"
                        : "border-dashed border-border bg-card/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-bold text-foreground truncate max-w-[68px]">{p.name}</span>
                    {entry.completedPhase && (
                      <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">✓</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between mt-0.5 gap-2">
                    <span
                      className={`text-sm font-bold tabular-nums ${
                        entry.touched ? "text-foreground" : "text-muted-foreground"
                      }`}
                    >
                      {entry.touched ? `+${points}` : "—"}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {entry.completedPhase ? "Adv" : "Stay"}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Active Player Scoring Card */}
          {activePlayer &&
            (() => {
              const entry = getEntry(activePlayer.id)
              const prog = progressBeforeRound[activePlayer.id]
              const attemptingPhase = prog?.currentPhase ?? 10
              const phaseDef = getPhaseDefinition(variant, attemptingPhase)
              const { points, cardCount } = calculateDraftPoints(entry, variant)
              const formula = entry.inputMode === "buckets" ? formatBucketFormula(entry, variant) : ""

              const showLowScoreHint =
                !entry.completedPhase &&
                entry.touched &&
                ((cardCount !== null && cardCount > 0 && cardCount < 10) || (points > 0 && points < 50))
              const showNonFiveHint = entry.inputMode === "manual" && points > 0 && points % 5 !== 0

              // Count per number token for 1-12 Pad badges
              const tokenCounts: Record<string, number> = {}
              if (entry.inputMode === "cards") {
                for (const t of entry.cards) {
                  tokenCounts[t] = (tokenCounts[t] || 0) + 1
                }
              }

              return (
                <Card className="p-3.5 sm:p-5 space-y-3.5">
                  {/* Player Header + Live Total + Clear */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-base sm:text-lg font-bold text-foreground truncate">
                        {activePlayer.name}
                      </h4>
                      <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                        <span className="font-semibold text-foreground">P{attemptingPhase}:</span>{" "}
                        {phaseDef.shortTitle}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="flex items-baseline justify-end gap-2">
                        {(points > 0 || (cardCount !== null && cardCount > 0)) && (
                          <button
                            type="button"
                            id="clear-player-score-btn"
                            onClick={() => handleClearPlayerScore(activePlayer.id)}
                            className="inline-flex items-center gap-0.5 text-[11px] font-medium text-muted-foreground hover:text-destructive transition cursor-pointer whitespace-nowrap"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Clear
                          </button>
                        )}
                        <p className="text-2xl font-extrabold tabular-nums text-foreground leading-none">
                          +{points}
                        </p>
                      </div>
                      <p className="text-[11px] text-muted-foreground tabular-nums mt-1">
                        {cardCount !== null
                          ? !entry.completedPhase
                            ? `${cardCount}/10 cards`
                            : `${cardCount} ${cardCount === 1 ? "card" : "cards"}`
                          : "pts this hand"}
                      </p>
                    </div>
                  </div>

                  {/* Phase Completed Toggle */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      id={`phase-stay-${activePlayer.id}`}
                      onClick={() =>
                        updatePlayerEntry(activePlayer.id, (prev) => ({
                          ...prev,
                          completedPhase: false,
                          touched: true,
                        }))
                      }
                      className={`min-h-[42px] py-2 px-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                        !entry.completedPhase
                          ? "bg-foreground text-background border-foreground shadow-xs"
                          : "bg-background text-muted-foreground border-border hover:text-foreground"
                      }`}
                    >
                      Repeat P{attemptingPhase}
                    </button>
                    <button
                      type="button"
                      id={`phase-made-${activePlayer.id}`}
                      onClick={() =>
                        updatePlayerEntry(activePlayer.id, (prev) => ({
                          ...prev,
                          completedPhase: true,
                          touched: true,
                        }))
                      }
                      className={`min-h-[42px] py-2 px-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-all cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                        entry.completedPhase
                          ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                          : "bg-background text-muted-foreground border-border hover:text-foreground"
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      Made P{attemptingPhase}
                    </button>
                  </div>

                  {/* Full-width 3-column Input Mode Switcher (never overflows at 320px!) */}
                  <div className="grid grid-cols-3 rounded-xl bg-secondary p-1 gap-1">
                    {INPUT_MODE_TABS.map((tab) => {
                      const Icon = tab.icon
                      const active = entry.inputMode === tab.id
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          id={`input-mode-${tab.id}`}
                          onClick={() => handleSetInputMode(activePlayer.id, tab.id)}
                          className={`inline-flex items-center justify-center gap-1 py-2 px-1 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                            active
                              ? "bg-card text-foreground shadow-xs"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          <Icon className="hidden min-[360px]:inline-block w-3.5 h-3.5 shrink-0" />
                          <span>{tab.label}</span>
                        </button>
                      )
                    })}
                  </div>

                  {/* MODE 1: Bucketed Quick Tap (Classic 2x2; Flip! 2+1 hero Star row so 320px never cramps) */}
                  {entry.inputMode === "buckets" && (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        {variantConfig.buckets.map((bucket) => {
                          const count = entry.buckets[bucket.key] || 0
                          const style = BUCKET_STYLES[bucket.accent]
                          const isFullWidthFlipStar = isFlip && bucket.key === "star"
                          return (
                            <div
                              key={bucket.key}
                              className={`rounded-2xl border-2 flex flex-col justify-between overflow-hidden shadow-[0_2px_0_0_rgba(15,23,42,0.06)] ${style.base} ${
                                isFullWidthFlipStar ? "col-span-2" : ""
                              }`}
                            >
                              {/* Top +1 Tap Zone */}
                              <button
                                type="button"
                                id={`bucket-${bucket.key}`}
                                onClick={() => handleAdjustBucket(activePlayer.id, bucket.key, 1)}
                                className="w-full flex-1 px-2.5 sm:px-3 pt-2.5 pb-2 text-left cursor-pointer select-none active:scale-[0.98] transition-transform"
                              >
                                <div className="flex items-baseline justify-between gap-1">
                                  <span className="text-[15px] sm:text-lg font-extrabold tracking-tight whitespace-nowrap">
                                    {bucket.label}
                                  </span>
                                  <span className="text-[11px] sm:text-xs font-bold tabular-nums opacity-75 shrink-0">
                                    +{bucket.points}
                                  </span>
                                </div>
                                <p className="text-[11px] opacity-70 mt-0.5 truncate">{bucket.sublabel}</p>
                              </button>

                              {/* Dedicated Stepper Footer (fits cleanly inside 114px card at 320px with zero clipping!) */}
                              <div className="px-2 sm:px-2.5 pb-2 pt-1.5 flex items-center justify-between gap-1.5 min-h-[42px] border-t border-black/5 dark:border-white/5">
                                {count > 0 ? (
                                  <>
                                    <span
                                      className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-bold tabular-nums whitespace-nowrap ${style.badge}`}
                                    >
                                      ×{count}
                                      <span className="hidden min-[380px]:inline"> · {count * bucket.points}</span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        handleAdjustBucket(activePlayer.id, bucket.key, -1)
                                      }}
                                      className="min-w-[40px] sm:min-w-[44px] h-9 rounded-xl bg-card border border-border text-foreground shadow-xs flex items-center justify-center hover:bg-destructive hover:text-white hover:border-destructive active:scale-95 transition cursor-pointer shrink-0"
                                      aria-label={`Remove one ${bucket.label}`}
                                      title="Subtract 1"
                                    >
                                      <Minus className="w-4 h-4" />
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleAdjustBucket(activePlayer.id, bucket.key, 1)}
                                    className="text-[11px] sm:text-xs opacity-60 hover:opacity-85 text-left w-full py-1.5 cursor-pointer truncate"
                                  >
                                    Tap to add
                                  </button>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>

                      {formula && (
                        <div className="rounded-xl bg-secondary/70 px-3 py-2 flex items-center justify-between text-xs">
                          <span className="font-mono text-muted-foreground truncate">{formula}</span>
                          <span className="font-bold text-foreground tabular-nums shrink-0 ml-2">
                            = {points} pts
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* MODE 2: Individual 1–12 Card Pad with live count badges & prominent Undo */}
                  {entry.inputMode === "cards" && (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                        {NUMBER_CARD_TOKENS.map((token) => {
                          const isHigh = Number.parseInt(token, 10) >= 10
                          const count = tokenCounts[token] || 0
                          return (
                            <button
                              key={token}
                              type="button"
                              onClick={() => handleAddCardToken(activePlayer.id, token)}
                              className={`relative h-12 rounded-xl border font-bold text-base tabular-nums transition-all cursor-pointer active:scale-95 flex flex-col items-center justify-center leading-none ${
                                isHigh
                                  ? isFlip
                                    ? "border-teal-300/80 bg-teal-50/70 text-teal-950 hover:bg-teal-100 dark:border-teal-700/70 dark:bg-teal-950/50 dark:text-teal-100"
                                    : "border-blue-300/80 bg-blue-50/70 text-blue-950 hover:bg-blue-100 dark:border-blue-700/70 dark:bg-blue-950/50 dark:text-blue-100"
                                  : "border-border bg-background text-foreground hover:bg-secondary/70"
                              }`}
                            >
                              <span>{token}</span>
                              <span className="text-[10px] font-medium opacity-60 mt-0.5">
                                +{isHigh ? 10 : 5}
                              </span>
                              {count > 0 && (
                                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-foreground text-background text-[10px] font-extrabold flex items-center justify-center tabular-nums shadow-xs">
                                  {count}
                                </span>
                              )}
                            </button>
                          )
                        })}
                      </div>

                      {/* Specials + Full-Height Undo */}
                      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                        {variantConfig.specialCardTokens.map((token) => {
                          const pts = getCardTokenPoints(token)
                          const isWild = token === "wild"
                          const count = tokenCounts[token] || 0
                          return (
                            <button
                              key={token}
                              type="button"
                              onClick={() => handleAddCardToken(activePlayer.id, token)}
                              className={`relative h-12 rounded-xl border-2 font-bold text-xs sm:text-sm transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-1 ${
                                variantConfig.specialCardTokens.length === 1 ? "col-span-2" : ""
                              } ${
                                isWild
                                  ? "border-rose-300 bg-rose-50 text-rose-900 hover:bg-rose-100 dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-100"
                                  : "border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-100"
                              }`}
                            >
                              <span>{getCardTokenLabel(token)}</span>
                              <span className="text-[11px] opacity-75">+{pts}</span>
                              {count > 0 && (
                                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-foreground text-background text-[10px] font-extrabold flex items-center justify-center tabular-nums shadow-xs">
                                  {count}
                                </span>
                              )}
                            </button>
                          )
                        })}

                        <button
                          type="button"
                          disabled={entry.cards.length === 0}
                          onClick={() => {
                            triggerHaptic()
                            updatePlayerEntry(activePlayer.id, (prev) => ({
                              ...prev,
                              cards: prev.cards.slice(0, -1),
                            }))
                          }}
                          className="h-12 rounded-xl border border-border bg-secondary text-foreground font-semibold text-xs flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer active:scale-95 transition"
                        >
                          <Delete className="w-4 h-4" />
                          Undo
                        </button>
                      </div>

                      {/* Color-coded Tapped Card Chips */}
                      {entry.cards.length > 0 && (
                        <div className="rounded-xl bg-secondary/50 p-2.5 space-y-2">
                          <p className="text-[11px] text-muted-foreground">Tap any card chip to remove it</p>
                          <div className="flex flex-wrap gap-1.5">
                            {entry.cards.map((tok, idx) => (
                              <button
                                key={`${tok}-${idx}`}
                                type="button"
                                onClick={() => handleRemoveCardIndex(activePlayer.id, idx)}
                                className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:opacity-80 transition tabular-nums ${getCardChipStyle(tok)}`}
                                title="Tap to remove"
                              >
                                <span>{getCardTokenLabel(tok)}</span>
                                <X className="w-3 h-3 opacity-60" />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* MODE 3: Manual Total with -5/+5/+10/+25 and 1-tap quick totals */}
                  {entry.inputMode === "manual" && (
                    <div className="space-y-2.5">
                      <Input
                        id={`manual-score-${activePlayer.id}`}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        step={5}
                        value={entry.manualScore}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) =>
                          updatePlayerEntry(activePlayer.id, (prev) => ({
                            ...prev,
                            inputMode: "manual",
                            manualScore: e.target.value,
                            touched: true,
                          }))
                        }
                        placeholder="Enter total points (e.g. 45)"
                        className="text-lg font-bold tabular-nums h-12"
                      />
                      <div className="grid grid-cols-4 gap-2">
                        {[-5, 5, 10, 25].map((inc) => (
                          <button
                            key={inc}
                            type="button"
                            onClick={() =>
                              updatePlayerEntry(activePlayer.id, (prev) => {
                                const current = Number.parseInt(prev.manualScore || "0", 10)
                                const nextVal = Math.max(0, (Number.isFinite(current) ? current : 0) + inc)
                                return {
                                  ...prev,
                                  inputMode: "manual",
                                  manualScore: String(nextVal),
                                  touched: true,
                                }
                              })
                            }
                            className="h-10 rounded-xl border border-border bg-secondary/60 hover:bg-secondary text-xs font-bold tabular-nums text-foreground cursor-pointer transition active:scale-95"
                          >
                            {inc > 0 ? `+${inc}` : inc}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <span className="text-[11px] text-muted-foreground shrink-0">Set:</span>
                        <div className="grid grid-cols-4 gap-1.5 flex-1">
                          {[50, 60, 75, 100].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() =>
                                updatePlayerEntry(activePlayer.id, (prev) => ({
                                  ...prev,
                                  inputMode: "manual",
                                  manualScore: String(preset),
                                  touched: true,
                                }))
                              }
                              className="h-8 rounded-lg border border-border bg-background hover:bg-secondary text-xs font-semibold tabular-nums text-muted-foreground hover:text-foreground cursor-pointer transition"
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Actionable Low-Score Hint with 1-tap Mark Made Phase */}
                  {showLowScoreHint && (
                    <div className="rounded-xl bg-amber-500/12 border border-amber-500/35 p-3 space-y-2 text-xs text-amber-950 dark:text-amber-200">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                        <span>
                          Didn&apos;t lay down a phase — players normally still hold 10 cards (≥ 50 pts). Did{" "}
                          <strong>{activePlayer.name}</strong> complete Phase {attemptingPhase}?
                        </span>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          updatePlayerEntry(activePlayer.id, (prev) => ({
                            ...prev,
                            completedPhase: true,
                            touched: true,
                          }))
                        }
                        className="w-full h-9 bg-card border-amber-500/40 text-foreground"
                      >
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        Mark Made Phase {attemptingPhase}
                      </Button>
                    </div>
                  )}

                  {showNonFiveHint && (
                    <div className="flex items-start gap-2 rounded-xl bg-amber-500/12 border border-amber-500/35 px-3 py-2 text-xs text-amber-950 dark:text-amber-200">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                      <span>Heads up: official card totals are always multiples of 5.</span>
                    </div>
                  )}
                </Card>
              )
            })()}
        </div>
      )}

      {/* Unscored confirmation nudge */}
      {confirmUnscored && unscoredRemaining.length > 0 && (
        <Card className="p-3.5 border-amber-500/40 bg-amber-500/12 text-xs text-foreground space-y-2">
          <p className="font-semibold">
            {unscoredRemaining.map((p) => p.name).join(", ")}{" "}
            {unscoredRemaining.length === 1 ? "has" : "have"} 0 pts entered. Save them as 0 pts?
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setConfirmUnscored(false)
                onDraftChange({ ...draft, activePlayerId: unscoredRemaining[0].id })
              }}
              className="flex-1"
            >
              Score {unscoredRemaining[0].name}
            </Button>
            <Button size="sm" onClick={() => onCommit(draft)} className="flex-1">
              Yes, Save Round
            </Button>
          </div>
        </Card>
      )}

      {/* Sticky Thumb-Zone Bottom Bar (with iOS safe-area bottom inset) */}
      <div className="fixed bottom-0 inset-x-0 bg-background/95 backdrop-blur border-t border-border px-3.5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] z-20">
        <div className="max-w-lg mx-auto flex items-center gap-2">
          {draft.wentOutPlayerId !== null && nextTargetPlayer ? (
            <>
              <Button
                id="save-round-btn"
                onClick={handleTryCommit}
                variant="outline"
                size="lg"
                className="shrink-0 px-4"
              >
                {isEditing ? "Save" : "Finish"}
              </Button>
              <Button
                id="next-player-btn"
                onClick={handleGoNextPlayer}
                size="lg"
                className={`flex-1 ${isFlip ? flipPrimaryBtn : ""}`}
              >
                <span className="truncate">Next: {nextTargetPlayer.name}</span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </Button>
            </>
          ) : (
            <Button
              id="save-round-btn"
              onClick={handleTryCommit}
              disabled={draft.wentOutPlayerId === null}
              size="lg"
              className={`w-full ${isFlip ? flipPrimaryBtn : ""}`}
            >
              <Sparkles className="w-4 h-4" />
              {isEditing ? `Save Round ${roundNumber} Changes` : `Finish Round ${roundNumber}`}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
