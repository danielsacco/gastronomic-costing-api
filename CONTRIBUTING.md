# Contributing

1. Open an issue describing the requirement or defect before starting broad
   work.
2. Keep changes focused on one reviewed outcome and use English in code and
   project documentation.
3. Add or update tests, OpenAPI, and documentation with the behavior.
4. Run formatting, lint, build, unit coverage, and relevant PostgreSQL
   integration tests.
5. Submit a pull request using the repository template. Do not include
   credentials or real user/business data.

Install the local pre-push hook with `npm run hooks:install`. CI is the
authoritative merge gate.
