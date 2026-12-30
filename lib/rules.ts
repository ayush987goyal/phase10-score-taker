import type { CardBucketKey, CardToken, GameVariant } from "@/types/game"

export interface CardExampleChip {
  label: string
  color: "red" | "blue" | "green" | "amber" | "wild"
}

export interface PhaseDefinition {
  number: number
  title: string
  shortTitle: string
  cardsNeeded: number
  description: string
  exampleGroups: CardExampleChip[][]
}

export interface CardBucketDefinition {
  key: CardBucketKey
  label: string
  sublabel: string
  points: number
  accent: "slate" | "blue" | "amber" | "rose" | "teal"
}

export interface VariantConfig {
  id: GameVariant
  name: string
  shortName: string
  tagline: string
  scoringSummary: string
  scoringNote: string
  phases: PhaseDefinition[]
  buckets: CardBucketDefinition[]
  specialCardTokens: CardToken[]
}

export const CLASSIC_PHASES: PhaseDefinition[] = [
  {
    number: 1,
    title: "2 sets of 3",
    shortTitle: "2 sets of 3",
    cardsNeeded: 6,
    description: "Three cards of one number + three cards of another (any colors).",
    exampleGroups: [
      [
        { label: "4", color: "red" },
        { label: "4", color: "blue" },
        { label: "4", color: "green" },
      ],
      [
        { label: "9", color: "amber" },
        { label: "9", color: "red" },
        { label: "9", color: "blue" },
      ],
    ],
  },
  {
    number: 2,
    title: "1 set of 3 + 1 run of 4",
    shortTitle: "Set of 3 + Run of 4",
    cardsNeeded: 7,
    description: "Three of the same number + four consecutive numbers (any colors).",
    exampleGroups: [
      [
        { label: "7", color: "red" },
        { label: "7", color: "green" },
        { label: "7", color: "amber" },
      ],
      [
        { label: "3", color: "blue" },
        { label: "4", color: "red" },
        { label: "5", color: "green" },
        { label: "6", color: "amber" },
      ],
    ],
  },
  {
    number: 3,
    title: "1 set of 4 + 1 run of 4",
    shortTitle: "Set of 4 + Run of 4",
    cardsNeeded: 8,
    description: "Four of the same number + four consecutive numbers (any colors).",
    exampleGroups: [
      [
        { label: "10", color: "red" },
        { label: "10", color: "blue" },
        { label: "10", color: "green" },
        { label: "10", color: "amber" },
      ],
      [
        { label: "2", color: "green" },
        { label: "3", color: "red" },
        { label: "4", color: "blue" },
        { label: "5", color: "amber" },
      ],
    ],
  },
  {
    number: 4,
    title: "1 run of 7",
    shortTitle: "Run of 7",
    cardsNeeded: 7,
    description: "Seven consecutive numbers in any mix of colors.",
    exampleGroups: [
      [
        { label: "3", color: "red" },
        { label: "4", color: "blue" },
        { label: "5", color: "green" },
        { label: "6", color: "amber" },
        { label: "7", color: "red" },
        { label: "8", color: "blue" },
        { label: "9", color: "green" },
      ],
    ],
  },
  {
    number: 5,
    title: "1 run of 8",
    shortTitle: "Run of 8",
    cardsNeeded: 8,
    description: "Eight consecutive numbers in any mix of colors.",
    exampleGroups: [
      [
        { label: "4", color: "blue" },
        { label: "5", color: "red" },
        { label: "6", color: "green" },
        { label: "7", color: "amber" },
        { label: "8", color: "blue" },
        { label: "9", color: "red" },
        { label: "10", color: "green" },
        { label: "11", color: "amber" },
      ],
    ],
  },
  {
    number: 6,
    title: "1 run of 9",
    shortTitle: "Run of 9",
    cardsNeeded: 9,
    description: "Nine consecutive numbers in any mix of colors.",
    exampleGroups: [
      [
        { label: "2", color: "red" },
        { label: "3", color: "amber" },
        { label: "4", color: "blue" },
        { label: "5", color: "green" },
        { label: "W", color: "wild" },
        { label: "7", color: "red" },
        { label: "8", color: "blue" },
        { label: "9", color: "green" },
        { label: "10", color: "amber" },
      ],
    ],
  },
  {
    number: 7,
    title: "2 sets of 4",
    shortTitle: "2 sets of 4",
    cardsNeeded: 8,
    description: "Four cards of one number + four cards of another.",
    exampleGroups: [
      [
        { label: "2", color: "red" },
        { label: "2", color: "blue" },
        { label: "2", color: "green" },
        { label: "2", color: "amber" },
      ],
      [
        { label: "8", color: "red" },
        { label: "8", color: "blue" },
        { label: "8", color: "green" },
        { label: "W", color: "wild" },
      ],
    ],
  },
  {
    number: 8,
    title: "7 cards of 1 color",
    shortTitle: "7 of 1 color",
    cardsNeeded: 7,
    description: "Seven cards sharing the same color; numbers don't need to be in order.",
    exampleGroups: [
      [
        { label: "1", color: "green" },
        { label: "3", color: "green" },
        { label: "4", color: "green" },
        { label: "7", color: "green" },
        { label: "8", color: "green" },
        { label: "11", color: "green" },
        { label: "12", color: "green" },
      ],
    ],
  },
  {
    number: 9,
    title: "1 set of 5 + 1 set of 2",
    shortTitle: "Set of 5 + Set of 2",
    cardsNeeded: 7,
    description: "Five cards of one number + a pair of another.",
    exampleGroups: [
      [
        { label: "6", color: "red" },
        { label: "6", color: "blue" },
        { label: "6", color: "green" },
        { label: "6", color: "amber" },
        { label: "6", color: "red" },
      ],
      [
        { label: "12", color: "blue" },
        { label: "12", color: "amber" },
      ],
    ],
  },
  {
    number: 10,
    title: "1 set of 5 + 1 set of 3",
    shortTitle: "Set of 5 + Set of 3",
    cardsNeeded: 8,
    description: "Five cards of one number + three cards of another.",
    exampleGroups: [
      [
        { label: "5", color: "red" },
        { label: "5", color: "blue" },
        { label: "5", color: "green" },
        { label: "5", color: "amber" },
        { label: "W", color: "wild" },
      ],
      [
        { label: "1", color: "green" },
        { label: "1", color: "red" },
        { label: "1", color: "blue" },
      ],
    ],
  },
]

