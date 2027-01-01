# ADR 0003: Recipe expense and development image storage policy

## Status

Accepted

## Context

Recipe requirements need a defined decimal policy for additional expenses.
Recipe images are required, but the production storage provider remains an
open decision in ADR 0001.

## Decisions

- Recipe-wide expense amounts use the business currency, PostgreSQL
  `NUMERIC(38,18)`, and decimal strings at API boundaries. Amounts must be
  non-negative; zero is allowed.
- Recipe images are stored outside the public web root in local development
  storage only. Uploads accept signature-verified JPEG, PNG, or WebP files up
  to 5 MiB. Image downloads require authenticated business membership and are
  marked private and non-cacheable.
- Production startup fails while the development-only image storage provider
  is configured. Select and implement a private production storage provider
  before production deployment.

## Consequences

- The API does not expose a public image URL; clients retrieve recipe images
  through the authenticated API.
- The production image-storage decision remains a deployment blocker and must
  be resolved before enabling production operation.
