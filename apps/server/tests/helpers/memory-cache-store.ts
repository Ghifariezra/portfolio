import type { CacheStore } from "@lib/middleware/cache";

interface Entry {
    body: string;
    status: number;
    headers: [string, string][];
    expiresAt: number;
}

export class MemoryCacheStore implements CacheStore {
    private readonly entries = new Map<string, Entry>();
    private nowMs = 0;

    advance(seconds: number): void {
        this.nowMs += seconds * 1000;
    }

    get size(): number {
        return this.entries.size;
    }

    async get(key: string): Promise<Response | undefined> {
        const entry = this.entries.get(key);
        if (!entry || entry.expiresAt <= this.nowMs) return undefined;
        return new Response(entry.body, { status: entry.status, headers: entry.headers });
    }

    async put(key: string, response: Response, ttlSeconds: number): Promise<void> {
        this.entries.set(key, {
            body: await response.text(),
            status: response.status,
            headers: [...response.headers.entries()],
            expiresAt: this.nowMs + ttlSeconds * 1000,
        });
    }
}
