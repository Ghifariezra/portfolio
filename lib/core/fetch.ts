export type FetchFn = typeof fetch;

export class Fetch {
    constructor(private readonly fetchFn: FetchFn = (input, init) => fetch(input, init)) {}

    protected get(url: string | URL, headers: Record<string, string> = {}): Promise<Response> {
        return this.request(url, "GET", headers);
    }

    protected post(url: string | URL, body: unknown, headers: Record<string, string> = {}): Promise<Response> {
        return this.request(url, "POST", headers, body);
    }

    protected async json<T>(res: Response): Promise<T> {
        return (await res.json()) as T;
    }

    private request(
        url: string | URL,
        method: "GET" | "POST",
        headers: Record<string, string>,
        body?: unknown,
    ): Promise<Response> {
        const hasBody = body !== undefined;
        return this.fetchFn(url.toString(), {
            method,
            headers: {
                ...(hasBody ? { "Content-Type": "application/json" } : {}),
                ...headers,
            },
            body: hasBody ? JSON.stringify(body) : undefined,
        });
    }
}
