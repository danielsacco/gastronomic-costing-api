# ADR 0002: Technical baseline

## Status

Accepted

## Decisions

- Use NestJS with TypeScript as a modular monolith and PostgreSQL for
  persistence.
- Use Prisma with PostgreSQL migrations and the `pg` adapter.
- Use OpenAPI generated from Nest route metadata as the backend contract;
  frontend TypeScript types are generated from a pinned contract copy.
- Use Jest/V8 coverage in the backend and enforce a minimum of 81% for
  branches, functions, lines, and statements.
- Keep runtime input validation, CI checks, and tests executable; repository
  guidance is supplementary.

## Consequences

- Generate the Prisma client before build and test commands.
- PostgreSQL integration tests use a real PostgreSQL service.
- The frontend must update its pinned OpenAPI contract and generated client
  together with reviewed backend API changes.
- Coverage excludes generated client code, app bootstrap/configuration, and
  declarative Nest module/controller wiring.
