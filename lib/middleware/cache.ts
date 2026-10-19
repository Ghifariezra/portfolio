import type { Context, MiddlewareHandler } from "hono";

export interface CacheStore {
    get(key: string): Promise<Response | undefined>;
    put(key: string, response: Response, ttlSeconds: number): Promise<void>;
}

/** Cache API Cloudflare Workers. `caches.default` diakses lazy supaya aman dibuat di global scope. */
export class WorkersCacheStore implements CacheStore {
    private get cache(): Cache {
        return caches.default;
    }

    async get(key: string): Promise<Response | undefined> {
        return this.cache.match(new Request(key));
    }

    async put(key: string, response: Response, ttlSeconds: number): Promise<void> {
        const copy = new Response(response.body, response);
        copy.headers.set("Cache-Control", `public, max-age=${ttlSeconds}`);
        await this.cache.put(new Request(key), copy);
    }
}

export interface CacheOptions {
    store: CacheStore;
    /** TTL (detik) per status code. Status yang tidak terdaftar tidak di-cache. */
    ttlByStatus: Record<number, number>;
    keyFor?: (c: Context) => string;
}

/** Host + path huruf kecil, tanpa query string, supaya `?x=1` tidak bisa melewati cache. */
export function defaultCacheKey(c: Context): string {
    const url = new URL(c.req.url);
    return `${url.origin}${url.pathname.toLowerCase()}`;
}

/**
 * Header yang bergantung pada permintaan (CORS, Vary) tidak boleh ikut tersimpan: kalau tersimpan,
 * respons untuk origin A akan dikirim ke origin B dengan header milik A.
 */
function forStorage(res: Response): Response {
    const copy = new Response(res.body, res);
    for (const name of [...copy.headers.keys()]) {
        if (name === "vary" || name.startsWith("access-control-")) copy.headers.delete(name);
    }
    return copy;
}

async function safeGet(store: CacheStore, key: string): Promise<Response | undefined> {
    try {
        return await store.get(key);
    } catch {
        return undefined; // cache bermasalah dianggap MISS
    }
}

async function safePut(store: CacheStore, key: string, res: Response, ttl: number): Promise<void> {
    try {
        await store.put(key, res, ttl);
    } catch {
        // kegagalan cache tidak boleh merusak respons
    }
}

/** Jalankan di background kalau ada ExecutionContext; kalau tidak (test/Node), kembalikan promise-nya untuk ditunggu. */
function inBackground(c: Context, task: Promise<void>): Promise<void> | undefined {
    try {
        c.executionCtx.waitUntil(task);
        return undefined;
    } catch {
        return task;
    }
}

export function cacheResponses(options: CacheOptions): MiddlewareHandler {
    const { store, ttlByStatus, keyFor = defaultCacheKey } = options;

    return async (c, next) => {
        if (c.req.method !== "GET") {
            await next();
            return;
        }

        const key = keyFor(c);

        const hit = await safeGet(store, key);
        if (hit) {
            const res = new Response(hit.body, hit);
            res.headers.set("X-Cache", "HIT");
            return res;
        }

        await next();

        const ttl = ttlByStatus[c.res.status] ?? 0;
        const snapshot = ttl > 0 ? forStorage(c.res.clone()) : undefined;
        c.header("X-Cache", "MISS");

        if (snapshot) {
            const pending = inBackground(c, safePut(store, key, snapshot, ttl));
            if (pending) await pending;
        }
    };
}
