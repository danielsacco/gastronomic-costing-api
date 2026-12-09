# Repository guidance

## Purpose and boundaries

This repository contains the versioned NestJS API for the Gastronomic Costing
System. Keep it a modular monolith organized by domain. Controllers handle
transport concerns; domain rules belong in independently testable services.
Tenant authorization must be enforced by the API for every resource and
download.

## Development

- Use English for source code, identifiers, comments, tests, logs, and project
  documentation. Spanish is provided only by frontend localization catalogs.
- Copy `.env.example` to `.env`, then run `docker compose up -d`.
- Run `npm ci`, `npm run prisma:generate`, `npm run start:dev`.
- OpenAPI is available at `/api/docs` and `/api/openapi.json`; its versioned
  source is `openapi/openapi.yaml`.

## Quality and domain rules

- Validate all external input at runtime; TypeScript types alone are not
  validation.
- Use decimal types for monetary and rate calculations; do not use binary
  floating point for money. Preserve full intermediate precision.
- Use transactions for compound persistence operations.
- Run `npm run format:check`, `npm run lint`, `npm run build`,
  `npm run test:cov`, and `npm run test:e2e` before opening a PR.
- Unit coverage thresholds are greater than 80% for lines, statements,
  functions, and branches. The documented exclusions are generated files,
  bootstrap/configuration code, and declarative Nest module/controller wiring.
- Integration tests use PostgreSQL, not an in-memory substitute.
- Never commit secrets, real tokens, database credentials, or populated `.env`
  files. Keep `.env.example` values local-only and non-production.

## Changes

Keep PRs to one independently reviewable outcome. Update OpenAPI and its
contract tests with endpoint changes. Add focused tests for new business rules
and preserve tenant-isolation checks.
