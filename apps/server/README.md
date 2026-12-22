# Portfolio API

A small **Hono** API on **Cloudflare Workers** for a portfolio site. It currently does two things: it fetches public GitHub repository data (description, topics, languages as percentages, contributors, raw README), and it fetches Microsoft Store acquisition analytics (total installs and installs per country) for published apps. Both are reshaped into one JSON response each and cached.

> **Status:** rewritten from scratch. The legacy code (user/auth, blog, project, resume, etc.) has been removed from this branch and is still available in git history. Right now three endpoints exist: `/health`, `/projects/:repo`, and `/azure/apps/:storeId/analytics`.

## Current features

### GitHub projects

- **`GET /projects/:repo`** fetches a public repo owned by `GITHUB_USERNAME`, combining 4 GitHub API calls (repo, README, languages, contributors) into one response.
- **Public repos only.** Private repos, nonexistent repos, and repos with a missing `visibility` field are treated as `404`.
- **The owner always comes from env, never from the URL.** The endpoint cannot be used by others as a generic GitHub proxy.
- **Repo name validation** (`/^(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/`). Invalid names are rejected with `400` without touching GitHub, and path segments are encoded before being sent upstream.

### Microsoft Store analytics

- **`GET /azure/apps/:storeId/analytics`** gets an access token from Azure AD (client credentials, form-encoded request), then calls the Partner Center `appacquisitions` report twice in parallel: once as a timeline (for the total) and once grouped by `market` (for regions).
- **Fixed 5-year window** ending today. There are no date query parameters, because the cache key ignores the query string.
- **Regions are merged by country name** (market codes are converted with `Intl.DisplayNames`), sorted by installs, with an integer percentage of the total. An unrecognised code is kept as-is and a missing one is labelled `Unknown`.
- **Store ID validation** (12 alphanumeric characters). Invalid IDs are rejected with `400` without calling Microsoft, and valid IDs are upper-cased before use.
- **Access token is cached in memory** (per Worker isolate) and refreshed 5 minutes before it expires. The token is fetched once per request, not once per analytics call.
- **Failures are not hidden.** A failed token or analytics call becomes `502`; it is never reported as zero installs. `dataFreshnessAt` is `null` when Microsoft does not send a timestamp.

### Shared behaviour

- **Response cache** via a custom middleware (`cacheResponses`) with a per-status TTL. Only `GET` is cached, and `400`, `500`, and `502` are never cached:

    | Endpoint                         | `200`      | `404`    |
    | -------------------------------- | ---------- | -------- |
    | `/projects/:repo`                | 10 minutes | 1 minute |
    | `/azure/apps/:storeId/analytics` | 1 hour     | 1 minute |

    Responses carry an `X-Cache: HIT` or `MISS` header. The cache key is the origin plus the lowercased path, without the query string, so `?cachebust=1` cannot bypass the cache. If the cache store fails, the request is still served as a MISS.
- **Env validation with Zod.** GitHub/Supabase variables and Azure variables are validated by separate schemas, so a missing Azure credential does not break `/projects/:repo` (and the other way around). An incomplete configuration produces a `500`.
- **Upstream errors are mapped explicitly.** A GitHub or Azure failure becomes `502 upstream error`; any other error becomes `500 internal error`.

## Endpoints

| Method | Path                             | Description                                       |
| ------ | -------------------------------- | ------------------------------------------------- |
| `GET`  | `/health`                        | Returns `{ "ok": true }`                          |
| `GET`  | `/projects/:repo`                | Public repo data owned by `GITHUB_USERNAME`       |
| `GET`  | `/azure/apps/:storeId/analytics` | Microsoft Store acquisition analytics for one app |

### Example `GET /projects/:repo` response

```json
{
    "name": "qa-mini-bootcamp-digtal-skola",
    "url": "https://github.com/Ghifariezra/qa-mini-bootcamp-digtal-skola",
    "about": "QA repo",
    "homepage": null,
    "topics": ["qa"],
    "license": "NOASSERTION",
    "stars": 2,
    "forks": 0,
    "archived": false,
    "isFork": false,
    "defaultBranch": "main",
    "pushedAt": "2026-10-01T00:00:00Z",
    "languages": [{ "name": "JavaScript", "percent": 52.6 }, { "name": "HTML", "percent": 42.8 }],
    "contributors": [{ "login": "Ghifariezra", "avatarUrl": "…", "url": "…", "contributions": 10 }],
    "readme": "# Hello"
}
```

