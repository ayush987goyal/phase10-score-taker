"use client"

import { useEffect, useRef } from "react"
import { X, Layers, Repeat2, Sparkles } from "lucide-react"
import { VARIANT_CONFIGS, type CardExampleChip } from "@/lib/rules"
import type { ComputedPlayerProgress } from "@/lib/scoring"
import type { GameVariant } from "@/types/game"

interface PhaseReferenceModalProps {
  open: boolean
  variant: GameVariant
  focusPhaseNumber?: number | null
  onClose: () => void
  onSwitchPreviewVariant?: (variant: GameVariant) => void
  playerProgress?: Record<number, ComputedPlayerProgress>
}

const CHIP_COLORS: Record<CardExampleChip["color"], string> = {
  red: "bg-red-600 text-white border-red-700",
  blue: "bg-blue-600 text-white border-blue-700",
  green: "bg-emerald-600 text-white border-emerald-700",
  amber: "bg-amber-400 text-slate-950 border-amber-500",
  wild: "bg-slate-900 text-amber-300 border-amber-400",
}

export default function PhaseReferenceModal({
  open,
  variant,
  focusPhaseNumber = null,
  onClose,
  onSwitchPreviewVariant,
  playerProgress,
}: PhaseReferenceModalProps) {
  const phaseRefs = useRef<Record<number, HTMLDivElement | null>>({})

  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", handleKey)

    if (focusPhaseNumber && phaseRefs.current[focusPhaseNumber]) {
      window.setTimeout(() => {
        phaseRefs.current[focusPhaseNumber]?.scrollIntoView({ behavior: "smooth", block: "center" })
      }, 60)
    }

    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener("keydown", handleKey)
    }
  }, [open, focusPhaseNumber, onClose])

  if (!open) return null

  const config = VARIANT_CONFIGS[variant]
  const isFlip = variant === "flip"

  const playersOnPhase = (phaseNum: number): string[] => {
    if (!playerProgress) return []
    return Object.values(playerProgress)
      .filter((p) => p.currentPhase === phaseNum)
      .map((p) => p.player.name)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${config.name} 10 Phases Reference`}
    >
      <div
        className="w-full max-w-lg max-h-[88vh] bg-card border border-border rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-border flex items-start justify-between gap-2 shrink-0">
          <div className="flex items-start gap-2.5 min-w-0">
            <span
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                isFlip ? "bg-flip text-flip-foreground" : "bg-primary text-primary-foreground"
              }`}
            >
              {isFlip ? <Repeat2 className="w-4 h-4" /> : <Layers className="w-4 h-4" />}
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-foreground leading-tight">
                {config.name} · 10 Phases
              </h2>
              <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">{config.scoringSummary}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary flex items-center justify-center transition cursor-pointer shrink-0"
            aria-label="Close reference"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Optional Variant Switcher (when opened from Setup) */}
        {onSwitchPreviewVariant && (
          <div className="px-4 sm:px-5 pt-3 shrink-0">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-secondary p-1">
              {(["classic", "flip"] as GameVariant[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => onSwitchPreviewVariant(v)}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    variant === v ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {VARIANT_CONFIGS[v].name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Phases List */}
        <div className="overflow-y-auto px-4 sm:px-5 py-3.5 space-y-2.5 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {isFlip && (
            <div className="rounded-xl border border-flip/30 bg-flip/8 p-3 text-xs space-y-1">
              <p className="font-bold text-foreground flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-flip" />
                Flip! Quick Rules
              </p>
              <ul className="text-muted-foreground space-y-0.5 list-disc pl-4 leading-snug">
                <li>Discarding a <strong>Flip</strong> card flips hands, draw, and discard piles (not completed phases).</li>
                <li><strong>Wild Side</strong> cards count as <em>any color</em> for Color Runs; <strong>★ Star</strong> is any number.</li>
                <li>At round end, score <strong>only the side facing you</strong> (★ Star = 20 pts).</li>
              </ul>
            </div>
          )}

          {config.phases.map((phase) => {
            const activeNames = playersOnPhase(phase.number)
            const isFocused = focusPhaseNumber === phase.number
            const isHighlighted = activeNames.length > 0 || isFocused
            return (
              <div
                key={phase.number}
                ref={(el) => {
                  phaseRefs.current[phase.number] = el
                }}
                className={`rounded-xl border p-3 transition ${
                  isFocused
                    ? isFlip
                      ? "border-flip ring-2 ring-flip/25 bg-flip/10"
                      : "border-primary ring-2 ring-primary/25 bg-primary/10"
                    : isHighlighted
                      ? isFlip
                        ? "border-flip/40 bg-flip/6"
                        : "border-primary/35 bg-primary/5"
                      : "border-border bg-background/60"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-lg text-xs font-bold tabular-nums flex items-center justify-center shrink-0 ${
                        isHighlighted
                          ? isFlip
                            ? "bg-flip text-flip-foreground"
                            : "bg-primary text-primary-foreground"
                          : "bg-secondary text-foreground"
                      }`}
                    >
                      {phase.number}
                    </span>
                    <p className="text-sm font-bold text-foreground">{phase.title}</p>
                  </div>
                  <span className="text-[11px] font-medium text-muted-foreground tabular-nums shrink-0 whitespace-nowrap">
                    {phase.cardsNeeded} cards
                  </span>
                </div>

                {/* Visual Example Cards */}
                <div className="flex flex-wrap items-center gap-2 mt-2 pl-8">
                  {phase.exampleGroups.map((group, gIdx) => (
                    <div key={gIdx} className="inline-flex items-center gap-0.5">
                      {group.map((chip, cIdx) => (
                        <span
                          key={cIdx}
                          className={`inline-flex items-center justify-center min-w-[22px] h-6 px-1 rounded text-[11px] font-bold border shadow-[0_1px_0_rgba(0,0,0,0.12)] tabular-nums ${CHIP_COLORS[chip.color]}`}
                        >
                          {chip.label}
                        </span>
                      ))}
                    </div>
                  ))}
                </div>

                {/* Players currently on this phase */}
                {activeNames.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2 pl-8">
                    {activeNames.map((name) => (
                      <span
                        key={name}
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                          isFlip ? "bg-flip/15 text-flip" : "bg-primary/15 text-primary"
                        }`}
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )
          })}

          {/* Scoring Key Footer */}
          <div className="rounded-xl bg-secondary/70 p-3.5 text-xs space-y-1">
            <p className="font-bold text-foreground">Scoring (Cards Left in Hand)</p>
            <p className="text-muted-foreground leading-relaxed">{config.scoringSummary}</p>
            <p className="text-muted-foreground leading-relaxed">{config.scoringNote}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
