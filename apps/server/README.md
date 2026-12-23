# Portfolio API

Hono API on Cloudflare Workers (`portfolio-api`, served at `api.ezdev.xyz`) with Supabase. It serves portfolio content, the admin CRUD, live GitHub data, resolved open-source issues, and Microsoft Store analytics.

## Routes

| Path                             | Auth         | Purpose                     |
| -------------------------------- | ------------ | --------------------------- |
| `/health`                        | none         | Health check                |
| `/api/v1/public/*`               | none         | Portfolio content           |
| `/api/v1/admin/*`                | Bearer token | Admin CRUD                  |
| `/projects/:repo`                | none         | GitHub repository details   |
| `/contributions/issues`          | none         | Resolved open-source issues |
| `/azure/apps/:storeId/analytics` | none         | Microsoft Store analytics   |

## Development

From the repository root:

```bash
bun install
bun run dev:server
bun run test
bun run typecheck
```

Local secrets go in `apps/server/.dev.vars`; the accepted variables are defined in `lib/env.ts`. Never commit this file.

## Deployment

Pushes to `main` that touch the server are deployed by `deploy-server.yml`. Runtime secrets are stored on the Worker in Cloudflare.
