# ADR 0001: Approved MVP product decisions

## Status

Accepted

## Decisions

- The service is a multi-tenant SaaS with separate public backend and Web
  repositories under the `danielsacco` organization.
- The repositories are `gastronomic-costing-api` and
  `gastronomic-costing-web`, both licensed under GPL-3.0-only.
- The MVP uses one business currency, simple unit energy rates per kWh and m³,
  and effective dates evaluated in the business time zone. Future rates are
  never applied to an earlier estimate.
- Equipment useful life is measured in operating hours. The recipe-specific
  usage factor is the only MVP consumption adjustment; no second gas
  adjustment is added.
- Monetary calculations retain high intermediate precision. Each business
  may configure its display/final monetary scale, defaulting to two decimal
  places. VAT and secondary-currency conversion remain out of scope.
- Local-disk image/PDF storage is for development only. Production file
  storage must be selected before production deployment.

## Consequences

- The API and frontend must not infer currency from the browser locale.
- Rate history is append-only and estimate selection must be deterministic.
- File access must remain private and tenant-authorized regardless of the
  eventual production storage provider.

## Open decisions that block dependent work

- The exact decimal storage scale and formal definition of “commercial”
  rounding remain to be approved before cost models are persisted.
- The OIDC provider and account invitation, recovery, and MFA flows remain
  undecided. Production authentication must not be enabled without them.
- The policy for removing/downgrading the last Administrator is undecided.
- The retention/correction rules for price and rate history and the business
  archive/deletion policy remain undecided.
- A production image/PDF storage provider remains undecided.
