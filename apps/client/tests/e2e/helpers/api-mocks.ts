import type { Page, Route } from "@playwright/test";

// Backend bisa beda origin dari app (production), jadi response mock harus ikut mengizinkan CORS
const CORS_HEADERS = { "access-control-allow-origin": "*" };

// Segmen ini selalu ada di endpoint portfolio, apa pun isi VITE_API_URL
// (mis. "/api/api/v1/public/..." lewat proxy dev, atau "/api/v1/public/..." di URL Worker)
const PUBLIC = "/api/v1/public";

// Request dokumen halaman (/projects/<slug>) jangan ikut dicegat, hanya fetch/xhr
const isApiCall = (route: Route) => ["fetch", "xhr"].includes(route.request().resourceType());

/**
 * route.fetch() jalan di Node.js, yang tidak bisa men-decompress zstd.
 * Firefox mengiklankan zstd di Accept-Encoding, jadi server membalas dengan zstd
 * dan response.json() akan mem-parse bytes mentah (SyntaxError).
 * Paksa encoding yang didukung Node supaya body selalu bisa dibaca.
 */
const fetchDecodable = (route: Route) =>
    route.fetch({
        timeout: 20_000,
        headers: {
            ...route.request().headers(),
            "accept-encoding": "gzip, deflate, br",
        },
    });

/**
 * Fulfill dengan body JSON baru berdasarkan response asli.
 * Header content-encoding dan content-length dibuang karena body baru berupa JSON polos
 * (tidak terkompresi) dengan panjang yang berbeda dari response asli.
 */
function fulfillPatchedJson(route: Route, response: Awaited<ReturnType<typeof fetchDecodable>>, json: unknown) {
    const headers = { ...response.headers() };
    delete headers["content-encoding"];
    delete headers["content-length"];

    return route.fulfill({ response, headers, json });
}

/** GET .../api/v1/public/projects */
export const isProjectsList = (url: URL) => url.pathname.replace(/\/+$/, "").endsWith(`${PUBLIC}/projects`);

/** GET .../api/v1/public/certifications */
export const isCertificationsList = (url: URL) => url.pathname.replace(/\/+$/, "").endsWith(`${PUBLIC}/certifications`);

/** GET .../api/v1/public/skills */
export const isSkillsList = (url: URL) => url.pathname.replace(/\/+$/, "").endsWith(`${PUBLIC}/skills`);

/** GET .../api/v1/public/projects/<slug> */
export const isProjectDetail = (url: URL) => url.pathname.includes(`${PUBLIC}/projects/`);

/** GET <API_BASE_URL>/projects/<repo>: data live GitHub, tanpa prefix /api/v1/public */
export const isGithubRepo = (url: URL) =>
    !url.pathname.includes(`${PUBLIC}/`) && /\/projects\/[^/]+/.test(url.pathname);

/** GET .../api/v1/public/apps */
export const isAppsList = (url: URL) => url.pathname.replace(/\/+$/, "").endsWith(`${PUBLIC}/apps`);

/** GET <API_BASE_URL>/azure/apps/<storeId>/analytics: data Microsoft Partner Center, tanpa prefix /api/v1/public */
export const isStoreAnalytics = (url: URL) => /\/azure\/apps\/[^/]+\/analytics\/?$/.test(url.pathname);

/** GET <API_BASE_URL>/contributions/issues: data live GitHub, tanpa prefix /api/v1/public */
export const isContributions = (url: URL) => url.pathname.replace(/\/+$/, "").endsWith("/contributions/issues");

/** Response valid untuk "belum ada kontribusi". */
export const EMPTY_CONTRIBUTIONS = { total: 0, issues: [] };

export const SAMPLE_CERTIFICATIONS_RESPONSE = {
    data: [
        {
            id: "e2e-certification",
            education_id: null,
            name: "E2E Certification",
            issuer: "Test issuer",
            issued_date: "2025-01-01",
            expires_date: null,
            credential_id: null,
            credential_url: null,
            report_url: null,
            summary: null,
            sort_order: 0,
        },
    ],
};

export const SAMPLE_SKILLS_RESPONSE = {
    data: [{ id: "e2e-skill", name: "Playwright", category: "Testing", sort_order: 0 }],
};

export const SAMPLE_PROJECT = {
    id: "e2e-project",
    slug: "e2e-project",
    github_repo: null,
    title: "E2E project",
    description: "Stable project data for browser tests.",
    repo_url: "https://github.com/example/e2e-project",
    live_url: "https://example.com/e2e-project",
    image_url: null,
    status: "completed",
    featured: true,
    sort_order: 0,
    start_date: "2025-01-01",
    end_date: null,
    bullets: [],
    skills: [],
};

/** Ganti response endpoint yang cocok dengan status dan body tertentu. */
export async function mockResponse(page: Page, match: (url: URL) => boolean, status: number, body: unknown) {
    await page.route(match, (route) => {
        if (!isApiCall(route)) return route.fallback();
        return route.fulfill({ status, headers: CORS_HEADERS, json: body });
    });
}

export async function mockProjectsList(page: Page) {
    await mockResponse(page, isProjectsList, 200, { data: [SAMPLE_PROJECT] });
}

export async function mockProjectData(page: Page) {
    await mockProjectsList(page);
    await mockResponse(page, isProjectDetail, 200, { data: SAMPLE_PROJECT });
}

/**
 * Use stable project data and set `github_repo` so the GitHub section is rendered.
 */
export async function forceGithubRepo(page: Page, repo = "octocat/hello-world") {
    await mockResponse(page, isProjectDetail, 200, { data: { ...SAMPLE_PROJECT, github_repo: repo } });
}

/**
 * Ambil response list app yang asli, lalu timpa field app PERTAMA (mis. status dan store ID),
 * supaya kartu pertama pasti berada di kondisi yang mau diuji, apa pun isi data aslinya.
 */
export async function patchFirstApp(page: Page, overrides: Record<string, unknown>) {
    await page.route(isAppsList, async (route) => {
        if (!isApiCall(route)) return route.fallback();

        const response = await fetchDecodable(route);
        if (!response.ok()) return route.fulfill({ response });

        const body = (await response.json()) as { data: Record<string, unknown>[] };
        const [first, ...rest] = body.data;
        if (!first) return route.fulfill({ response });

        return fulfillPatchedJson(route, response, { ...body, data: [{ ...first, ...overrides }, ...rest] });
    });
}

/** Buang <script id="__SEED__"> sebelum main.tsx jalan, supaya query benar-benar fetch dan kena mock. */
export async function disableSeed(page: Page) {
    await page.addInitScript(() => {
        const remove = () => document.getElementById("__SEED__")?.remove();
        remove();
        new MutationObserver(remove).observe(document, { childList: true, subtree: true });
    });
}
