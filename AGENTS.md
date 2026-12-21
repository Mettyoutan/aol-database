# Project Rules (AGENTS.md)

## Strictly Read-Only Directory
- Treat `external/` (`external/1nf2nf3nf/`, `external/SCRAPING/`, `external/ERD.pdf`) as strictly read-only reference and source data; leave all files inside it untouched unless explicitly asked to edit them.

## Database & Data Integrity
- Source of truth: the full **21-table 3NF schema** in `external/1nf2nf3nf/SCRAPING/data/normalized/3NF/`.
- Keep all dataset rows **as-is** (preserve `< 5`-row tables and exact CSV values unless explicitly requested).
- Target DBMS: **MySQL (XAMPP / MariaDB / InnoDB, `utf8mb4`)**.
- Use `COLLATE utf8mb4_bin` on `destination_city_raw` and its referencing FK columns in `database/schema_mysql.sql` to preserve case-variant keys (e.g., `PEKANBARU` vs `Pekanbaru`).

## Tech Stack
- **Database**: MySQL (XAMPP) — scripts in `database/` (`schema_mysql.sql`, seeders)
- **Backend**: Express.js (`mysql2/promise`) in `backend/`
- **Frontend**: Next.js (App Router) in `frontend/`

## Verification & Guardrails
- `frontend/`: run `npm run check` (`typecheck`, `test:unit`, `check:stage2-ui`) and `npm run build`. Build before `npm run test:e2e`, which serves the production build via `next start` (use `npm run test:e2e:dev` for dev mode).
- `backend/`: run `npm run typecheck`, `npm run build`, and `npm run verify` when touching API/database code.
- Hooks: `.githooks/pre-commit` blocks staged `external/` changes and checks Stage 2 rules on visualizer edits. Enable once with `git config core.hooksPath .githooks`.

## Docs & Specs
- **UI/visual work**: read `DESIGN.md`.
- **Feature specs**: read `SPEC.md` and `docs/specs/`.
- **Stage 2 pure logic & tests**: `frontend/src/lib/cargoData.ts`, `frontend/src/lib/cargoData.test.ts`, and `frontend/e2e/`.

## Agent skills
- **Issue tracker**: GitHub Issues (`Mettyoutan/aol-database`) via `gh` CLI — see `docs/agents/issue-tracker.md`.
- **Triage labels**: see `docs/agents/triage-labels.md`.
- **Domain docs**: single-context (`GLOSSARY.md`, `docs/adr/`) — see `docs/agents/domain.md`.
