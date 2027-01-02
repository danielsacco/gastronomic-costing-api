#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repo_root"

if [[ ! -f .env ]]; then
  cp .env.example .env
  printf 'Created .env from .env.example. Review local settings if needed.\n'
fi

if [[ ! -x node_modules/.bin/prisma ]]; then
  printf 'Dependencies are not installed. Run npm ci first.\n' >&2
  exit 1
fi

docker compose up --detach --wait --wait-timeout 60 postgres keycloak
npm run prisma:generate
npm run prisma:deploy

exec npm run start:dev
