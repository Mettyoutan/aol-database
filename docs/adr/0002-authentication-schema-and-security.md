# ADR-0002: Authentication Schema & Security Model

- **Status:** Accepted
- **Date:** 2026-12-20

## Context

The project's core database (`database/schema_mysql.sql`) strictly mirrors the 21-table 3NF logistics ERD and must remain unmodified. However, as decided in [ADR-0001](./0001-cargo-route-finder-and-interactive-map.md), the application requires secure username/password authentication and role-based access control (RBAC) separating public/user route exploration from Admin CRUD operations.

## Decision

We will introduce authentication in an isolated SQL schema file (`database/schema_auth.sql`) applied to `logistics_db` without modifying any of the 21 core 3NF tables:

- **Schema (`users` table):**
  - `user_id` (`INT AUTO_INCREMENT PRIMARY KEY`)
  - `username` (`VARCHAR(50) NOT NULL UNIQUE`)
  - `email` (`VARCHAR(255) NOT NULL UNIQUE`)
  - `password_hash` (`VARCHAR(255) NOT NULL`)
  - `role` (`ENUM('user', 'admin') NOT NULL DEFAULT 'user'`)
  - `created_at` (`TIMESTAMP DEFAULT CURRENT_TIMESTAMP`)
  - `updated_at` (`TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`)
- **Password Hashing:** `bcrypt` with cost factor `12`. Plaintext passwords are never stored or logged.
- **Session Transport:** Signed JWT stored in an `HttpOnly; SameSite=Lax` cookie (`Secure` enabled in production) rather than `localStorage`, mitigating token theft via XSS.
- **Access Control (RBAC):**
  - Route search, tariff calculator, interactive map, and reference/analytics `GET` endpoints are publicly accessible.
  - `POST /api/auth/register` always creates accounts with role `user` (never `admin`).
  - `POST /api/auth/login`, `POST /api/auth/logout`, and `GET /api/auth/me` manage authentication state.
  - All Admin CRUD mutation endpoints (`POST`, `PUT`, `PATCH`, `DELETE`) require an authenticated `admin` session.
- **Admin Seeding:** Initial `admin` credentials are provisioned via a dedicated backend seed script reading from environment variables (`.env`), never hardcoded in committed SQL or exposed via public registration.

## Considered Options

- **Adding `users` directly to `database/schema_mysql.sql`:** Rejected because `schema_mysql.sql` must remain a 1:1 faithful representation of the 21-table 3NF ERD for academic grading.
- **Storing JWT in browser `localStorage` with `Authorization: Bearer` headers:** Rejected in favor of `HttpOnly` cookies to reduce XSS token exposure.
- **No authentication:** Rejected because Admin CRUD endpoints need protection and the team wants a complete, secure user/admin workflow.

## Consequences

- Database setup runs `schema_mysql.sql` + `seed_data.sql` for the 21 logistics tables, followed by `schema_auth.sql` + the admin seed script for authentication.
- Express CORS configuration must explicitly enable `credentials: true` with the frontend origin so browsers send the `HttpOnly` cookie on API requests.
- Environment configuration (`backend/.env`) must define `JWT_SECRET` and initial admin seed variables (`SEED_ADMIN_USERNAME`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`).
