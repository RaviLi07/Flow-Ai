# ProcureFlow AI — Architecture & Deployment Guide

## Runtime Modes

- **Embedded PostgreSQL (Default)**: `DB_MODE=pglite` stores PostgreSQL data locally in `PGLITE_DATA_DIR` (defaults to `.data/pglite`) with zero external database setup.
- **External PostgreSQL (Production)**: Set `DB_MODE=postgres` and `DATABASE_URL=postgres://...`, then run `npm run db:migrate`.

## Required Production Environment Variables

Configure these in your deployment environment (never commit secrets):

- `SESSION_SECRET`: 32+ byte random string for HS256 JWT signing.
- `CSRF_SECRET`: 32+ byte random string for CSRF validation.
- `DATABASE_URL`: PostgreSQL connection string when `DB_MODE=postgres`.

## Verification Commands

- `npm run typecheck` — TypeScript strict validation
- `npm test` — Runs all 5 Vitest integration and security test suites
- `npm run build` — Builds the Next.js standalone production bundle
