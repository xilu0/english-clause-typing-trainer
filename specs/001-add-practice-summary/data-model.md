# Data Model — Add Practice Summary

## Practice metrics

Both metric sets use the same fields.

| Field | Meaning |
| --- | --- |
| `focusMs` | Recorded focus time in whole milliseconds |
| `chunks` | Completed chunk credits |
| `attempts` | All accepted printable character attempts, including strict-mode errors |
| `errors` | Attempts that differ from the expected character |

All four values are nonnegative safe integers. Errors cannot exceed attempts. Display minutes with `floor(focusMs / 60000)`. Display accuracy as the nearest whole percentage of correct attempts, with a dash when attempts are zero. Use raw counts before rounding so unfinished sentences and short sessions still contribute.

## Tracked progress

Add a `practice` object to the version 1 snapshot.

| Field | Meaning |
| --- | --- |
| `latest` | Current or most recent tracked session. Starts as `null`. |
| `totals` | All tracked activity, including `latest`. Starts with four zero counters. |

Each event contributes its new delta to both fields once. A new session replaces `latest` with empty counters before applying its first attempt. Cumulative values stay in place. Validation and normalization follow the [backup contract](contracts/progress-backup.md).

## Exercise attempt

Add `reachedChunks` to the saved draft. This is the highest number of chunk ends reached within that attempt. Find each end from the cumulative phrase lengths and the single spaces joining the phrases. Use the length of the result from `input()` to decide whether the draft reached a new boundary. A strict-mode error adds an attempt and an error, and leaves progress at the previous boundary. Flow mode can reach a boundary while recording an error.

Keep `reachedChunks` on backspace and reload. Start at zero for a new draft after reset, skip, module change, or mode change. Keep credit already recorded in `practice`.

## Page session and focus clock

A page-local flag records whether this page has started a new session. Practice uses zero values before the first character attempt. Statistics can show the saved `latest` immediately. A confirmed backup restore resets the flag, as does a fresh load.

While running, the focus clock keeps the timestamp through which time has been saved and the timestamp of the last typing input. Read both from the same monotonic clock in integer milliseconds. Settle only the span from the saved-through timestamp to the earlier of the current timestamp and the idle deadline. Advance the saved-through timestamp with the delta. A checkpoint alone leaves the idle deadline in place.

| Event | Effect |
| --- | --- |
| First character attempt after load or restore | Start a new session and start the clock. |
| Further character attempt while active | Settle any time due and move the idle deadline. |
| Backspace that edits the current draft or clears an error | Refresh or resume the clock within a started session. Character counts stay the same. |
| Whole-minute boundary | Settle the elapsed delta and display the next whole minute. |
| Idle deadline, completed or replaced draft, dialog, stats, blur, hidden, or pagehide | Settle through the earlier of the event time and the idle deadline. Stop the clock. |
| Return to Practice or regain focus | Keep the saved session and resume timing on the next qualifying input. |
| Confirmed restore | Replace saved state and discard the prior runtime clock. |

Pause events may arrive together. Clearing the running clock after settlement makes later pause events harmless. A late callback must calculate its delta from timestamps. Only the eligible span through the idle deadline counts.
