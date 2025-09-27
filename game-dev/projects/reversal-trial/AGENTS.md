# Repository Guidelines

## Project Structure & Module Organization
- `src/` contains all TypeScript sources: domain logic in `src/core/`, gameplay services in `src/game/`, and React UI under `src/ui/` with shared styles in `src/styles/`.
- Game data is JSON driven in `data/` (`cases/`, `testimonies/`, `evidence/`, `characters/`, `i18n/`). Vite loads these eagerly via glob imports—validate schema updates alongside data edits.
- Public-facing assets belong in `public/assets/` (e.g., `public/assets/images/`, `public/assets/audio/`). Keep AI-generation prompts and metadata near the files for reproducibility.
- Unit tests live in `tests/` and mirror the module under test (`contradiction.test.ts`, `saveManager.test.ts`).

## Build, Test, and Development Commands
- `npm install` — install dependencies.
- `npm run dev` — start Vite dev server with hot reload at http://localhost:5173/.
- `npm run build` — produce the production bundle (`dist/`) after type-checking.
- `npm run preview` — serve the built bundle locally for release verification.
- `npm run test` — execute Vitest unit tests in watchless mode (CI friendly).

## Coding Style & Naming Conventions
- TypeScript/TSX only; prefer ES module syntax. Use 2-space indentation (Vite/TS defaults).
- Follow descriptive camelCase for variables/functions, PascalCase for components/types, kebab-case for file names except React components (e.g., `CourtScreen.tsx`).
- Keep React components presentational vs. hook/services separation: logic in `src/game/services`, view logic in `src/ui/`.
- Use zod schemas for runtime validation whenever JSON contracts change.

## Testing Guidelines
- Framework: Vitest with jsdom. Author tests in `tests/` using `*.test.ts` suffix.
- Cover core logic (contradiction resolution, save handling, state transitions when added). For new features, include regression tests before merging.
- Run `npm run test` locally; tests should be deterministic without network or filesystem side effects.

## Commit & Pull Request Guidelines
- No commit history exists yet; adopt Conventional Commit prefixes (`feat:`, `fix:`, `chore:`) for clarity and changelog generation.
- Keep commits scoped to a single concern (e.g., “feat: add investigation log panel”).
- Pull requests should include: summary of changes, testing evidence (`npm run test` output), screenshots/gifs for UI updates, and references to tracked issues when applicable.
- Ensure PRs pass Vite build and Vitest suites before requesting review.

## Security & Configuration Tips
- Do not check in generated asset source prompts unless cleared for sharing; instead document them in internal notes.
- Review third-party dependencies before adding—project ships to browsers, so favor lightweight, audited packages.
