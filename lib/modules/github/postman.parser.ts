import type { PostmanCollection, PostmanNode, PostmanRequestNode } from "@lib/dto/postman.dto";

// Parser longgar untuk Postman Collection v2.x: bentuk url, body, dan description-nya bervariasi antar export,
// jadi dinormalisasi manual alih-alih skema zod yang kaku.

type Json = Record<string, unknown>;

const isObj = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : undefined);
const text = (v: unknown) => str(v) ?? (isObj(v) ? str(v.content) : undefined);
const joinLines = (v: unknown) =>
    Array.isArray(v) ? v.filter((l): l is string => typeof l === "string").join("\n") : (str(v) ?? "");

function parseBody(body: unknown): PostmanRequestNode["body"] {
    if (!isObj(body)) return undefined;
    const mode = body.mode;

    if (mode === "raw") {
        const raw = str(body.raw);
        if (!raw) return undefined;
        const lang = isObj(body.options) && isObj(body.options.raw) ? str(body.options.raw.language) : undefined;
        return { lang: lang ?? "text", code: raw };
    }

    if (mode === "urlencoded" || mode === "formdata") {
        const params = body[mode];
        if (!Array.isArray(params)) return undefined;
        const code = params
            .filter(isObj)
            .map((p) => `${str(p.key) ?? ""}: ${str(p.value) ?? ""}`)
            .join("\n");
        return code ? { lang: "text", code } : undefined;
    }

    return undefined;
}

function parseScript(events: unknown, listen: string): string | undefined {
    if (!Array.isArray(events)) return undefined;
    const code = events
        .filter(isObj)
        .filter((e) => e.listen === listen)
        .map((e) => (isObj(e.script) ? joinLines(e.script.exec) : ""))
        .filter(Boolean)
        .join("\n\n");
    return code || undefined;
}

function parseNode(raw: unknown): PostmanNode | null {
    if (!isObj(raw)) return null;
    const name = str(raw.name) ?? "Untitled";

    if (Array.isArray(raw.item)) {
        const items = parseNodes(raw.item);
        return { kind: "folder", name, description: text(raw.description), items, requestCount: countRequests(items) };
    }

    const req = isObj(raw.request) ? raw.request : undefined;
    const rawUrl = typeof raw.request === "string" ? raw.request : req?.url;
    const url = typeof rawUrl === "string" ? rawUrl : isObj(rawUrl) ? (str(rawUrl.raw) ?? "") : "";
    const headerList = req?.header;

    return {
        kind: "request",
        name,
        method: (req && str(req.method))?.toUpperCase() ?? "GET",
        url,
        description: req ? text(req.description) : undefined,
        headers: Array.isArray(headerList)
            ? headerList
                  .filter(isObj)
                  .filter((h) => !h.disabled)
                  .map((h) => ({ key: str(h.key) ?? "", value: str(h.value) ?? "" }))
            : [],
        body: parseBody(req?.body),
        tests: parseScript(raw.event, "test"),
        prerequest: parseScript(raw.event, "prerequest"),
    };
}

function parseNodes(raw: unknown[]): PostmanNode[] {
    return raw.map(parseNode).filter((n): n is PostmanNode => n !== null);
}

function countRequests(nodes: PostmanNode[]): number {
    return nodes.reduce((sum, n) => sum + (n.kind === "folder" ? n.requestCount : 1), 0);
}

/** null kalau bentuknya bukan Postman collection. */
export function parseCollection(raw: unknown): PostmanCollection | null {
    if (!isObj(raw) || !Array.isArray(raw.item)) return null;
    const info = isObj(raw.info) ? raw.info : undefined;
    const items = parseNodes(raw.item);

    return {
        name: (info && str(info.name)) ?? "Postman collection",
        description: info ? text(info.description) : undefined,
        variables: Array.isArray(raw.variable)
            ? raw.variable
                  .filter(isObj)
                  .map((v) => ({
                      key: str(v.key) ?? str(v.id) ?? "",
                      value: v.value == null ? "" : typeof v.value === "string" ? v.value : JSON.stringify(v.value),
                  }))
                  .filter((v) => v.key)
            : [],
        items,
        requestCount: countRequests(items),
    };
}
