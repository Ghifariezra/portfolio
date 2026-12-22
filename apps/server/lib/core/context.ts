import type { AzureEnv, GithubEnv } from "@lib/env";
import type { PortfolioContainer } from "@lib/modules/portfolio/portfolio.container";

type Variables = {
    github: GithubEnv;
    azure: AzureEnv;
    container: PortfolioContainer;
};

export interface AppContext {
    Bindings: CloudflareBindings;
    Variables: Variables;
}
