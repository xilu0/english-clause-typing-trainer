# 句练 · Clause Studio

[Original Clause Studio by xilu0](https://github.com/xilu0/english-clause-typing-trainer) · Modified version with smart practice

[简体中文](README.zh-CN.md) · [Connect on WeChat](#connect-on-wechat)

Use Chinese prompts to practice English chunks and grammar in full sentences. Chunks are groups of words you learn together, such as *break down*. As you type a sentence or recall missing words, the app highlights any differences from the example. Guests save progress in their browser. GitHub sign-in can also sync results across devices.

## Why practice English by typing?

Writing a whole sentence from a Chinese prompt means choosing words, spelling them, and putting them in order. Guided typing (跟打) keeps the English sentence on screen. Your eyes can return to the phrase while your hands type it. If typing already feels familiar, this gives you a small first step on days when English practice feels tiring.

In one lesson, you type “Let's break down the problem.” The lesson groups *break down* together and explains how it means 拆解 here. You can focus on a phrase and see how it works in a full sentence.

### Learning theory behind the design

- **Attention and meaning.** A task can feel boring when it asks for too little or too much attention, or when it feels unrelated to your goals. If typing feels familiar, it gives you a steady rhythm while the sentence gives you something useful to think about. [Westgate and Wilson on boredom](https://pubmed.ncbi.nlm.nih.gov/29963873/)
- **Challenge that fits your skill.** Guided mode shows the whole sentence. Recall mode hides selected words to make the same sentence more challenging. A manageable challenge, a clear goal, and clear feedback can support flow, the feeling of being absorbed in an activity. [Review of flow research](https://www.tandfonline.com/doi/full/10.1080/1750984X.2021.1929402)
- **Immediate feedback.** The app shows where an input differs from the target. In 标红并继续 mode, the app marks the typo, counts it, and lets you keep typing. You can correct it when you choose. Timely, specific feedback helps you see where to adjust. [Shute on formative feedback](https://doi.org/10.3102/0034654307313795)
- **Retrieval practice.** In recall mode, the rest of the sentence gives you context while you try to remember the hidden words. Bringing a phrase to mind can help you remember it later. To check what you learned, try using yesterday’s phrase in a new sentence without looking. [Roediger and Karpicke on retrieval practice](https://doi.org/10.1111/j.1467-9280.2006.01693.x)
- **Autonomy and a sense of progress.** You can copy a new phrase, try recalling it, or reveal a word when stuck. Self-determination theory explains how choice and feeling capable can support motivation. [Deci and Ryan on motivation](https://doi.org/10.1037/a0012801)

## Run locally

Use Node.js 22.17 or later with npm.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Use the same browser and URL to resume your session. Open 设置 to change speech, input rules, or export a backup. Speech uses English voices available in your browser.

## Optional GitHub sign-in

Follow the [Supabase setup guide](docs/supabase.md) to enable **GitHub 登录**. Without configuration the app stays in guest mode. Sign in and choose whether to copy your guest results. Click the sync status to sync now, resolve a conflict, export a backup, or sign out.

The app syncs completed built-in exercises, accuracy, review schedules and recall history. Drafts, songs, preferences, focus time and typing error statistics stay on the device. Guest and account data use separate local saves. Signing out keeps the account cache on this device.

## Practice

Choose 跟打 to copy a sentence, or 回忆 to recall missing words. Changing mode restarts the sentence. Click 提示 to reveal a missing word. The keyboard follows the next visible character. Use 学习统计 to review errors across lessons.

| Shortcut | Action |
| --- | --- |
| Tab inside the typing field, or Ctrl/Cmd + ; | Read the sentence |
| Shift + Tab | Leave the typing field |
| Esc | Restart the current sentence |
| Ctrl/Cmd + Enter | Move to the next sentence |

Accuracy counts all character attempts. Correcting a mistake keeps the original error count. WPM uses correct characters in the current answer and five characters per word. Time starts with the first character and pauses when the typing field loses focus. Module accuracy combines attempts from completed sentences. Review uses the five weakest words and five weakest keys, ranked by error rate.

### Phrase practice

Open **练习台 → 学习模块 → 短语**. On mobile, tap **切换模块**. Choose from 60 phrases across four modules.

| Module | What you practice | Phrases |
| --- | --- | ---: |
| 常用短语 | Talk about work, DevOps, and daily life. | 30 |
| 入职 · 认识新同事 | Introduce yourself, ask about projects, and invite a coworker to lunch. | 10 |
| 深圳旅游 · 问路 | Ask for directions, check metro exits, and ask someone to repeat an answer. | 10 |
| 优衣库 · 购物 | Ask about sizes, try on clothes, and pay at the counter. | 10 |

Type the full sentence in all three practice modes. At L2, only the target phrase is hidden. Turn on **语块** to see the meaning and memory tip during guided typing or after you finish the sentence.

All four modules use shared review, statistics, JSON backups, and account sync. Your progress in **常用短语** stays the same. Records from the former standalone page remain separate in your browser.

### Mixed grammar practice

Open **学习模块 → 语法 → 综合练习**. Seven modules progress from A1 to C1. Each of the 67 concepts has two examples. Type the software example first, then use the same structure in daily life. The two supplementary modules keep the original 34 exercises and your progress.

### Smart practice and focus

Choose 智能练习 for a round of 5, 10, or 20 sentences. Each appearance counts as one sentence. The default is 10. 自由练习 continues without a summary. Changing the round size starts a new round. Press Alt + F to toggle 专注. You can still collapse the keyboard.

Smart practice starts with due sentences from the current module. New sentences use guided typing first. The app brings them back for recall when space allows. You can change the current level to copy the sentence, recall keywords, recall a chunk, or recall all words. The app checks the reference sentence. Other translations may also be correct.

- Type the hidden words correctly on the first try for independent recall. Using 提示 or replaying the sentence before completion counts as help. Visible typos still affect typing accuracy.
- Two consecutive independent recalls at one level increase the difficulty. Two unsuccessful recalls reduce it. You can retry missed sentences from the summary.
- After an independent recall, choose 迁移练习 in the round summary or 学习统计 to practice the paired sentence. This works for the seven graded grammar modules and four DevSecOps pairs.
- Reviews use local calendar days. Successful recalls schedule reviews after 1, 3, 7, then 14 days. Early repeats cannot advance the schedule. Guided typing and unsuccessful recalls schedule a review tomorrow.
- Open 学习统计 to review due sentences across modules. The next-day and seven-day rates use the time since the previous completion. Old backups start with empty memory records.

Press Ctrl/Cmd + Enter to continue from the summary. A break reminder appears at a round boundary after 20 active minutes. Change the interval or turn reminders off in 设置. Every third completed round offers an optional attention check.

### Practice song lyrics

Open **音乐** and select a song title. **Twinkle, Twinkle, Little Star** includes all five verses and the repeated lines.

To add your own song, choose **添加歌曲**. Enter the title and paste one English line per exercise. Add an optional Chinese hint after `|`, as in `A new day begins | 新的一天开始了。`

The app skips blank lines and keeps repeated lines in order. It saves your songs in this browser and includes them in JSON backups.

## Add exercises

Edit the module file under `src/data/curriculum/`. The folders follow the categories in the module picker. For example, Technology → DevSecOps → A1 lives in `technology/devsecops/devsecops-a1.json`.

When adding a module, list its path relative to `src/data/curriculum/` in the `modules` array in `src/data/curriculum.json`. The array sets the module order. See `curriculum.schema.json` for the module format.

- Give each module and item a unique, permanent ID. Progress uses item IDs. Keep existing IDs when appending new material. Give a replacement exercise a new ID.
- Use `categories` to define the topics in the module picker. Give each topic a unique ID and title. Add subtopics under `children`.
- Set `categoryId` to a topic ID. Set the title, card subtitle (`category`), description, and scene (`tech`, `daily`, or `both`).
- Add 8–25 items per module. The [common phrases module](src/data/curriculum/phrases/common-phrases.json) allows up to 30. For songs, use one file per song in `music/` with `categoryId` set to `music`. Include at least one line. Give each repeated line its own ID.
- For each grammar concept in `src/data/grammar.json`, set `practiceModuleId` to a dedicated module ID. Match the Chinese title and category. Include 10–25 exercises. The mixed review modules in `grammar/basics/` stay separate.
- Write a short English target using printable ASCII punctuation and ordinary spaces. Add a natural Chinese meaning and a context tag.
- Split the target into ordered chunks. Joining the phrases with one space must reproduce the exact target. Include punctuation in the phrase. Write a Chinese note for the main teaching point. Other notes may be empty.
- Choose whole target words for `recallBlanks`. By default, matching ignores case and masks all occurrences. A hint reveals one occurrence.
- In every module under `phrases/`, set `recallPhrase` to the exact phrase without punctuation. Choose a unique target across all phrase modules. Use it once as a separate chunk. Include its meaning and memory tip in the note. List its words in order in `recallBlanks`. L2 hides only those words within the phrase.
- In graded grammar review, add one pair per concept. Set `grammarLessonId` to the same lesson ID on both items. Put the `tech` scene immediately before the `daily` scene. Use the same grammar pattern in both sentences.

Run these checks after editing.

```sh
npm run validate
npm test
npm run build
```

Vite writes the static app to `dist/`. Use `npm run preview` to serve that build locally.

## Connect on WeChat

I share how I learn English on **AI工程师学英语**. Scan a code in WeChat, or select an image to open it at full size.

| Follow my channel | Add me on WeChat | Send a tip |
| :---: | :---: | :---: |
| [<img src="static/images/wechat-channel-qr.jpg" width="220" alt="WeChat Channels QR code">](static/images/wechat-channel-qr.jpg) | [<img src="static/images/wechat-personal-qr.png" width="220" alt="Personal WeChat QR code">](static/images/wechat-personal-qr.png) | [<img src="static/images/wechat-pay-qr.png" width="220" alt="WeChat Pay QR code">](static/images/wechat-pay-qr.png) |
| Watch my English practice videos. | Share your study tips or suggest a lesson. | If Clause Studio helps you, you can buy me a coffee. |

## License

When sharing a fork, app, or lesson, keep the credit and link visible. Clearly mark modified versions. See the [Clause Studio Attribution License 1.0](LICENSE).
