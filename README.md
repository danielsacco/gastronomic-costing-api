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
