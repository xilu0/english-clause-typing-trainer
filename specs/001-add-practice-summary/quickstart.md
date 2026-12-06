# Quickstart — Validate the Practice Summary

Run these checks after implementation. Use Node.js 22.17 or later and a browser with local storage. Start in a fresh browser profile, or export existing learning progress before testing restores.

From the project root, run:

```sh
npm ci
npm test
npm run build
npm run dev
```

Open the local URL printed by Vite. See the [UI contract](contracts/practice-ui.md) for labels and the [backup contract](contracts/progress-backup.md) for saved fields.

## Practice and focus

1. Open Practice and check the three zero-state values at the top. Start a sentence that has more than one chunk. Reach the end of the first chunk and confirm the count increases before the sentence is finished.
2. In strict mode, mistype the last character of a new chunk. Accuracy drops while the chunk count holds steady. Type the correct character to earn credit. Backspace and retype that character. The count stays steady and the original mistake still counts toward accuracy. In flow mode, check that an error which advances across the boundary earns the chunk once.
3. Reset the sentence and reach the same chunk again. It earns another credit in the same session. Advance a sentence, change modules, then start a review. Existing session metrics carry forward. Turn off chunk highlighting and verify that credit still accrues.
4. In strict mode, stay in an unfinished sentence and make a typing attempt every 15 seconds. The summary advances once at each whole minute through three minutes. After the third minute, finish the sentence and check that its final duration appears. Verify that typing and keyboard shortcuts work throughout.
5. Pause during an exercise by opening Settings, opening Learning Statistics, or switching browser tabs. Wait more than a minute for each case. On return, the summary stays at the paused value until you type. For the idle case, leave Practice visible for more than 60 seconds after the last input. Check that time stops after the 60-second allowance.
6. Repeat the placement and keyboard checks at a narrow mobile viewport. The complete summary should remain readable above the exercise.
7. For the usability check, ask five learners to find and read the three values. Record whether each learner succeeds within five seconds. After a short practice round, ask whether the display was easy to ignore while typing. Both checks pass when at least four learners meet each target.

## Statistics and backups

1. Open `学习统计` after making some attempts in an unfinished sentence. Check the current session and cumulative values. Confirm that unfinished attempts count toward summary accuracy and that module mastery still reflects completed sentences.
2. Reload while an exercise has a credited chunk. Open statistics before typing and compare the latest session and totals with their saved values. Return to Practice and retype the existing chunk after backspacing over its end. The new session records the typing attempts and the cumulative chunk count stays steady. Reach a new chunk and confirm it adds one credit.
3. Start some practice after the reload. Check that statistics shows the new session and that cumulative values include both sessions. Close the tab, open the app again, and verify that the session and cumulative values remain available.
4. In Settings, export a backup. Add more practice, then restore the backup. Check that the saved figures replace the later values. Restore a version 1 backup from before the feature and check that the original learning progress remains available and the new totals start empty.
5. Import a copy with an invalid feature count, such as errors greater than attempts. Verify that the app reports an invalid backup and retains current progress.

## Exact model checks

Use controlled timestamps in the model tests to verify the 59-to-60-second boundary, the idle cap, and repeated pause events. For aggregation, use sessions of 40 and 30 seconds with two and three chunks and 9 of 10 and 50 of 50 correct attempts. The combined result is one minute, five chunks, and 98% accuracy. Verify the result and the latest session after a saved snapshot round trip. The browser checks cover the corresponding reload and restore flows.
