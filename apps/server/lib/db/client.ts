/** biome-ignore-all lint/suspicious/noExplicitAny: supabase-js tanpa generated types tidak bisa menginfer query builder dinamis */
import type { PortfolioEnv } from "@lib/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const DB_SCHEMA = "portfolio_v2";

export type Db = SupabaseClient<any, any, any>;
export type Row = Record<string, any>;

/** Dibuat per request (Workers tidak boleh menyimpan state koneksi antar request). */
export function createDb(env: Pick<PortfolioEnv, "SUPABASE_URL" | "SUPABASE_SERVICE_ROLE_KEY">): Db {
    return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
        db: { schema: DB_SCHEMA },
        auth: { persistSession: false, autoRefreshToken: false },
    }) as unknown as Db;
}