// Official Mattel Phase 10 Flip! (HYN12) 10 Phases
export const FLIP_PHASES: PhaseDefinition[] = [
  {
    number: 1,
    title: "2 color runs of 2",
    shortTitle: "2 color runs of 2",
    cardsNeeded: 4,
    description: "Two same-color consecutive pairs (Wild Side cards count as any color).",
    exampleGroups: [
      [
        { label: "3", color: "red" },
        { label: "4", color: "red" },
      ],
      [
        { label: "8", color: "blue" },
        { label: "9", color: "blue" },
      ],
    ],
  },
  {
    number: 2,
    title: "1 color run of 2 + 1 set of 2",
    shortTitle: "Color run of 2 + Set of 2",
    cardsNeeded: 4,
    description: "Two consecutive cards of one color + a pair of any colors.",
    exampleGroups: [
      [
        { label: "5", color: "green" },
        { label: "6", color: "green" },
      ],
      [
        { label: "11", color: "red" },
        { label: "11", color: "blue" },
      ],
    ],
  },
  {
    number: 3,
    title: "1 color run of 2 + 1 set of 3",
    shortTitle: "Color run of 2 + Set of 3",
    cardsNeeded: 5,
    description: "Two consecutive cards of one color + three of the same number.",
    exampleGroups: [
      [
        { label: "2", color: "amber" },
        { label: "3", color: "amber" },
      ],
      [
        { label: "7", color: "red" },
        { label: "7", color: "blue" },
        { label: "7", color: "green" },
      ],
    ],
  },
  {
    number: 4,
    title: "1 color run of 3 + 1 set of 2",
    shortTitle: "Color run of 3 + Set of 2",
    cardsNeeded: 5,
    description: "Three consecutive cards of one color + a pair of any colors.",
    exampleGroups: [
      [
        { label: "4", color: "red" },
        { label: "5", color: "red" },
        { label: "6", color: "red" },
      ],
      [
        { label: "9", color: "green" },
        { label: "9", color: "blue" },
      ],
    ],
  },
  {
    number: 5,
    title: "1 color run of 4 + 1 set of 2",
    shortTitle: "Color run of 4 + Set of 2",
    cardsNeeded: 6,
    description: "Four consecutive cards of one color + a pair of any colors.",
    exampleGroups: [
      [
        { label: "6", color: "blue" },
        { label: "7", color: "blue" },
        { label: "8", color: "blue" },
        { label: "9", color: "blue" },
      ],
      [
        { label: "2", color: "red" },
        { label: "2", color: "amber" },
      ],
    ],
  },
  {
    number: 6,
    title: "2 color runs of 3",
    shortTitle: "2 color runs of 3",
    cardsNeeded: 6,
    description: "Two separate same-color runs of three consecutive numbers.",
    exampleGroups: [
      [
        { label: "1", color: "red" },
        { label: "2", color: "red" },
        { label: "3", color: "red" },
      ],
      [
        { label: "7", color: "green" },
        { label: "8", color: "green" },
        { label: "9", color: "green" },
      ],
    ],
  },
  {
    number: 7,
    title: "1 color run of 3 + 1 set of 3",
    shortTitle: "Color run of 3 + Set of 3",
    cardsNeeded: 6,
    description: "Three consecutive cards of one color + three of the same number.",
    exampleGroups: [
      [
        { label: "9", color: "amber" },
        { label: "10", color: "amber" },
        { label: "11", color: "amber" },
      ],
      [
        { label: "4", color: "red" },
        { label: "4", color: "blue" },
        { label: "4", color: "green" },
      ],
    ],
  },
  {
    number: 8,
    title: "1 color run of 5 + 1 set of 2",
    shortTitle: "Color run of 5 + Set of 2",
    cardsNeeded: 7,
    description: "Five consecutive cards of one color + a pair of any colors.",
    exampleGroups: [
      [
        { label: "5", color: "green" },
        { label: "6", color: "green" },
        { label: "7", color: "green" },
        { label: "8", color: "green" },
        { label: "9", color: "green" },
      ],
      [
        { label: "3", color: "red" },
        { label: "3", color: "blue" },
      ],
    ],
  },
  {
    number: 9,
    title: "1 color run of 2 + 1 set of 4",
    shortTitle: "Color run of 2 + Set of 4",
    cardsNeeded: 6,
    description: "Two consecutive cards of one color + four of the same number.",
    exampleGroups: [
      [
        { label: "10", color: "blue" },
        { label: "11", color: "blue" },
      ],
      [
        { label: "6", color: "red" },
        { label: "6", color: "green" },
        { label: "6", color: "amber" },
        { label: "★", color: "wild" },
      ],
    ],
  },
  {
    number: 10,
    title: "1 color run of 3 + 2 sets of 2",
    shortTitle: "Color run of 3 + 2 Sets of 2",
    cardsNeeded: 7,
    description: "Three consecutive cards of one color + two pairs of any colors.",
    exampleGroups: [
      [
        { label: "7", color: "red" },
        { label: "8", color: "red" },
        { label: "9", color: "red" },
      ],
      [
        { label: "2", color: "blue" },
        { label: "2", color: "green" },
      ],
      [
        { label: "12", color: "amber" },
        { label: "12", color: "blue" },
      ],
    ],
  },
]

