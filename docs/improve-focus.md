# Clause Studio — Improve focus and learning efficiency

## 1. Summary

My main recommendation is to build a practice loop that connects typing, recall, and spaced review.

Clause Studio already makes it easy to start practicing. The next step is to help learners stay mentally active and remember more tomorrow.

I reviewed the current code, curriculum, product documentation, and learning research.

I found three main opportunities.

- Learners can keep typing while paying little attention to meaning.
- Learners must decide when to increase difficulty or review.
- Current statistics measure typing activity better than long-term learning.

## 2. Research and current product gaps

| Area | Current design | Opportunity |
|---|---|---|
| Attention | Continuous sentence typing | Introduce short recall challenges |
| Difficulty | Manual switching between 跟打 and 回忆 | Adjust difficulty automatically |
| Memory | Review based on typing errors | Add spaced review |
| Feedback | WPM, accuracy, time and chunks | Show what learners remember |
| Motivation | Overall curriculum progress | Give each session a small goal |
| Distraction | Multiple visible panels and metrics | Offer a simpler focus view |

### What research suggests

Active recall improves memory. A study using foreign-language vocabulary found that repeated retrieval improved long-term retention. Repeated study alone had much less benefit. Karpicke & Roediger, 2008

Spacing improves language learning. A meta-analysis found a medium-to-large benefit from spaced practice. Longer intervals also helped delayed recall. Kim & Webb, 2022

Short tests can reduce mind wandering. Researchers found that adding memory tests during online lectures improved attention and learning. This is promising for Clause Studio, although typing practice needs its own testing. Szpunar et al., 2013

Difficulty affects attention. Tasks that demand too little or too much attention can cause boredom. Westgate & Wilson, 2018

## 3. Recommended improvements

| Priority | Feature | Expected benefit | Effort |
|---|---|---|---|
| P0 | Mixed practice · 智能混合练习 | Very high | Medium |
| P0 | Spaced review · 间隔复习 | Very high | Medium |
| P0 | Short practice rounds · 短轮次练习 | High | Low |
| P1 | Progressive recall · 渐进式回忆 | High | Medium |
| P1 | Focus view · 专注模式 | Medium | Low |
| P1 | Learning statistics · 学习效果统计 | High | Medium |
| P2 | Transfer practice · 迁移练习 | High | High |
| P2 | Adaptive breaks · 智能休息提醒 | Medium | Low |

These ratings are product estimates. They need validation with real learners.

### ① Mixed practice — 智能混合练习

This is the first feature I would build.

Currently, learners choose guided typing or recall manually. Switching modes also restarts the sentence.

Add a third mode called 智能练习.

A typical round would look like this.

跟打 A
跟打 B
跟打 C
回忆 A
跟打 D
回忆 B
跟打 E
回忆 C
回忆 D
回忆 E

For example, the learner first sees an existing exercise.

到了给我打电话。

Call me when you arrive.

After two other sentences, the app asks again.

到了给我打电话。

Call me ____ you arrive.

The learner must remember when.

This small change adds a reason to think about the English sentence while typing.

The existing curriculum already supports this feature. I checked all 471 non-song exercises. Every exercise has recall targets.

### ② Spaced review — 间隔复习

The current reviewQueue() uses the five weakest words and five weakest keys.

This helps typing practice. However, a learner can type a sentence perfectly today and forget it tomorrow.

Add a separate memory review schedule.

| Result | Next review |
|---|---|
| First guided practice | Later in the same round |
| Successful independent recall | Tomorrow |
| Second successful review | In 3 days |
| Third successful review | In 7 days |
| Fourth successful review | In 14 days |
| Hint or unsuccessful recall | Retry later, then review tomorrow |

Use these intervals as initial defaults. Research supports spacing, but it does not establish these exact intervals as optimal.

Keep typing errors and memory performance separate.

- 易错按键 helps improve typing.
- 易错单词 helps improve spelling.
- 待复习语块 helps improve memory.

### ③ Short practice rounds — 短轮次练习

The current normal practice sequence loops through a module. It has no clear stopping point.

Introduce small rounds with visible goals.

本轮目标                         7 / 10

● ● ● ● ● ● ● ○ ○ ○

还剩 3 句

Default options could be:

- 快速练习 — 5 sentences
- 标准练习 — 10 sentences
- 深度练习 — 20 sentences
- 自由练习 — continuous practice

At the end of each round, show a short summary.

本轮完成 ✓

专注时间       6 分 32 秒
练习句子       10
独立回忆       4 / 5
需要复习       1

[继续下一轮]    [结束练习]

Avoid interrupting learners in the middle of a sentence. Keep the next round accessible by keyboard.

### ④ Progressive recall — 渐进式回忆

Currently, 223 of the 471 non-song exercises have only one recall target.

For advanced learners, remembering one word may become too easy.

Add four difficulty levels using the existing sentence and chunk data.

| Level | Example |
|---|---|
| L1 跟打 | Call me when you arrive. |
| L2 关键词回忆 | Call me ____ you arrive. |
| L3 语块回忆 | Call me ___ ___ ______. |
| L4 整句回忆 | 到了给我打电话。 |

