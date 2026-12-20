# Project Rules (AGENTS.md)

## Strictly Read-Only Directory
- **NEVER** modify, rename, delete, or add any files inside `external/` (including `external/1nf2nf3nf/`, `external/SCRAPING/`, and `external/ERD.pdf`) unless the user explicitly asks to edit them.
- Treat `external/` purely as a read-only reference and data source.

## Database & Data Integrity
- Use the full **21-table 3NF schema** from `external/1nf2nf3nf/SCRAPING/data/normalized/3NF/` as the source of truth.
- Keep all dataset rows **as-is** (do not top-up tables with `< 5` rows and do not alter/merge CSV values unless explicitly requested).
- Target DBMS: **MySQL (XAMPP / MariaDB / InnoDB, `utf8mb4`)**.
- To preserve exact CSV values in `destinations` (which contains case-variant keys like `PEKANBARU` vs `Pekanbaru`), use `COLLATE utf8mb4_bin` on `destination_city_raw` and its referencing FK columns in `database/schema_mysql.sql`.

## Tech Stack
- **Database**: MySQL (XAMPP)
- **Backend**: Express.js (`mysql2/promise`) in `backend/`
- **Frontend**: Next.js (App Router) in `frontend/`
- **Database scripts**: `database/` (`schema_mysql.sql`, seeder scripts)

## Agent skills

### Issue tracker

GitHub Issues (`Mettyoutan/aol-database`) via `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Canonical default labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context (`GLOSSARY.md` and `docs/adr/` at repo root). See `docs/agents/domain.md`.
