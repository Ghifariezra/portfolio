import type { AzureEnv, Env as ZodEnv } from "@lib/env";
import type { PortfolioContainer } from "@lib/modules/portfolio/portfolio.container";

type Variables = {
    config: ZodEnv;
    azure: AzureEnv;
    container: PortfolioContainer;
};

export interface AppContext {
    Bindings: CloudflareBindings;
    Variables: Variables;
}
