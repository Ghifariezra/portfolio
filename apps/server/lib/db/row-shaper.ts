import type { Row } from "./client";

export interface RelationKeys {
    skills?: string;
    bullets?: string;
}

export const bySort = (a: Row, b: Row): number => (a.sort_order ?? 0) - (b.sort_order ?? 0);
export const byName = (a: Row, b: Row): number => String(a.name).localeCompare(String(b.name));

export const sortedBullets = (rows: Row[] | null | undefined): string[] =>
    [...(rows ?? [])].sort(bySort).map((b) => b.content as string);

/** Urutkan junction table berdasarkan sort_order lalu ambil objek di dalam `key`. */
export const orderedLinks = (links: Row[] | null | undefined, key: string): Row[] =>
    [...(links ?? [])]
        .sort(bySort)
        .map((l) => l[key])
        .filter(Boolean);

export const linkedSkillNames = (links: Row[] | null | undefined): string[] =>
    (links ?? []).map((l) => l.skills?.name).filter(Boolean) as string[];

/**
 * Ratakan hasil nested select:
 *   experience_skills:[{skills:{..}}]            -> skills:[{..}]
 *   experience_bullets:[{content,sort_order}]    -> bullets:["..."]
 */
export function flattenRelations(row: Row, keys: RelationKeys): Row {
    const out: Row = { ...row };

    if (keys.skills) {
        const links: Row[] = out[keys.skills] ?? [];
        delete out[keys.skills];
        out.skills = links
            .map((l) => l.skills)
            .filter(Boolean)
            .sort(byName);
    }

    if (keys.bullets) {
        const rows: Row[] = out[keys.bullets] ?? [];
        delete out[keys.bullets];
        out.bullets = sortedBullets(rows);
    }

    return out;
}
