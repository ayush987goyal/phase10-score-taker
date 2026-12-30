"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { ThemeToggle } from "@/components/theme-toggle"
import {
  Trophy,
  Copy,
  Check,
  RotateCcw,
  Repeat2,
  ChevronDown,
  ChevronUp,
  Award,
  Pencil,
  Layers,
  Share2,
} from "lucide-react"
import { VARIANT_CONFIGS } from "@/lib/rules"
import {
  computePlayerProgress,
  formatShareSummary,
  getCumulativeScoreSeries,
  getRankedPlayers,
  resolveGame,
  type PlayerScoreSeries,
} from "@/lib/scoring"
import { TOTAL_PHASES, type GameState } from "@/types/game"

interface FinalRecapProps {
  gameState: GameState
  onPlayAgainSamePlayers: () => void
  onSwitchVariantSamePlayers: () => void
  onNewPlayers: () => void
  onEditRound: (roundIndex: number) => void
}

// High-luminance colors that read clearly on both Light and Dark Midnight Table surfaces
const SERIES_COLORS = [
  "#3b82f6",
  "#14b8a6",
  "#f97316",
  "#ec4899",
  "#22c55e",
  "#eab308",
  "#ef4444",
  "#a855f7",
]

function ScoreProgressionChart({ series }: { series: PlayerScoreSeries[] }) {
  const maxRoundCount = Math.max(...series.map((s) => s.points.length), 0)
  if (maxRoundCount < 2) return null

  const maxScore = Math.max(...series.flatMap((s) => s.points), 50)
  const width = 460
  const height = 185
  const padLeft = 38
  const padRight = 16
  const padTop = 14
  const padBottom = 26
  const plotW = width - padLeft - padRight
  const plotH = height - padTop - padBottom

  const xFor = (roundIdx: number) =>
    maxRoundCount <= 1 ? padLeft : padLeft + (roundIdx / (maxRoundCount - 1)) * plotW
  const yFor = (score: number) => padTop + plotH - (score / maxScore) * plotH
  const yTicks = [0, Math.round(maxScore / 2), maxScore]

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-sm font-bold text-foreground">Penalty Points Over Time</h3>
          <p className="text-[11px] text-muted-foreground">Lower line = fewer penalty points</p>
        </div>
        <span className="text-xs text-muted-foreground tabular-nums">{maxRoundCount} rounds</span>
      </div>
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto max-h-52"
          role="img"
          aria-label="Cumulative penalty points progression by round"
        >
          {yTicks.map((tick) => {
            const y = yFor(tick)
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity={0.14}
                  strokeDasharray={tick === 0 ? undefined : "3 3"}
                />
                <text
                  x={padLeft - 6}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize={10}
                  fill="currentColor"
                  fillOpacity={0.6}
                >
                  {tick}
                </text>
              </g>
            )
          })}

          {Array.from({ length: maxRoundCount }, (_, idx) => {
            const showLabel =
              maxRoundCount <= 8 ||
              idx === 0 ||
              idx === maxRoundCount - 1 ||
              idx % Math.ceil(maxRoundCount / 6) === 0
            if (!showLabel) return null
            return (
              <text
                key={idx}
                x={xFor(idx)}
                y={height - 6}
                textAnchor="middle"
                fontSize={10}
                fill="currentColor"
                fillOpacity={0.6}
              >
                R{idx + 1}
              </text>
            )
          })}

          {series.map((s, idx) => {
            const color = SERIES_COLORS[idx % SERIES_COLORS.length]
            const d = s.points
              .map((pt, rIdx) => `${rIdx === 0 ? "M" : "L"} ${xFor(rIdx).toFixed(1)} ${yFor(pt).toFixed(1)}`)
              .join(" ")
            return (
              <g key={s.player.id}>
                <path d={d} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                {s.points.map((pt, rIdx) => (
                  <circle key={rIdx} cx={xFor(rIdx)} cy={yFor(pt)} r={2.75} fill={color} />
                ))}
              </g>
            )
          })}
        </svg>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3 pt-3 border-t border-border">
        {series.map((s, idx) => {
          const color = SERIES_COLORS[idx % SERIES_COLORS.length]
          return (
            <div key={s.player.id} className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="inline-block w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
              <span className="truncate max-w-[120px]">{s.player.name}</span>
            </div>
          )
        })}
      </div>
    </Card>
  )
}