export const VARIANT_CONFIGS: Record<GameVariant, VariantConfig> = {
  classic: {
    id: "classic",
    name: "Phase 10",
    shortName: "Classic",
    tagline: "Original 10 Phases · Skip & Wild cards",
    scoringSummary: "1–9 = 5 · 10–12 = 10 · Skip = 15 · Wild = 25",
    scoringNote: "Count only cards remaining in hand when the round ends.",
    phases: CLASSIC_PHASES,
    buckets: [
      { key: "low", label: "1–9", sublabel: "Number card", points: 5, accent: "slate" },
      { key: "high", label: "10–12", sublabel: "High card", points: 10, accent: "blue" },
      { key: "skip", label: "Skip", sublabel: "Action card", points: 15, accent: "amber" },
      { key: "wild", label: "Wild", sublabel: "Any # / color", points: 25, accent: "rose" },
    ],
    specialCardTokens: ["skip", "wild"],
  },
  flip: {
    id: "flip",
    name: "Phase 10 Flip!",
    shortName: "Flip!",
    tagline: "Double-sided deck · Color runs & Star wilds",
    scoringSummary: "1–9 = 5 · 10–12 = 10 · ★ Star = 20",
    scoringNote: "Score only the active side currently facing you (Color or Wild Side).",
    phases: FLIP_PHASES,
    buckets: [
      { key: "low", label: "1–9", sublabel: "Number", points: 5, accent: "slate" },
      { key: "high", label: "10–12", sublabel: "High", points: 10, accent: "teal" },
      { key: "star", label: "★ Star", sublabel: "Wild", points: 20, accent: "amber" },
    ],
    specialCardTokens: ["star"],
  },
}

export const NUMBER_CARD_TOKENS: CardToken[] = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"]

export function getPhaseDefinition(variant: GameVariant, phaseNumber: number): PhaseDefinition {
  const phases = VARIANT_CONFIGS[variant].phases
  const clamped = Math.min(phases.length, Math.max(1, phaseNumber))
  return phases[clamped - 1]
}

export function getCardTokenPoints(token: CardToken): number {
  if (token === "skip") return 15
  if (token === "wild") return 25
  if (token === "star") return 20
  const num = Number.parseInt(token, 10)
  return num >= 10 ? 10 : 5
}

export function getCardTokenLabel(token: CardToken): string {
  if (token === "skip") return "Skip"
  if (token === "wild") return "Wild"
  if (token === "star") return "★ Star"
  return token
}

export function getBucketPoints(key: CardBucketKey): number {
  switch (key) {
    case "low":
      return 5
    case "high":
      return 10
    case "skip":
      return 15
    case "star":
      return 20
    case "wild":
      return 25
  }
}
