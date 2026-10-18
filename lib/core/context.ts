import type { AzureEnv, Env as ZodEnv } from "@lib/env";

type Variables = {
    config: ZodEnv;
    azure: AzureEnv;
};

export interface AppContext {
    Bindings: CloudflareBindings;
    Variables: Variables;
}
