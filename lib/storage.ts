import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  type ActivePhase10Session,
  type ActiveView,
  type FlipSide,
  type GameState,
  type GameVariant,
  type ScoringInputMode,
  type ThemeMode,
} from "@/types/game"

const ACTIVE_SESSION_KEY = "phase10_active_session_v1"
const RECENT_ROSTERS_KEY = "phase10_recent_rosters_v1"
const PREFERRED_INPUT_MODE_KEY = "phase10_input_mode_v1"
export const THEME_MODE_KEY = "phase10_theme_mode_v1"
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000
const MAX_RECENT_ROSTERS = 6

const VALID_VARIANTS = new Set<GameVariant>(["classic", "flip"])
const VALID_VIEWS = new Set<ActiveView>(["board", "scoring", "tiebreaker", "final"])
const VALID_INPUT_MODES = new Set<ScoringInputMode>(["buckets", "cards", "manual"])
const VALID_FLIP_SIDES = new Set<FlipSide>(["color", "wild"])
const VALID_THEMES = new Set<ThemeMode>(["light", "dark"])

function normalizeGameState(raw: unknown): GameState | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null
  const g = raw as Partial<GameState>
  if (typeof g.variant !== "string" || !VALID_VARIANTS.has(g.variant as GameVariant)) return null
  if (!Array.isArray(g.players) || g.players.length < MIN_PLAYERS || g.players.length > MAX_PLAYERS) return null
  const playersValid = g.players.every(
    (p) =>
      p &&
      typeof p === "object" &&
      typeof p.id === "number" &&
      typeof p.name === "string" &&
      p.name.trim().length > 0,
  )
  if (!playersValid) return null
  if (!Array.isArray(g.rounds)) return null
  const roundsValid = g.rounds.every(
    (r) =>
      r &&
      typeof r === "object" &&
      typeof r.roundNumber === "number" &&
      typeof r.dealerIndex === "number" &&
      typeof r.wentOutPlayerId === "number" &&
      r.entries &&
      typeof r.entries === "object",
  )
  if (!roundsValid) return null
  if (g.tiebreakerWinnerId !== null && typeof g.tiebreakerWinnerId !== "number") return null

  return {
    variant: g.variant,
    players: g.players,
    rounds: g.rounds,
    tiebreakerWinnerId: g.tiebreakerWinnerId ?? null,
    dealerOffset: typeof g.dealerOffset === "number" && Number.isFinite(g.dealerOffset) ? g.dealerOffset : 0,
    flipSide: typeof g.flipSide === "string" && VALID_FLIP_SIDES.has(g.flipSide as FlipSide) ? g.flipSide : "color",
  }
}

function parseSession(raw: unknown): ActivePhase10Session | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null
  const s = raw as Partial<ActivePhase10Session>
  if (s.version !== 1) return null
  if (typeof s.savedAt !== "number" || Date.now() - s.savedAt > SESSION_TTL_MS) return null
  if (typeof s.view !== "string" || !VALID_VIEWS.has(s.view as ActiveView)) return null
  const gameState = normalizeGameState(s.gameState)
  if (!gameState) return null
  if (s.draftRound !== null && typeof s.draftRound !== "object") return null
  return {
    version: 1,
    savedAt: s.savedAt,
    gameState,
    view: s.view,
    draftRound: s.draftRound ?? null,
  }
}

export function getActiveSession(): ActivePhase10Session | null {
  if (typeof window === "undefined") return null
  try {
    const raw = localStorage.getItem(ACTIVE_SESSION_KEY)
    if (!raw) return null
    const parsed = parseSession(JSON.parse(raw))
    if (!parsed) {
      localStorage.removeItem(ACTIVE_SESSION_KEY)
      return null
    }
    return parsed
  } catch {
    try {
      localStorage.removeItem(ACTIVE_SESSION_KEY)
    } catch {
      // Ignore storage errors
    }
    return null
  }
}

export function saveActiveSession(session: Omit<ActivePhase10Session, "version" | "savedAt">): void {
  if (typeof window === "undefined") return
  try {
    const payload: ActivePhase10Session = {
      ...session,
      version: 1,
      savedAt: Date.now(),
    }
    localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(payload))
  } catch {
    // Ignore storage errors
  }
}

export function clearActiveSession(): void {
  if (typeof window === "undefined") return
  try {
    localStorage.removeItem(ACTIVE_SESSION_KEY)
  } catch {
    // Ignore storage errors
  }
}

export function getRecentRosters(): string[][] {
  if (typeof window === "undefined") return []
  try {
    const raw = localStorage.getItem(RECENT_ROSTERS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (roster): roster is string[] =>
          Array.isArray(roster) &&
          roster.length >= MIN_PLAYERS &&
          roster.length <= MAX_PLAYERS &&
          roster.every((name) => typeof name === "string" && name.trim().length > 0),
      )
      .slice(0, MAX_RECENT_ROSTERS)
  } catch {
    return []
  }
}

export function saveRecentRoster(names: string[]): void {
  if (typeof window === "undefined") return
  const cleaned = names.map((n) => n.trim()).filter(Boolean)
  if (cleaned.length < MIN_PLAYERS || cleaned.length > MAX_PLAYERS) return

  try {
    const existing = getRecentRosters()
    const key = cleaned.map((n) => n.toLowerCase()).join("|")
    const deduped = existing.filter((roster) => roster.map((n) => n.toLowerCase()).join("|") !== key)
    const updated = [cleaned, ...deduped].slice(0, MAX_RECENT_ROSTERS)
    localStorage.setItem(RECENT_ROSTERS_KEY, JSON.stringify(updated))
  } catch {
    // Ignore storage errors
  }
}

export function removeRecentRoster(index: number): string[][] {
  if (typeof window === "undefined") return []
  try {
    const existing = getRecentRosters()
    const updated = existing.filter((_, i) => i !== index)
    localStorage.setItem(RECENT_ROSTERS_KEY, JSON.stringify(updated))
    return updated
  } catch {
    return []
  }
}

export function getPreferredInputMode(): ScoringInputMode {
  if (typeof window === "undefined") return "buckets"
  try {
    const raw = localStorage.getItem(PREFERRED_INPUT_MODE_KEY)
    if (raw && VALID_INPUT_MODES.has(raw as ScoringInputMode)) {
      return raw as ScoringInputMode
    }
  } catch {
    // Ignore storage errors
  }
  return "buckets"
}

export function savePreferredInputMode(mode: ScoringInputMode): void {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(PREFERRED_INPUT_MODE_KEY, mode)
  } catch {
    // Ignore storage errors
  }
}

export function getThemeMode(): ThemeMode {
  if (typeof window === "undefined") return "light"
  try {
    const raw = localStorage.getItem(THEME_MODE_KEY)
    if (raw && VALID_THEMES.has(raw as ThemeMode)) {
      return raw as ThemeMode
    }
  } catch {
    // Ignore storage errors
  }
  return "light"
}

export function saveThemeMode(mode: ThemeMode): void {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(THEME_MODE_KEY, mode)
  } catch {
    // Ignore storage errors
  }
}