Languages are sorted by percentage, highest first. `readme` is `null` when the repo has no README, and `contributors` is an empty array for an empty repo. The values above come from test fixtures.

### Example `GET /azure/apps/:storeId/analytics` response

```json
{
    "applicationId": "9NBLGGH4NNS1",
    "range": { "startDate": "2021-10-19", "endDate": "2026-10-19" },
    "totalInstalls": 100,
    "topRegions": [
        { "market": "Indonesia", "installCount": 70, "percentage": 70 },
        { "market": "United States", "installCount": 30, "percentage": 30 }
    ],
    "dataFreshnessAt": "2026-10-18T00:00:00Z"
}
```

The values above come from test fixtures.

### Status codes

| Code  | When                                                                          |
| ----- | ----------------------------------------------------------------------------- |
| `200` | Data found                                                                    |
| `400` | Invalid repo name or Store ID                                                 |
| `404` | GitHub: repo does not exist or is not public. Azure: Microsoft answered `404` |
| `500` | Env missing or invalid, or an internal error                                  |
| `502` | GitHub API or Azure/Microsoft API failed                                      |

## Tech stack

- [Hono](https://hono.dev) on Cloudflare Workers (`nodejs_compat`)
- TypeScript (strict) and [Zod](https://zod.dev) for env validation
- [Vitest](https://vitest.dev) with `@cloudflare/vitest-plugin` to run tests in the Workers runtime
- [Biome](https://biomejs.dev) for linting and formatting
- pnpm as the package manager

## Project structure

```
src/
  index.ts                  # Worker entry: export default createApp()
  app.ts                    # createApp(): /health, /projects, /azure/apps, error handler
lib/
  core/                     # AppContext, Fetch (base HTTP client: get, post, postForm)
  dto/                      # github.dto.ts, azure.dto.ts
  env.ts                    # Zod schemas + parseEnv / parseAzureEnv
  middleware/
    cache.ts                # cacheResponses + WorkersCacheStore
    config.ts               # parse env -> c.var.config / c.var.azure
  modules/
    github/                 # client, service, controller, routes
    azure/                  # client, service, controller, routes
tests/                      # unit and route tests (in-memory cache store for tests)
```

Request flow (both modules): `routes` → `cacheResponses` → `config` → `controller` → `service` → `client` → upstream API.

A few design decisions visible in the code:

- `createApp({ cacheStore })` accepts the cache store from outside. Production uses `WorkersCacheStore` (Cloudflare Cache API); tests use `MemoryCacheStore`, so cached results don't leak between tests.
- Clients accept a replaceable `fetchFn`, so services can be tested without a network. `AzureClient` also accepts an injectable token cache and clock.
- Controllers accept a service factory, so they can be tested without creating real clients.

## Running locally

Prerequisites: Node.js and pnpm.

```bash
pnpm install
```

Create a `.dev.vars` file (the format read by `wrangler dev`):

```ini
GITHUB_TOKEN=ghp_xxx
GITHUB_USERNAME=your-github-username
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=xxx
JWT_SECRET=at-least-32-characters-xxxxxxxxxxxx
ALLOWED_ORIGINS=
APP_ENV=development
TENANT_ID=xxx
GRANT_TYPE=client_credentials
CLIENT_ID=xxx
CLIENT_SECRET=xxx
RESOURCE=https://manage.devcenter.microsoft.com
```

```bash
pnpm dev
curl http://localhost:8787/health
curl http://localhost:8787/projects/your-repo-name
curl http://localhost:8787/azure/apps/YOUR12CHARID/analytics
```

### Environment variables

| Variable                    | Used by        | Required           | Description                                      |
| --------------------------- | -------------- | ------------------ | ------------------------------------------------ |
| `GITHUB_TOKEN`              | `/projects`    | yes                | GitHub token, must not be empty                  |
| `GITHUB_USERNAME`           | `/projects`    | yes                | Owner of the repos this API is allowed to expose |
| `SUPABASE_URL`              | none yet       | yes                | Must be a valid URL                              |
| `SUPABASE_SERVICE_ROLE_KEY` | none yet       | yes                | Must not be empty                                |
| `JWT_SECRET`                | none yet       | yes                | At least 32 characters                           |
| `ALLOWED_ORIGINS`           | none yet       | no                 | Defaults to an empty string                      |
| `APP_ENV`                   | validated only | no                 | `development` (default) or `production`          |
| `TENANT_ID`                 | `/azure`       | yes (for `/azure`) | Azure AD tenant                                  |
| `GRANT_TYPE`                | `/azure`       | yes (for `/azure`) | e.g. `client_credentials`                        |
| `CLIENT_ID`                 | `/azure`       | yes (for `/azure`) | Azure AD application ID                          |
| `CLIENT_SECRET`             | `/azure`       | yes (for `/azure`) | Azure AD client secret                           |
| `RESOURCE`                  | `/azure`       | yes (for `/azure`) | Token audience for the Partner Center API        |

> **Honest note:** `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `JWT_SECRET` are not used by any endpoint yet, but the main env schema validates all of them together. As a result, `GET /projects/:repo` still returns `500` if any of them is missing or invalid. The Azure variables are validated separately and only affect `/azure` routes.

## Scripts

| Command                     | Purpose                                         |
| --------------------------- | ----------------------------------------------- |
| `pnpm dev`                  | Run `wrangler dev`                              |
| `pnpm test`                 | Run Vitest once                                 |
| `pnpm test:watch`           | Run Vitest in watch mode                        |
| `pnpm test:serial`          | Run tests with a single worker and no isolation |
| `pnpm test:shuffle`         | Run tests in random order                       |
| `pnpm typecheck`            | `tsc --noEmit`                                  |
| `pnpm check`                | Biome lint + format check                       |
| `pnpm fix`                  | Biome check with auto-fix                       |
| `pnpm format` / `pnpm lint` | Format or lint only                             |
| `pnpm cf-typegen`           | Regenerate Worker binding types                 |
| `pnpm deploy`               | `wrangler deploy --minify`                      |

## Testing

Tests run in the Workers runtime (Miniflare) via `@cloudflare/vitest-plugin`. All Microsoft and GitHub calls are mocked; the suite does not touch the network. Coverage:

- **Health**: `/health` returns `200` and `{ ok: true }`.
- **Env**: defaults, empty `GITHUB_TOKEN` rejected, non-URL `SUPABASE_URL` rejected, the `JWT_SECRET` boundary (31 chars rejected, 32 accepted), unknown `APP_ENV` rejected, and `parseAzureEnv` (complete env accepted, each variable rejected when empty or missing, non-Azure variables dropped, no GitHub/Supabase variable required).
- **GithubService / GithubClient**: repo data mapping, language ordering, private repos or missing `visibility` returning `null`, `404` returning `null`, upstream errors becoming `GithubApiError`, README `404` becoming `null`, contributors `204` becoming an empty array, plus bearer token and path encoding.
- **GithubController**: invalid repo name returns `400` without creating a service, `404` when the service returns `null`, and the owner is taken from env, not from the URL.
- **`/projects/:repo` route**: `200`, `404`, `400` without calling GitHub, `502`, and `500` when env is incomplete.
- **AzureService / AzureClient**: install totals, regions merged by country name and sorted, the 5-year window, empty Microsoft responses, unknown or missing market codes, `404` returning `null`, upstream and token failures becoming `AzureApiError`, the form-encoded token request, one token fetch shared by both analytics calls, and token reuse until 5 minutes before expiry.
- **AzureController**: invalid Store ID returns `400` without creating a service, `404` when the service returns `null`, the Azure env from context reaches the service, the ID is upper-cased, and the Store ID format check.
- **`/azure/apps/:storeId/analytics` route**: `200`, `400` without calling Microsoft, `404`, `502`, `500` when Azure env is incomplete, HIT on a repeat request (case-insensitive ID), and failures not cached.
- **Cache middleware**: HIT/MISS, different paths get separate entries, query string ignored, path is case-insensitive, expiry exactly at the TTL (599s HIT, 600s MISS for `200`; 59s and 60s for `404`), `400`/`500`/`502` never cached, non-GET requests bypass the cache, and requests are still served when the cache store errors.

## Deployment

`wrangler.jsonc` points the `portfolio-api` Worker at the custom domain `api.ezdev.xyz` with observability enabled. The variables above must be set as secrets/vars in Cloudflare before deploying:

```bash
pnpm deploy
```

## Not yet implemented

- Authentication and the other endpoints from the old version (blog, resume, messages, etc.) have not been rewritten.
- **`/azure/apps/:storeId/analytics` has no authentication.** Anyone who knows a valid Store ID can read that app's analytics. Only the ID format is validated; Microsoft decides which apps the credentials can see.
- Joining Store analytics with an app list from the database (as the old version did) is not implemented.
- There is no rate limiting. Protection against excess upstream calls currently comes only from caching and input validation.
- CORS is not configured in the new version. `ALLOWED_ORIGINS` is only validated in the env schema and is not used by any middleware yet.
