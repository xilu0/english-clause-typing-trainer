# Local Progress and Backup Contract

Keep the existing `clause-studio.v1` localStorage key, backup export and import controls, and JSON version `1`.

| JSON field | Current save | Older save |
| --- | --- | --- |
| `practice.latest` | Latest session metrics or `null` | Starts at `null` |
| `practice.totals` | Cumulative metrics | Starts with zero values |
| `draft.reachedChunks` | Number of chunk ends already reached in the draft | Derived from the current typed length and curriculum boundaries |

A metrics object uses `focusMs`, `chunks`, `attempts`, and `errors`. Validate integers and error counts as described in the [data model](../data-model.md). The latest metrics must fit within the totals. The totals minus the latest must also describe valid counters, including an error count that fits within its attempt count. When the latest is null, the totals are empty. Validate the draft marker against the number of chunks reached by the current typed text and the maximum that could have been reached in that attempt, bounded by the chunk count and `attemptedTo`.

Accept a legacy snapshot with both new areas absent. When feature data is present, validate the full extension. Invalid or partial feature data follows the existing invalid-backup flow. When a valid backup is confirmed, the draft, settings, and statistics are replaced together. The next character attempt begins a fresh session. Existing save failures use the app's local save status.
