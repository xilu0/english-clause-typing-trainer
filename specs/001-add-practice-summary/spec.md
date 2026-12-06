# Feature Specification — Add Practice Summary

**Feature Branch** — Current branch (`main`)

**Created** — 2026-12-06

**Status** — Draft

**Input** — Add focus time, completed chunks, and accuracy to the top of the practice page and to Learning Statistics.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See progress while practicing (Priority: P1)

As a learner, I want a short summary at the top of the practice page so I can see what I have done and keep typing.

**Why this priority** — Learners can see progress at a glance while staying focused on the exercise.

**Independent Test** — Start a fresh session. Type across two chunks, make one error, and keep practicing past the first minute. Check the three values and continue typing without interacting with the summary.

**Acceptance Scenarios**

1. **Given** a fresh session, **when** the practice page opens, **then** the top center shows `本次专注 0 分钟`, `完成 0 个意群`, and `准确率 —`.
2. **Given** two chunks in one sentence, **when** the learner reaches the end of the first chunk and has made 19 correct attempts out of 20, **then** the summary shows one completed chunk and 95% accuracy while the sentence is still open.
3. **Given** 59 seconds of focus, **when** focus reaches 60 seconds, **then** the summary changes from zero to one minute without moving typing focus. The existing sentence timer shows its final duration after the sentence ends.
4. **Given** that the learner opens a dialog, leaves the foreground practice page, finishes a sentence, or reaches the idle limit, **when** they wait and return, **then** focus time stays paused until they type again.
5. **Given** one credited chunk, **when** the learner backspaces and retypes it, **then** the count stays at one. When they reset and reach the same chunk again, the count increases to two in the same session.
6. **Given** a session with recorded practice, **when** the learner advances to the next sentence, changes modules, or starts review, **then** the summary carries the session values forward. Hiding chunk highlighting has no effect on earned credit.

---

### User Story 2 - Review progress in Learning Statistics (Priority: P2)

As a learner, I want to see the same three measures in Learning Statistics so I can review this session and see how my practice adds up over time.

**Why this priority** — A learner can see the value of short sessions after practice.

**Independent Test** — Practice in two sessions and compare the session and cumulative figures in Learning Statistics. Reload the app and check that saved figures are still available.

**Acceptance Scenarios**

1. **Given** a tracked session, **when** the learner opens `学习统计`, **then** it shows all three session values as they stood on leaving practice, plus the cumulative focus time, chunk count, and accuracy.
2. **Given** one session with 40 seconds, two chunks, and 9 correct attempts out of 10, and another with 30 seconds, three chunks, and 50 correct attempts out of 50, **when** the learner opens statistics, **then** cumulative figures show one minute, five chunks, and 98% accuracy.
3. **Given** saved practice, **when** the learner reloads the app and opens statistics before typing again, **then** statistics shows the most recent tracked session and the cumulative measures. After the first new typing attempt, the session figures cover the new session and cumulative figures include both sessions without duplicate credit.
4. **Given** a backup that includes tracked practice, **when** the learner restores it, **then** the same saved measures appear under Learning Statistics. An older backup still restores the original progress and starts the new measures with an empty history.
5. **Given** a completed sentence and an unfinished sentence, **when** the learner opens Learning Statistics, **then** practice accuracy includes attempts from both sentences and module mastery still uses its existing completed-sentence rules.

### Edge Cases

- A partial chunk earns credit when the learner first reaches its end. Backspacing and retyping within the same exercise attempt keeps the count steady for that chunk.
- Resetting or skipping an exercise keeps credit already earned. An intentional new exercise attempt can earn credit for the same chunk again.
- If a saved exercise resumes after reload, chunks already credited for that attempt keep their original credit. Newly reached chunks count toward the new session.
- Correcting a mistake keeps the original attempt and error in accuracy. An idle break stops focus accrual after 60 seconds have passed since the learner's last typing input.
- If the learner has never tracked any practice, statistics shows zero minutes, zero chunks, and a dash for accuracy.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** — The practice page MUST use the top-center space for a compact summary of current focus minutes, completed chunks, and typing accuracy. The summary MUST leave keyboard focus in the exercise, require zero extra actions, and use a quiet, non-animated display.
- **FR-002** — The summary MUST display whole completed minutes and update its time value only at a whole-minute boundary during practice. The existing per-sentence duration MUST appear when the sentence is complete.
- **FR-003** — Focus time MUST begin with the first typing attempt and accrue while the learner is on the active practice screen. Accrual MUST pause when the sentence ends, a dialog opens, the learner leaves practice, the page loses focus or becomes hidden, or 60 seconds pass without typing input. The next typing attempt on the active practice screen MUST resume accrual.
- **FR-004** — The session MUST start on the first typing attempt after opening or reloading the app. Next Sentence, exercise reset, module changes, and review practice MUST keep the same session. Visiting statistics or opening a dialog MUST pause the session timer while retaining its values.
- **FR-005** — The app MUST add one completed chunk the first time the learner reaches the end of a curriculum chunk in an exercise attempt, even before finishing the sentence. It MUST follow the selected error mode for typing progress and apply the same rule when chunk highlighting is off.
- **FR-006** — Session accuracy MUST be correct character attempts divided by all character attempts, shown as a whole percentage rounded to the nearest integer. It MUST include attempts in unfinished exercises and keep errors after corrections. Before the first attempt, accuracy MUST display a dash.
- **FR-007** — Learning Statistics MUST show the current session or, before any typing in a new session, the most recent saved session. It MUST also show cumulative focus minutes, completed chunks, and typing accuracy. Cumulative time MUST use the sum of recorded durations before converting to whole minutes. Cumulative accuracy MUST use the total correct attempts divided by the total attempts before rounding. Module mastery MUST continue to show its existing figures.
- **FR-008** — The new measures MUST survive reload and closing the page through the app's existing local progress and backup flows. Restoring a backup MUST replace the new measures with the backup's saved values. Older progress and backups MUST keep their existing figures and start the new measures from the first newly tracked practice.

### Key Entities *(include if feature involves data)*

- **Practice session** — Practice after opening the app, with focus duration, completed chunks, and counts of correct and total character attempts.
- **Exercise attempt** — One pass through a sentence, with credit for each chunk whose end the learner has reached at least once.
- **Learning statistics** — The current or most recent saved session and the cumulative values for tracked practice.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** — In a usability check, at least 4 of 5 learners can find and read all three values within five seconds. At least 4 of 5 describe the display as easy to ignore while typing.
- **SC-002** — Over three recorded focus minutes, the displayed time advances exactly three times. Typing requires zero clicks on the summary, and the summary never takes keyboard focus.
- **SC-003** — In the defined tests for navigation, hidden pages, dialogs, and idle breaks, the paused interval adds zero focus time.
- **SC-004** — In the two-session test, all three cumulative measures match the expected results before reload, after reload, and after restoring a backup of that state.

## Assumptions

- Learners see the summary on the practice page by default. The feature covers the summary and Learning Statistics. Timer settings, weekly totals, streaks, and a separate results screen are outside this scope.
- A focus minute measures active practice, with up to 60 seconds allowed between inputs for reading and thinking. A sub-minute session displays zero minutes and contributes its recorded duration to cumulative time.
- A completed chunk measures typing progress through a curriculum chunk. Accuracy separately reflects typing errors.
- Learning Statistics uses the same device-local progress and backup controls as the existing app.
