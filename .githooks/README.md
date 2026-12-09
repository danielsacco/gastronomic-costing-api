# Git hooks

Run `npm run hooks:install` once after cloning. The configured `pre-push` hook
runs the unit tests and enforces the committed coverage thresholds. Git hooks
are a local safeguard; GitHub Actions remains the required merge check.
