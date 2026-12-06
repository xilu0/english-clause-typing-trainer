# 句练 · Clause Studio

Practice English phrases by typing from a Chinese prompt. The app runs locally and stores progress in your browser.

## Why practice English by typing?

Writing a whole sentence from a Chinese prompt means choosing words, spelling them, and putting them in order. Guided typing (跟打) keeps the English sentence on screen. Your eyes can return to the phrase while your hands type it. If typing already feels familiar, this gives you a small first step on days when English practice feels tiring.

**Type a phrase with its meaning in mind.** In one lesson, you type “Let's break down the problem.” The lesson groups *break down* together and explains how it means 拆解 here. In recall mode (回忆), those two words are hidden. The rest of the sentence gives you context while you try to remember the phrase. This uses retrieval practice, which can help learners remember material later. [Roediger and Karpicke on retrieval practice](https://doi.org/10.1111/j.1467-9280.2006.01693.x)

**Choose how much help you need.** You can copy a new phrase, try recalling it, or reveal a word when stuck. This design draws on self-determination theory: having a choice and feeling capable can support motivation. The aim is to make practice easier to return to. To check what you learned, try using yesterday’s phrase in a new sentence without looking. [Deci and Ryan on motivation](https://doi.org/10.1037/a0012801)

## Run locally

Use Node.js 22.17 or later with npm.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Use the same browser and URL to resume your session. Open 设置 to change speech, input rules, or export a backup. Speech uses English voices available in your browser.

## Practice

Choose 跟打 to copy a sentence, or 回忆 to recall missing words. Changing mode restarts the sentence. Click 提示 to reveal a missing word. The keyboard follows the next visible character. Use 学习统计 to review errors across lessons.

| Shortcut | Action |
| --- | --- |
| Tab inside the typing field, or Ctrl/Cmd + ; | Read the sentence |
| Shift + Tab | Leave the typing field |
| Esc | Restart the current sentence |
| Ctrl/Cmd + Enter | Move to the next sentence |

Accuracy counts all character attempts. Correcting a mistake keeps the original error count. WPM uses correct characters in the current answer and five characters per word. Time starts with the first character and pauses when the typing field loses focus. Module accuracy combines attempts from completed sentences. Review uses the five weakest words and five weakest keys, ranked by error rate.

## Add exercises

Edit `src/data/curriculum.json`. Its JSON Schema lives beside it in `curriculum.schema.json`. Follow an existing item for a complete example.

- Give each module and item a unique, permanent ID. Progress uses item IDs. Keep existing IDs when appending new material. Give a replacement exercise a new ID.
- Add 8–15 items per module. Set its title, category, description, and scene (`tech`, `daily`, or `both`).
- Write a short English target using printable ASCII punctuation and ordinary spaces. Add a natural Chinese meaning and a context tag.
- Split the target into ordered chunks. Joining the phrases with one space must reproduce the exact target. Include punctuation in the phrase. Write a Chinese note for the main teaching point. Other notes may be empty.
- Choose whole target words for `recallBlanks`. Matching ignores case and masks all occurrences. A hint reveals one occurrence.
- For paired practice, place the technical sentence immediately before its daily-life partner. Use the same grammar pattern in both sentences.

Run these checks after editing.

```sh
npm run validate
npm test
npm run build
```

Vite writes the static app to `dist/`. Use `npm run preview` to serve that build locally.
