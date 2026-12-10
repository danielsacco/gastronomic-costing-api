# Gastronomic Costing API

Modular NestJS API for multi-tenant gastronomic recipe costing.

## Repositories

- [Web frontend](https://github.com/danielsacco/gastronomic-costing-web)
- [Backend API](https://github.com/danielsacco/gastronomic-costing-api)

## Local development

Requirements: Node.js 22+, npm, and Docker Compose.

```sh
cp .env.example .env
docker compose up -d
npm ci
npm run prisma:generate
npm run start:dev
```

The API listens on port 3000. Interactive API documentation is available at
`http://localhost:3000/api/docs`; the generated OpenAPI JSON is at
`http://localhost:3000/api/openapi.json`.

## Local Keycloak

Docker Compose starts a local Keycloak development server on
`http://localhost:8180` by default and imports the `gastronomic-costing-local`
realm. Set `KEYCLOAK_PORT` in `.env` to override the host port if needed.
Its OIDC discovery document is available at
`http://localhost:8180/realms/gastronomic-costing-local/.well-known/openid-configuration`.
The local web client is `gastronomic-costing-web`, configured for Authorization
Code with PKCE and the Vite origin `http://localhost:5173`.

Sign in to the local admin console at `http://localhost:8180/admin` using the
local-only credentials in `.env`, then create development users in the
`gastronomic-costing-local` realm. These credentials are for local development
only; do not reuse them outside this machine. Keycloak's development database is
ephemeral, so recreating its container resets manually created users and realm
changes; the imported realm file is the source of truth. This provides the local
identity provider. The API protects application endpoints with bearer access
tokens and exposes `GET /api/v1/auth/me` to confirm the authenticated identity.
Health endpoints remain public. Tenant membership and business-role
authorization are separate implementation steps.

## Checks

```sh
npm run format:check
npm run lint
npm run build
npm run test:cov
npm run test:e2e
npm run hooks:install
```

The end-to-end checks require the local PostgreSQL service. Unit coverage
thresholds are greater than 80% for lines, statements, functions, and branches.

## Scope

This repository implements the backend for the approved MVP. Stock management,
sub-recipes, VAT, secondary currencies, and JSON/CSV import/export are not in
the initial release.

## License

GNU General Public License v3.0 only. See [LICENSE](./LICENSE).
