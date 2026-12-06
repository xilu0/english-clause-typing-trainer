# Practice and Learning Statistics UI Contract

## Practice

Place this summary in the center of the title area above the exercise. On narrow screens, place it on a centered row beneath the title and status. Let the items wrap as needed.

| Measure | Initial display | Update rule |
| --- | --- | --- |
| Session focus | `本次专注 0 分钟` | At each recorded whole-minute boundary |
| Session chunks | `完成 0 个意群` | When typing first reaches a new chunk end in the attempt |
| Session accuracy | `准确率 —` | After character attempts, for example `准确率 95%` |

Use quiet text styling with no animation or per-update screen-reader announcement. The text is available through ordinary document navigation and stays out of the tab order. Typing, auto-advance, and shortcuts keep their current focus behavior. The sentence duration `本轮用时` shows its final value once the sentence is complete. The existing WPM metric continues to update while typing.

## Learning Statistics

Show a practice summary with two clearly labeled groups. Use `本次练习` after typing in the current session and `最近一次练习` for the saved session before the next starts. Use `累计练习` for all tracked practice. Each group shows focus minutes, completed chunks, and accuracy. Empty history shows zero minutes, zero chunks, and a dash for accuracy.

Opening statistics settles and pauses practice time. Returning to Practice preserves the current session during the same page visit. Keep module mastery and weak-word and weak-key review available.
