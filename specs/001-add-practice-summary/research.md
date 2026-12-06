# Research — Add Practice Summary

## Focus clock and sentence timer

**Decision** — Keep the existing sentence clock for WPM and final sentence duration. Use a separate in-memory focus clock with a monotonic timestamp. Settle new focus time on typing, display checkpoints, and pause events. Cap each running span at 60 seconds after its last typing input. Schedule the next callback at the earlier of the idle deadline and the next whole-minute boundary.

**Rationale** — The sentence clock tracks a draft and resets when a draft changes. The focus clock spans exercises and excludes gaps after sentence completion. A monotonic clock handles wall-clock changes. Timestamp math caps accrual even when the browser delays a callback. Handle the hidden transition first and use pagehide as a fallback for navigation. The same document can return from browser history with its session paused. [Monotonic clock](https://developer.mozilla.org/en-US/docs/Web/API/Performance/now) · [Visibility changes](https://developer.mozilla.org/en-US/docs/Web/API/Document/visibilitychange_event) · [Pagehide and browser history](https://developer.mozilla.org/en-US/docs/Web/API/Window/pagehide_event)

**Alternatives considered** — Summing draft durations would include idle time and miss some skipped or reset practice. A per-second display would add movement. Flushing solely on page exit would depend on callbacks that can be skipped when a mobile browser closes. [Pagehide delivery](https://developer.mozilla.org/en-US/docs/Web/API/Window/pagehide_event)

## Session and cumulative totals

**Decision** — Store the latest session and cumulative counters in one existing progress snapshot. Apply each time, attempt, error, and chunk delta to both exactly once. Use a page-local flag to start a new session on the first character attempt after a fresh load or confirmed restore.

**Rationale** — Statistics can show the last session immediately after reload. Keeping raw durations and attempt counts lets each view round at display time. Writing these fields together with the draft keeps chunk credit and counts in the same snapshot.

**Alternatives considered** — A session list adds history and storage growth. Averaging per-session percentages gives a short session the same weight as a long one. Summing displayed whole minutes drops every sub-minute remainder.

## Chunk completion

**Decision** — Count a chunk when the accepted draft reaches the last character of its phrase, before the separator. Store the highest count reached by this draft. On legacy import, initialize that baseline from the current typed text and start the tracked totals empty.

**Rationale** — The curriculum joins chunk phrases with a single space. The existing input function determines whether a character advances the draft in strict and flow modes. A stored high-water count, meaning the most chunks reached in this attempt, prevents retyping or reload from adding duplicate credit. Legacy text provides a baseline for the currently visible progress. Retyping a chunk erased before the feature was installed can earn credit as newly tracked practice.

**Alternatives considered** — The existing `attemptedTo` can advance on a rejected key in strict mode. Counting chunks only at sentence completion would omit credit for skipped and unfinished sentences.

## Backup compatibility and write ownership

**Decision** — Extend the current version 1 JSON snapshot, storage key, and `parseBackup` entry point. Default absent feature data and validate it when present. Confirmed restore replaces the saved values and clears the in-memory clock and session flag.

**Rationale** — Old backups already have enough data to restore draft text and existing scores. The app can accept those backups and begin tracking new practice. The existing save function writes a complete snapshot for a single active tab. Focus checkpoints use that same function and the latest in-memory state.

**Alternatives considered** — A second storage key or a separate write path could split credit from the draft. Cross-tab merging would require a new policy for conflicting drafts and backup restores. Simultaneous editing continues to have the existing last-writer limitation.