Increase difficulty after two successful independent recalls. Reduce it after two unsuccessful attempts.

Always allow learners to request a hint or select a level manually.

For L4, explain that the exercise checks the reference sentence. Other translations may also be correct.

### ⑤ Focus view — 专注模式

The current practice screen includes the module list, overall progress, session statistics, sentence statistics, keyboard, controls, and shortcuts.

These elements are useful, but learners may benefit from a quieter screen.

Add an optional focus view.

┌──────────────────────────────────────────────┐
│                                              │
│     时间状语从句                   7 / 10    │
│     ━━━━━━━━━━━━━━━━━━━━━━━━━━──────────     │
│                                              │
│              到了给我打电话。                 │
│                                              │
│          Call me ____ you arrive.            │
│                                              │
│              [ 重读 ]  [ 提示 ]              │
│                                              │
│                                              │
│       本次专注 12 分钟 · 完成 28 个意群        │
│                                              │
└──────────────────────────────────────────────┘

In this view:

- Collapse the module sidebar.
- Hide live WPM and detailed accuracy.
- Keep the Chinese prompt and English sentence central.
- Keep the keyboard optional.
- Show detailed results after each round.
- Use a keyboard shortcut to enter or leave focus view.

Preserve the existing practice screen for learners who prefer it.

### ⑥ Learning statistics — 学习效果统计

The existing focus timer, chunk count and accuracy are useful activity measures.

Add measures of learning outcomes.

| Metric | Meaning |
|---|---|
| 独立回忆率 | Percentage recalled without hints |
| 次日回忆率 | Percentage recalled successfully the next day |
| 7 天记忆保持率 | Percentage recalled after seven days |
| 提示使用率 | How often learners need help |
| 每分钟成功回忆数 | Successful recalls per active minute |

Make next-day independent recall the main learning metric.

For example, a learner may spend less time practicing while remembering more.

| Metric | Last week | This week |
|---|---:|---:|
| Daily practice | 25 min | 18 min |
| Next-day recall | 54% | 78% |
| Successful recalls per minute | 1.2 | 2.1 |

This example shows how the app could communicate improvement. These figures are illustrative.

### ⑦ Transfer practice — 迁移练习

The final goal is to use English in new situations.

After learners remember a sentence, provide another exercise using the same grammar pattern.

Original

Call me when you arrive.
到了给我打电话。

Transfer

Let me know when you finish.
完成后告诉我。

Another useful example for software developers:

技术场景
Restart the service if the connection fails.

生活场景
Call me if you need help.

The existing curriculum already encourages paired technical and daily-life sentences. Build on these pairs first.

### ⑧ Adaptive breaks — 智能休息提醒

Offer a gentle break suggestion after 20 active minutes, at the next round boundary.

你已经专注练习了 22 分钟。

[休息 2 分钟]    [继续练习]

Make this optional and configurable.

Avoid forced breaks, countdown pressure, and penalties for missed days. The ideal timing needs testing.

## 4. Implementation roadmap

### Phase 1 — Improve the practice experience

Build mixed practice, short rounds and focus view.

- Add smart to the practice mode.
- Create a round queue containing exercise IDs and practice modes.
- Reuse the current guided and recall rendering.
- Store round progress locally so learners can resume.
- Keep existing shortcuts and manual practice modes.

### Phase 2 — Improve long-term memory

Build spaced review and learning statistics.

Add a separate record for each exercise in src/model.ts.

interface MemoryProgress {
  level: number
  lastPracticedAt: number
  nextReviewAt: number
  successfulRecalls: number
  failedRecalls: number
  hintsUsed: number
}

Record dated recall results for retention statistics. Track hints, answer reveals and incorrect first attempts separately.

Preserve existing exercise IDs, typing statistics and backups. Older backups should start with empty memory records.

### Phase 3 — Improve independent English production

Add progressive recall, paired transfer practice and optional break reminders.

Use existing chunks and curriculum pairs before adding new lesson content.

## 5. Validation and success criteria

Measure improvements over at least two weeks of practice.

| Goal | Primary measure |
|---|---|
| Sustain attention | Round completion rate and voluntary continuation |
| Improve memory | Next-day and seven-day recall |
| Improve efficiency | Successful delayed recalls per active minute |
| Maintain motivation | Weekly return rate |
| Avoid excessive difficulty | Hint rate and abandoned rounds |

Use occasional optional self-reports to measure mind wandering. The existing focus timer measures recent input activity and cannot directly measure mental attention.

Test the following cases before release:

- Guided typing never counts as independent recall.
- Using hints prevents an independent recall credit.
- Correcting a typo preserves the original typing error.
- Refreshing the page preserves the current round.
- Switching tabs pauses active practice time.
- Old backups restore correctly.
- Existing manual practice remains available.
- Run npm test and npm run build.

———

My recommendation for the next release is to start with three features.

1. 智能混合练习
2. 10 句短轮次
3. 次日间隔复习

Together, they create a simple learning cycle.

跟打理解 → 间隔回忆 → 次日复习 → 长期记忆

This builds on Clause Studio's strongest feature — learning English through the natural rhythm of typing.