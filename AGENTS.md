# Repository Guidelines

## Project structure

Clause Studio is a React app for practicing English typing from Chinese prompts. Start in `src/main.tsx` for the practice screen and its event handlers. Keep typing rules, scoring, and saved progress logic in `src/model.ts`. The on-screen keyboard lives in `src/components/Keyboard.tsx`, browser speech in `src/services/tts.ts`, and styles in `src/style.css`.

## Development commands

Use Node.js 22.17 or later. Run these commands from the repository root.

| Command | Purpose |
| --- | --- |
| `npm ci` | Install dependencies from the lockfile. |
| `npm run dev` | Start Vite and open the local URL it prints. |
| `npm run validate` | Check the curriculum schema, IDs, chunks, and recall words. |
| `npm test` | Run the TypeScript tests with Node’s built-in test runner. |
| `npm run build` | Validate lessons, type-check the app, and build into `dist/`. |
| `npm run preview` | Serve the production build locally. |

## Coding style

Follow the existing TypeScript style. Use two-space indentation, single quotes, and omit trailing semicolons. Use PascalCase for React components and types. Use camelCase for functions and variables, such as `parseBackup`. TypeScript uses strict mode. The project has no configured formatter or lint script.

## Curriculum changes

Edit module files under `src/data/curriculum/` and follow `src/data/curriculum.schema.json`. Use a folder that matches the module picker's category path. List new module paths in order in `src/data/curriculum.json`. Saved progress uses exercise IDs. Preserve IDs for existing exercises and assign a new ID to a replacement. Joining chunk phrases with one space must reproduce the target sentence exactly, including punctuation. Choose whole target words for recall blanks.

## Testing

Place tests in `tests/*.test.ts`. Follow `tests/model.test.ts` and name each case after the behavior it verifies. For example, test that correcting a typo preserves the original error count. Run both `npm test` and `npm run build` before submitting changes. The project has no configured coverage threshold.

## Commits and pull requests

Use a short imperative subject, following the existing commit “Add English phrase and clause typing trainer”. In a pull request, describe the change and list the checks you ran. Link a related issue when available. For a visible change, include a screenshot of the affected screen.
