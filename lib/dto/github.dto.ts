export interface RawRepo {
    name: string;
    html_url: string;
    description: string | null;
    homepage: string | null;
    topics?: string[];
    license: { spdx_id: string } | null;
    stargazers_count: number;
    forks_count: number;
    archived: boolean;
    fork: boolean;
    private: boolean;
    visibility?: string;
    default_branch: string;
    pushed_at: string;
}

export interface RawContributor {
    login: string;
    avatar_url: string;
    html_url: string;
    contributions: number;
}

export interface RepoLanguage {
    name: string;
    percent: number;
}

export interface RepoContributor {
    login: string;
    avatarUrl: string;
    url: string;
    contributions: number;
}

export interface PublicRepo {
    name: string;
    url: string;
    about: string | null;
    homepage: string | null;
    topics: string[];
    license: string | null;
    stars: number;
    forks: number;
    archived: boolean;
    isFork: boolean;
    defaultBranch: string;
    pushedAt: string;
    languages: RepoLanguage[];
    contributors: RepoContributor[];
    readme: string | null;
}
