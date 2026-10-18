import type { Env as ZodEnv } from "@lib/env";

type Variables = {
    config: ZodEnv;
};

export interface AppContext {
    Bindings: CloudflareBindings;
    Variables: Variables;
}
