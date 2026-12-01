# Hosting NextBarrio Parser

This version can be hosted as a small Vercel app.

## Environment variables

Add these variables in the hosting dashboard:

- `CLAUDE_API_KEY`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

Optional:

- `CLAUDE_MODEL` (default: `claude-sonnet-5-5`)
- `CLAUDE_FALLBACK_MODEL` (default: `claude-haiku-5-5`)

For lower-cost parsing, set `CLAUDE_MODEL=claude-haiku-5-5` and
`CLAUDE_FALLBACK_MODEL=claude-sonnet-5-5`.
Remove or update any existing `CLAUDE_MODEL=claude-sonnet-4-5` override:
Sonnet 4.5 was retired on November 30, 2026. Redeploy after changing the code or
hosting environment variables. The fallback handles temporary API failures and
model-not-found errors; authentication and other request errors are returned directly.

Do not upload `config.json`. It contains local secrets and is excluded by `.vercelignore`.

## Workflow after deploy

1. Open the hosted URL.
2. Drag the `Send to NextBarrio` bookmarklet to the bookmarks bar again.
3. Share the hosted URL with the team.
4. Future updates only require redeploying the app. Users do not need a new folder.

## Important security note

The Supabase service-role key must stay server-side only. Never paste it into browser code, a public README, or the bookmarklet.
