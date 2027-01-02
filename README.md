# Gastronomic Costing API

Modular NestJS API for multi-tenant gastronomic recipe costing.

## Repositories

- [Web frontend](https://github.com/danielsacco/gastronomic-costing-web)
- [Backend API](https://github.com/danielsacco/gastronomic-costing-api)

## Local development

Requirements: Node.js 22+, npm, and Docker Compose.

```sh
npm ci
npm run start:local
```

`start:local` creates `.env` from `.env.example` if needed, starts PostgreSQL
and Keycloak, generates the Prisma client, applies migrations, and runs the API
in watch mode. Stop the API with Ctrl+C; the local services remain running.
Use `docker compose down` when you want to stop those services.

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
only; do not reuse them outside this machine. Keycloak's development database
is stored in the Compose `keycloak-data` volume, and PostgreSQL business data
is stored in `postgres-data`. Stopping or recreating containers with
`docker compose down` preserves both volumes. Do not use `docker compose down -v`
if you want to keep the local data; that removes the volumes. The imported realm
file initializes a fresh Keycloak database but does not overwrite an existing
realm, so manually created users and realm changes persist across restarts. This
provides the local identity provider. The API protects application endpoints
with bearer access tokens and exposes `GET /api/v1/auth/me` to confirm the
authenticated identity.
Authenticated users can create a business with an explicit ISO 4217 currency
code; its creator receives the Administrator membership. Business list and
detail endpoints return only businesses where the caller has a membership.
Health endpoints remain public. Business-scoped catalog and recipe resources
enforce membership and Viewer write restrictions. Member management remains a
future implementation step.

## Recipes

Recipe endpoints support tenant-scoped listing, creation, viewing, updates,
archiving, ordered ingredients, preparation steps, and additional expenses.
Ingredient, category, measurement-unit, yield, and expense rules are validated
by the API. Expense amounts are non-negative decimal strings in the business
currency; zero is allowed.

Recipe images are stored under `.local-data/recipe-images` by default (or the
development-only `RECIPE_IMAGE_STORAGE_PATH` override), outside the public web
root. Only JPEG, PNG, and WebP files up to 5 MiB are accepted. Image retrieval
requires an authenticated business member. This local provider is not suitable
for production: the API intentionally fails to start in production mode until
a private production image-storage provider is selected and implemented.

## Business memberships

Creating a user in the local Keycloak realm creates an identity only; it does
not add that user to a business. At present, `POST /api/v1/businesses` creates
the business and an Administrator membership for its creator, but there is no
API endpoint or web workflow to add another user to an existing business or
assign that user a membership role. Therefore, adding a Keycloak user alone
cannot grant access to an existing business, and there is currently no
supported procedure for associating another user with one. Do not treat
Keycloak realm roles or direct database edits as a substitute for the
unimplemented member-management flow.

## Manual API testing with Bruno

The version-controlled collection is in [`bruno/`](./bruno/). It contains
manual requests and response assertions for health, authentication, business
creation/listing/settings, categories, ingredients (including compatible units,
incompatible-unit rejection, price history, archiving, and restoration), energy
rates (kWh/m³ history and current selection), and a two-user tenant-isolation
check. It does not contain test credentials, client secrets, or access tokens.

### Start an isolated API database

Keep Bruno data separate from the default `gastronomic_costing` development
database. Start PostgreSQL and Keycloak:

```sh
docker compose up -d postgres keycloak
docker compose exec postgres createdb -U gastronomic gastronomic_costing_bru
```

Create the test database once. If it already exists, do not run `createdb`
again. If an API instance is already running on port 3000, stop it first. In a
terminal from this repository, start the API against the Bruno database:

```sh
export DATABASE_URL='postgresql://gastronomic:local-development-only@localhost:5432/gastronomic_costing_bru?schema=public'
npm run prisma:generate
npm run prisma:deploy
npm run start:dev
```

Verify readiness at `http://localhost:3000/api/v1/health/ready` or with the
Bruno **Health / Ready** request.

To reset only Bruno's database, stop the API with Ctrl+C, then run:

```sh
docker compose exec postgres dropdb -U gastronomic --if-exists gastronomic_costing_bru
docker compose exec postgres createdb -U gastronomic gastronomic_costing_bru
```

Restart the API using the commands above. This reset deletes only data in
`gastronomic_costing_bru`; it does not reset Keycloak users or the default
development database.

### Prepare local Keycloak users

On a fresh Keycloak start, the imported
[`gastronomic-costing-local` realm](./keycloak/realm/gastronomic-costing-local-realm.json)
includes the public `gastronomic-costing-bruno` client. This client allows the
password grant only in the local development realm and adds the
`gastronomic-costing-api` audience required by the API. Do not reuse this
configuration for a production realm.

If Keycloak was already initialized before this client was added, importing
the updated realm file does not change the existing realm. In the Keycloak
admin console at `http://localhost:8180/admin`, select
`gastronomic-costing-local` and create a client with these settings:

1. Client ID: `gastronomic-costing-bruno`; client type: OpenID Connect.
2. Client authentication: Off (public client).
3. Standard flow: Off; Direct access grants: On; service accounts: Off.
4. Add an Audience protocol mapper to the client's dedicated scope. Set
   **Included Custom Audience** to `gastronomic-costing-api`, enable it for
   access tokens, and disable it for ID tokens and UserInfo.

Do not recreate the Keycloak container just to import the client if it holds
users you want to keep; recreating its ephemeral development database resets
manually created users.

Create two enabled test users in the `gastronomic-costing-local` realm:

1. In Keycloak, open **Users** and choose **Add user**. Create one user for the
   owner test and another for the isolation test. Use `bruno-owner` and
   `bruno-other`; provide first and last names and local placeholder emails
   (`bruno-owner@example.test` and `bruno-other@example.test`). No application
   roles are needed.
2. Open each user's **Credentials**, set a local test password, and turn
   **Temporary** off so Keycloak does not require a password update during the
   token request. Mark the placeholder email verified.
3. Keep these passwords local. Do not add them to the collection,
   `.env.example`, or Git.

### Run the Bruno collection with the CLI

The CLI does not read secrets saved in Bruno Desktop. Create
`bruno/environments/Local.local.bru` with the following variables and replace
the two password placeholders with the local test passwords:

```bru
vars {
  baseUrl: http://localhost:3000
  tokenUrl: http://localhost:8180/realms/gastronomic-costing-local/protocol/openid-connect/token
  brunoClientId: gastronomic-costing-bruno
  currencyCode: ARS
  testUsername: bruno-owner
  testPassword: replace-with-owner-password
  testUsernameB: bruno-other
  testPasswordB: replace-with-other-password
}
```

This local override is ignored by Git. If you changed the API or Keycloak host
ports, update `baseUrl` or `tokenUrl` in this file. From the collection root,
run:

```sh
cd bruno
npx --yes @usebruno/cli@4.4.0 run \
  --env-file environments/Local.local.bru \
  --reporter-skip-all-headers \
  --reporter-skip-body
```

The full run acquires a token for the owner, checks authenticated and
unauthenticated access, creates and reads a business, then switches to user B
for the tenant-isolation checks. The business ID and access tokens are runtime
variables and are not written to the collection.

The test users and isolated database can be reused; reset the database when you
want a clean business-data state. CLI execution is documented for local testing;
CI integration and automated cleanup are not configured.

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
The e2e setup clears business data between tests, so use a dedicated database,
not the development or Bruno database. Create and migrate it once:

```sh
docker compose exec postgres createdb -U gastronomic gastronomic_costing_e2e
export DATABASE_URL='postgresql://gastronomic:local-development-only@localhost:5432/gastronomic_costing_e2e?schema=public'
npm run prisma:deploy
npm run test:e2e
```

The test setup defaults to `gastronomic_costing_e2e` when `DATABASE_URL` is not
set. Keep the explicit export above so Prisma generation and the test runner use
the same isolated database.

## Scope

This repository implements the backend for the approved MVP. Stock management,
sub-recipes, VAT, secondary currencies, and JSON/CSV import/export are not in
the initial release.

## License

GNU General Public License v3.0 only. See [LICENSE](./LICENSE).
