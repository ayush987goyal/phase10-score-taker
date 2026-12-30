# Phase 10 & Phase 10 Flip! Score Taker

A zero-login, offline-ready mobile PWA for tracking phases and scoring hands in **Phase 10** and **Phase 10 Flip!** — with zero mental math.

## Features

- **Dual Edition Support (Official Mattel Rules):**
  - **Phase 10 (Classic):** Official 10 phases + scoring (`1–9 = 5`, `10–12 = 10`, `Skip = 15`, `Wild = 25`).
  - **Phase 10 Flip! (HYN12):** Official 10 color-run phases + double-sided scoring (`1–9 = 5`, `10–12 = 10`, `★ Star = 20`).
- **Zero-Math Card Calculator (3 Switchable Input Modes):**
  - **Quick Tap:** Big thumb-friendly bucketed card buttons (`1–9`, `10–12`, `Skip`/`Wild` or `★ Star`) with live formula breakdown.
  - **1–12 Pad:** Tap individual cards left in hand with one-tap chip removal & undo.
  - **Manual:** Direct numeric input with `+5 / +10 / +25 / +50` helpers.
- **Smart Round Flow:** Tap who went out first (`0 pts`, `Phase ✓` auto-filled), then score remaining players with non-blocking sanity hints.
- **Always-Visible Phase Guide:** Each player's live card shows their current phase requirement and 10-phase progress bar, plus a full visual **All 10 Phases** reference modal with colored card examples.
- **Full Edit & Undo:** Edit any previous round or undo the latest round with automatic deterministic recalculation of phases and totals.
- **Official Tiebreakers & Recap:** Handles multi-player Phase 10 finishes (lowest score wins, plus official Phase 10 replay tiebreaker if still tied), progression chart, and one-tap shareable summary.
- **Offline PWA & Persistence:** Auto-saves active games (including mid-round drafts) and recent player rosters in `localStorage`, paired with a Network-First service worker.

## Local Development

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

```bash
pnpm build
```
