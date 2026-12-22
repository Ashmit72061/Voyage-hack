# VNORA handoff

## Delivery

Routes integrated. Astra built `/workflows` and `/models`, local inference, expanded navigation, and integrated `/support` and `/documents`. Terra completed `src/Queues.tsx` and `e2e/lifecycle.spec.ts`. All children idle after this return; 4/12 launches used.

## Launch and reset

Run `./start.sh` on Linux/macOS or `start.bat` on Windows; use `--models` to enable local models. Shared `scripts/start.mjs` prepares dependencies and runs API, worker and Vite. Open `http://localhost:5173`; Ctrl+C stops services. Linux tested with fresh and existing setups; Windows script not run. Reset from HR Settings.

## Verification

- Main 14-step journey across seven roles through Day 30 confirmed in Chromium.
- All 14 browser tests passed across runs (13 plus queue test after locator fix) on local SQLite with models installed.
- 31 API tests passed; Ruff, lint, typecheck and build passed.
- Earlier five judge tests passed against local Compose PostgreSQL/worker/Nginx; this applies to the prior build.
- `./start.sh --models` tested with Qwen3-0.6B and Qwen3-4B on CPU. Read-only classification and side-by-side trial verified; protected workflows remain rules-based.
- QA evidence and screenshots (37 images): [docs/qa/README.md](qa/README.md).

## Limits and next action

No live TBO or identity integration. Model inference is local; costs are unmetered and no accuracy benchmark exists. No deployment. Next action: demo; user requested GitHub push, to be handled by the lead.
