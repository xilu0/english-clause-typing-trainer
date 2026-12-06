# Implementation Plan — Add Practice Summary

**Branch** — `main`

**Date** — 2026-12-06

**Spec** — [Add Practice Summary](spec.md)

**Input** — Feature specification in `specs/001-add-practice-summary/spec.md`

## Summary

Show focus minutes, completed chunks, and typing accuracy at the top center of Practice. Add current or most recent session values and cumulative totals to Learning Statistics. Use a focus clock that stops during breaks. Store both sets of counters in the existing local progress and backup snapshot.

## Technical Context

| Area | Choice |
| --- | --- |
| Language and tools | TypeScript 5.8, React 19, Vite 6, and Node.js 22.17 or later |
| Dependencies | Existing React, CSS, and browser APIs |
| Storage | Existing `clause-studio.v1` localStorage key and version 1 JSON backup |
| Testing | Existing Node test runner, production build, and manual browser checks |
| Target | Current desktop and mobile browser layouts |
| Project type | Client-side typing trainer |
| Performance | Update the displayed focus time at whole-minute boundaries. Apply only new deltas as part of existing input saves or timer checkpoints. |
| Constraints | Preserve typing and keyboard focus, keep stored metrics local, and support older saves. |
| Scope | Practice, Learning Statistics, and backup flows in the existing app |

## Constitution Check

**Before research** — The constitution file is an unfilled template. The repository guidelines provide the applicable rules for this feature. Keep model and saved progress in `src/model.ts`, browser event handling in `src/main.tsx`, and visual layout in `src/style.css`. Validate with `npm test` and `npm run build`.

**After design** — The design follows those file boundaries, reuses local progress and backup validation, and leaves curriculum IDs and chunk text intact. Use focused model tests for time accounting, chunk credit, and restore behavior. The [quickstart](quickstart.md) covers desktop and mobile practice and statistics.

## Project Structure

### Documentation (this feature)

```text
specs/001-add-practice-summary/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── contracts/
│   ├── practice-ui.md
│   └── progress-backup.md
└── quickstart.md
```

### Source Code (repository root)

```text
src/
├── main.tsx            # Practice and statistics views, browser timer and save events
├── model.ts            # Practice counters, chunk boundaries, and backup validation
└── style.css           # Responsive placement and quiet metric styling
tests/
└── model.test.ts       # Model and persistence regression tests
```

**Structure Decision** — Extend existing files. Keep clock arithmetic and counter updates testable without a browser. Keep event subscription and cleanup in the React app.

## Implementation Approach

1. Add the two saved metric sets and the draft's chunk high-water count. Normalize older snapshots in `parseBackup`. Use display helpers for whole minutes and rounded accuracy.
2. Update typing through the existing `type()` and `input()` flow. Build one next state per attempt from the latest state, including any focus time due, attempt or error, and chunk credit. Keep current strict, flow, recall, and audio behavior.
3. Wire the focus clock into sentence completion, exercise replacement, navigation, dialogs, window blur, document visibility, and pagehide. Save accrued time before replacing a draft. Cancel outstanding callbacks on pause, restore, and cleanup. Keep the draft object reference in focus-only saves so sentence auto-advance checks still work.
4. Add the practice summary to the page title area and the session and cumulative rows to Learning Statistics. Show the existing sentence duration after completion. Keep WPM on the sentence clock.
5. Validate with the [UI contract](contracts/practice-ui.md), [backup contract](contracts/progress-backup.md), and [quickstart](quickstart.md). Use the model tests for exact simulated timing and totals. Use the browser for event, layout, and keyboard checks.

The existing storage model uses one active writing tab. Simultaneous editing still has a last-writer limitation. Normal reload and restore use saved snapshots and a fresh in-memory session.
