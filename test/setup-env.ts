process.env.DATABASE_URL ??=
  'postgresql://gastronomic:local-development-only@localhost:5432/gastronomic_costing_e2e?schema=public';
process.env.OIDC_ISSUER ??=
  'http://localhost:8180/realms/gastronomic-costing-local';
process.env.OIDC_JWKS_URI ??=
  'http://localhost:8180/realms/gastronomic-costing-local/protocol/openid-connect/certs';
process.env.OIDC_AUDIENCE ??= 'gastronomic-costing-api';
process.env.WEB_ORIGIN ??= 'http://localhost:5173';
