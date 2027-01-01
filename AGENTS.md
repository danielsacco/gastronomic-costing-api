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
- Represent decimal quantities at API boundaries as strings. Do not convert
  monetary or measurement values through JavaScript `number`.
- Use `DecimalValue` from `src/domain/decimal` for exact base-10 arithmetic.
  Addition, subtraction, and multiplication are exact; division and rounding
  must specify the scale and use `HALF_UP`.
- Keep unit conversions exact and reject conversions between mass and volume.
- Preserve full intermediate precision until a calculation explicitly rounds.
- Use transactions for compound persistence operations.
- Recipe image files use local development storage only. Production startup
  intentionally fails until a private production storage provider is
  implemented and configured; never expose stored recipe images publicly.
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
contract tests with endpoint changes. Add or update the corresponding requests
in the Bruno collection whenever the API changes. Add focused tests for new
business rules and preserve tenant-isolation checks.
