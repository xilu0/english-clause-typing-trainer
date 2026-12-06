---
description: "Implementation tasks for Add Practice Summary"
---

# Tasks — Add Practice Summary

**Input** — [Specification](spec.md), [plan](plan.md), [research](research.md), [data model](data-model.md), [UI contract](contracts/practice-ui.md), [backup contract](contracts/progress-backup.md), and [quickstart](quickstart.md)

## Format

Each task has an ID and an exact file path. Story tasks use `[US1]` or `[US2]`. A `[P]` task can run alongside another task once its dependencies are complete.

## Path Conventions

Source and test paths are relative to the repository root. Links to design documents are relative to this task list.

## Phase 1 — Setup

- [X] T001 Confirm Node.js 22.17 or later, install locked dependencies with `npm ci` using `package-lock.json`, and run the baseline `npm test` and `npm run build` scripts in `package.json`.

## Phase 2 — Shared Foundation

- [X] T002 Add empty metrics, shared delta updates, and display formatting in `src/model.ts` for [`PracticeMetrics.focusMs`, `PracticeMetrics.chunks`, `PracticeMetrics.attempts`, and `PracticeMetrics.errors`](data-model.md#practice-metrics). Initialize [`TrackedProgress.latest` and `TrackedProgress.totals`](data-model.md#tracked-progress) in `initial()`. Add a shared chunk-end calculation and initialize [`Draft.reachedChunks`](data-model.md#exercise-attempt) in `freshDraft()`.
- [X] T003 Extend `parseBackup()` in `src/model.ts` to validate the [practice metrics](data-model.md#practice-metrics), [`TrackedProgress.latest` and `TrackedProgress.totals`](data-model.md#tracked-progress), and [`Draft.reachedChunks`](data-model.md#exercise-attempt). Normalize legacy snapshots and reject partial or invalid feature data under the [backup contract](contracts/progress-backup.md). Keep version 1 and the existing storage key.

## Phase 3 — User Story 1 · See progress while practicing (P1)

**Goal** — Show three quiet, readable values at the top center of Practice.

**Independent test** — In a new session, reach a chunk end and make a typing error. Check chunk count and accuracy before finishing the sentence. Cross a whole-minute boundary and confirm that typing keeps focus. Pause and confirm that time stays steady until the next qualifying input.

### Tests for User Story 1

- [X] T004 [US1] Add focused regression cases in `tests/model.test.ts` for the 59-to-60-second boundary, a delayed idle callback, repeated pause events, strict and flow errors at a chunk end, and backspace and reset credit. Use controlled timestamps for the timing cases.

### Implementation for User Story 1

- [X] T005 [P] [US1] Style `.practice-summary` in `src/style.css` for a centered desktop position and a wrapping row below the title and status at narrow widths. Use the placement and quiet styling in the [UI contract](contracts/practice-ui.md#practice).
- [X] T006 [US1] Extend `input()` in `src/model.ts` to apply attempt, error, and first-reached chunk deltas in the same state change. Update [`Draft.reachedChunks`](data-model.md#exercise-attempt) from accepted typed text and update [`TrackedProgress.latest` and `TrackedProgress.totals`](data-model.md#tracked-progress). Preserve strict and flow behavior, original errors after corrections, and existing completion scores.
- [X] T007 [US1] Implement the [page session and focus clock](data-model.md#page-session-and-focus-clock) using timestamp arithmetic in `src/model.ts` and browser events in `src/main.tsx`. Settle time before replacing or completing a draft, and on dialog opening, navigation to statistics, blur, hidden, pagehide, and idle. Schedule the earlier of the next minute boundary and idle deadline. Preserve draft identity on focus-only saves and clean up callbacks.
- [X] T008 [US1] Render `.practice-summary` in the Practice title area in `src/main.tsx` with the three values and zero-state labels from the [UI contract](contracts/practice-ui.md#practice). Keep the summary out of the tab order and live announcements. Show sentence duration after completion and keep WPM on the sentence clock.
- [X] T009 [US1] Run the desktop and narrow-screen practice checks in `specs/001-add-practice-summary/quickstart.md`. Verify focus, idle handling, chunk credit with highlighting off, session continuity through reset and review, and auto-advance.

## Phase 4 — User Story 2 · Review progress in Learning Statistics (P2)

**Goal** — Show the current or most recent session and the cumulative values, with reload and backup support.

**Independent test** — Compare session and cumulative values after two sessions. Reload before typing, then restore a saved backup. Check that statistics shows the saved values and that starting a new session adds only new practice.

### Tests for User Story 2

- [X] T010 [US2] Add the two-session aggregation and snapshot round-trip cases from `specs/001-add-practice-summary/quickstart.md` in `tests/model.test.ts`. Cover raw-duration and attempt-weighted rounding, reload without duplicate chunk credit, legacy defaults, and invalid or partial feature data.

### Implementation for User Story 2

- [X] T011 [P] [US2] Style `.practice-stats` and its two metric groups in `src/style.css` so the summary fits the existing statistics grid on desktop and mobile.
- [X] T012 [US2] Connect export and confirmed restore to the same progress snapshot in `src/main.tsx`. Cancel the old clock and reset the page session flag on restore. Verify the existing invalid-backup and local-save status paths still apply.
- [X] T013 [US2] Render `.practice-stats` in `src/main.tsx` using the labels and empty values from the [UI contract](contracts/practice-ui.md#learning-statistics). Display the current or latest session and totals from the shared raw counters. Keep module mastery and weak-word and weak-key review available.
- [X] T014 [US2] Run the statistics and backup checks in `specs/001-add-practice-summary/quickstart.md`. Check unfinished attempts, new-session totals, close and reload, older backups, replacement on restore, and retention after a rejected import.

## Phase 5 — Cross-Cutting Validation

- [X] T015 Run `npm test` and `npm run build` from `package.json` after both stories. Confirm that curriculum validation, TypeScript checks, and the production build pass.
- [ ] T016 Run the five-learner usability check in `specs/001-add-practice-summary/quickstart.md` when participants are available. Record the measured results against SC-001 in `specs/001-add-practice-summary/tasks.md` or leave this validation pending.

## Dependencies & Execution Order

- **Setup and foundation** — T001 → T002 → T003.
- **US1** — After T003, T004 and T005 can start together. T006 and T007 follow T004 in order. T008 follows T005 and T007. T009 validates the result.
- **US2** — The statistics and backup flow uses the saved counters and session lifecycle from US1. After T009, T010 and T011 can start together. T012 follows T010. T013 follows T011 and T012. T014 validates the result.
- **Final checks** — T015 follows T014. T016 can start once the practice summary is ready and participants are available.

### Parallel Example — User Story 1

Write the timing and chunk regression cases in `tests/model.test.ts` (T004) while another developer styles the summary in `src/style.css` (T005).

### Parallel Example — User Story 2

Write the aggregation and backup regression cases in `tests/model.test.ts` (T010) while another developer styles the statistics groups in `src/style.css` (T011).

## Implementation Strategy

Complete the foundation and US1 for the first demo. Confirm the learner can see the three values and keep typing. Add US2 for the full requested feature, including saved learning statistics, then run the final checks.

## Validation Status

T016 is pending because five learners were unavailable. Chrome checks used scripted input and controlled timing for both stories.