export default function FinalRecap({
  gameState,
  onPlayAgainSamePlayers,
  onSwitchVariantSamePlayers,
  onNewPlayers,
  onEditRound,
}: FinalRecapProps) {
  const [showDetails, setShowDetails] = useState(false)
  const [copied, setCopied] = useState(false)
  const [canShare, setCanShare] = useState(false)

  useEffect(() => {
    setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function")
  }, [])

  const variantConfig = VARIANT_CONFIGS[gameState.variant]
  const otherVariant = gameState.variant === "classic" ? "flip" : "classic"
  const isFlip = gameState.variant === "flip"

  const rankedPlayers = getRankedPlayers(gameState)
  const resolution = resolveGame(gameState)
  const { roundMeta } = computePlayerProgress(gameState.players, gameState.rounds)
  const scoreSeries = getCumulativeScoreSeries(gameState)

  const winner = rankedPlayers[0]
  const showPodium = rankedPlayers.length >= 3 && !winner?.isTied

  const mostRoundsWon = Math.max(...rankedPlayers.map((p) => p.roundsWon), 0)
  const topOutPlayers =
    mostRoundsWon > 0 ? rankedPlayers.filter((p) => p.roundsWon === mostRoundsWon) : []

  const maxStuck = Math.max(...rankedPlayers.map((p) => p.longestStuckStreak), 0)
  const stuckPlayer =
    maxStuck >= 2 ? rankedPlayers.find((p) => p.longestStuckStreak === maxStuck) : null

  const handleCopySummary = async () => {
    const summary = formatShareSummary(gameState)
    try {
      await navigator.clipboard.writeText(summary)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      const textarea = document.createElement("textarea")
      textarea.value = summary
      textarea.style.position = "fixed"
      textarea.style.opacity = "0"
      document.body.appendChild(textarea)
      textarea.select()
      try {
        document.execCommand("copy")
        setCopied(true)
        window.setTimeout(() => setCopied(false), 2000)
      } finally {
        document.body.removeChild(textarea)
      }
    }
  }

  const handleNativeShare = async () => {
    const summary = formatShareSummary(gameState)
    try {
      await navigator.share({
        title: `${variantConfig.name} Results`,
        text: summary,
      })
    } catch {
      // User dismissed share sheet
    }
  }

  return (
    <div className="space-y-6 pb-[max(2rem,env(safe-area-inset-bottom))]">
      {/* Header */}
      <div className="relative text-center space-y-2 pt-1">
        <div className="absolute right-0 top-0">
          <ThemeToggle />
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary text-xs font-semibold text-foreground">
          {isFlip ? <Repeat2 className="w-3.5 h-3.5 text-flip" /> : <Layers className="w-3.5 h-3.5 text-primary" />}
          {variantConfig.name} · {gameState.rounds.length} Rounds
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
          {winner ? `${winner.player.name} Wins!` : "Game Complete!"}
        </h2>
        {resolution.wonByScoreTiebreaker && (
          <p className="text-xs sm:text-sm font-medium text-primary">
            Won the Phase 10 tiebreaker with the lowest total score ({winner.totalScore} pts)
          </p>
        )}
        {resolution.wonByReplayTiebreaker && (
          <p className="text-xs sm:text-sm font-medium text-primary">
            Won the official Phase 10 replay tiebreaker!
          </p>
        )}
      </div>

      {/* Podium */}
      {showPodium && (
        <div className="flex items-end justify-center gap-3 pt-2">
          <div className="text-center w-24">
            <div className="h-14 bg-slate-300 dark:bg-slate-600 rounded-t-xl flex items-end justify-center pb-1.5">
              <span className="text-slate-800 dark:text-white font-bold text-sm">#{rankedPlayers[1].rank}</span>
            </div>
            <p className="text-xs font-bold mt-2 truncate">{rankedPlayers[1].player.name}</p>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {rankedPlayers[1].completedPhases}/10 · {rankedPlayers[1].totalScore}
            </p>
          </div>

          <div className="text-center w-28">
            <div className="h-22 bg-amber-400 rounded-t-xl flex items-end justify-center pb-2.5 shadow-sm">
              <Trophy className="w-7 h-7 text-amber-950" />
            </div>
            <p className="text-sm font-extrabold mt-2 truncate">{rankedPlayers[0].player.name}</p>
            <p className="text-xs font-semibold text-primary tabular-nums">
              10/10 · {rankedPlayers[0].totalScore} pts
            </p>
          </div>

          <div className="text-center w-24">
            <div className="h-10 bg-amber-700/80 rounded-t-xl flex items-end justify-center pb-1">
              <span className="text-white font-bold text-sm">#{rankedPlayers[2].rank}</span>
            </div>
            <p className="text-xs font-bold mt-2 truncate">{rankedPlayers[2].player.name}</p>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {rankedPlayers[2].completedPhases}/10 · {rankedPlayers[2].totalScore}
            </p>
          </div>
        </div>
      )}

      {/* Full Standings */}
      <Card className="p-4 space-y-2.5">
        {rankedPlayers.map((entry) => {
          const isWinner = entry.rank === 1
          return (
            <div
              key={entry.player.id}
              className={`flex items-center justify-between gap-3 p-3 rounded-xl ${
                isWinner
                  ? isFlip
                    ? "bg-flip/12 border border-flip/35"
                    : "bg-primary/10 border border-primary/30"
                  : "bg-secondary/50"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-base font-extrabold text-muted-foreground tabular-nums min-w-[2rem]">
                  {entry.isTied ? `T#${entry.rank}` : `#${entry.rank}`}
                </span>
                <div className="min-w-0">
                  <p className="font-bold text-sm sm:text-base text-foreground truncate">
                    {entry.player.name}
                    {isWinner ? " 🏆" : ""}
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {entry.completedPhases >= TOTAL_PHASES
                      ? "All 10 Phases ✓"
                      : `${entry.completedPhases}/10 Phases`}{" "}
                    · {entry.roundsWon} {entry.roundsWon === 1 ? "hand" : "hands"} won
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="text-xl font-extrabold tabular-nums text-foreground">{entry.totalScore}</p>
                <p className="text-[11px] text-muted-foreground">pts</p>
              </div>
            </div>
          )
        })}
      </Card>

      {/* Fun Highlights */}
      {(topOutPlayers.length > 0 || stuckPlayer) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {topOutPlayers.length > 0 && (
            <Card className="p-3.5 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Most Hands Won
                </p>
                <p className="text-sm font-bold text-foreground truncate">
                  {topOutPlayers.map((p) => p.player.name).join(" & ")} ({mostRoundsWon})
                </p>
              </div>
            </Card>
          )}
          {stuckPlayer && stuckPlayer.longestStuckPhase && (
            <Card className="p-3.5 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-secondary text-foreground flex items-center justify-center shrink-0 text-sm font-bold">
                P{stuckPlayer.longestStuckPhase}
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Toughest Roadblock
                </p>
                <p className="text-sm font-bold text-foreground truncate">
                  {stuckPlayer.player.name} (stuck {stuckPlayer.longestStuckStreak} rounds on Phase{" "}
                  {stuckPlayer.longestStuckPhase})
                </p>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Progression Chart */}
      <ScoreProgressionChart series={scoreSeries} />

      {/* Expandable Full Scorecard with Sticky Player & Total Columns */}
      <div>
        <button
          type="button"
          onClick={() => setShowDetails((v) => !v)}
          className="w-full flex items-center justify-center gap-1.5 py-2.5 text-sm font-semibold text-muted-foreground hover:text-foreground transition cursor-pointer"
        >
          {showDetails ? "Hide" : "Show"} Round-by-Round Scorecard
          {showDetails ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showDetails && (
          <Card className="p-3 sm:p-4 mt-2 overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-border">
                  <th className="sticky left-0 z-10 bg-card text-left py-2 pr-3 font-semibold text-foreground">
                    Player
                  </th>
                  {gameState.rounds.map((r, idx) => (
                    <th key={r.roundNumber} className="text-center py-1 px-1 font-medium text-muted-foreground">
                      <button
                        type="button"
                        onClick={() => onEditRound(idx)}
                        className="inline-flex items-center justify-center gap-0.5 min-h-[36px] px-1.5 rounded-lg hover:bg-secondary hover:text-primary cursor-pointer whitespace-nowrap"
                        title={`Edit Round ${r.roundNumber}`}
                      >
                        R{r.roundNumber}
                        <Pencil className="w-2.5 h-2.5 opacity-60" />
                      </button>
                    </th>
                  ))}
                  <th className="sticky right-0 z-10 bg-card text-right py-2 pl-2 font-semibold text-foreground">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {rankedPlayers.map(({ player, totalScore }) => (
                  <tr key={player.id} className="border-b border-border/50 last:border-0">
                    <td className="sticky left-0 z-10 bg-card py-2.5 pr-3 font-semibold text-foreground whitespace-nowrap">
                      {player.name}
                    </td>
                    {gameState.rounds.map((r, idx) => {
                      const entry = r.entries[player.id]
                      const attempted = roundMeta[idx]?.phaseAttemptedByPlayer[player.id] ?? 1
                      return (
                        <td key={r.roundNumber} className="text-center py-2 px-1.5 tabular-nums">
                          {entry ? (
                            <div className="leading-tight">
                              <div className="font-semibold text-foreground">{entry.points}</div>
                              <div
                                className={`text-[10px] ${
                                  entry.completedPhase
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-muted-foreground/70"
                                }`}
                              >
                                {entry.completedPhase ? `P${attempted}✓` : "·"}
                              </div>
                            </div>
                          ) : (
                            "-"
                          )}
                        </td>
                      )
                    })}
                    <td className="sticky right-0 z-10 bg-card text-right py-2.5 pl-2 font-extrabold text-foreground tabular-nums">
                      {totalScore}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </div>

      {/* Actions */}
      <div className="space-y-2.5 pt-2">
        <div className={canShare ? "grid grid-cols-2 gap-2.5" : ""}>
          <Button onClick={handleCopySummary} variant="outline" size="lg" className="w-full">
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copy Summary
              </>
            )}
          </Button>
          {canShare && (
            <Button onClick={handleNativeShare} variant="outline" size="lg" className="w-full">
              <Share2 className="w-4 h-4" />
              Share
            </Button>
          )}
        </div>

        <Button
          onClick={onPlayAgainSamePlayers}
          size="lg"
          className={`w-full ${isFlip ? "bg-flip text-flip-foreground hover:opacity-90" : ""}`}
        >
          <RotateCcw className="w-4 h-4" />
          Play {variantConfig.name} Again
        </Button>

        <div className="grid grid-cols-2 gap-2.5">
          <Button onClick={onSwitchVariantSamePlayers} variant="secondary" size="default">
            <Repeat2 className="w-4 h-4" />
            Switch to {VARIANT_CONFIGS[otherVariant].shortName}
          </Button>
          <Button onClick={onNewPlayers} variant="outline" size="default">
            New Players
          </Button>
        </div>
      </div>
    </div>
  )
}
