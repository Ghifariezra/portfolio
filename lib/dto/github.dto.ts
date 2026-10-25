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

export interface RawTreeEntry {
    path: string;
    type: string;
    size?: number;
}

export interface RawTree {
    tree: RawTreeEntry[];
    truncated?: boolean;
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

export interface RawGraphqlResponse<T> {
    data?: T;
    errors?: { message: string }[];
}

export interface RawClosedIssuePr {
    number: number;
    title: string;
    url: string;
    state: string;
    merged: boolean;
    mergedAt: string | null;
    author: { login: string } | null;
}

export interface RawClosedIssue {
    number: number;
    title: string;
    url: string;
    closedAt: string | null;
    stateReason: string | null;
    author: { login: string } | null;
    labels: { nodes: { name: string }[] };
    repository: {
        nameWithOwner: string;
        url: string;
        description: string | null;
        isPrivate: boolean;
        stargazerCount: number;
        primaryLanguage: { name: string } | null;
    };
    closedByPullRequestsReferences: { nodes: RawClosedIssuePr[] };
}

/** Node hasil `search` yang bukan Issue dikembalikan GraphQL sebagai `{}` atau null. */
export interface RawIssueSearch {
    search: { nodes: (RawClosedIssue | Record<string, never> | null)[] };
}

/** Issue yang ditutup oleh sebuah PR; sama seperti RawClosedIssue tapi tanpa daftar PR (PR-nya induknya). */
export type RawClosingIssue = Omit<RawClosedIssue, "closedByPullRequestsReferences">;

/** PR merged milik kita beserta issue yang ia tutup (`Closes #n`). */
export interface RawMergedPr extends RawClosedIssuePr {
    closingIssuesReferences: { nodes: (RawClosingIssue | null)[] };
}

/** Node hasil `search` yang bukan PullRequest dikembalikan GraphQL sebagai `{}` atau null. */
export interface RawPrSearch {
    search: { nodes: (RawMergedPr | Record<string, never> | null)[] };
}

export interface ContributionRepo {
    /** "owner/repo" */
    name: string;
    url: string;
    about: string | null;
    stars: number;
    language: string | null;
}

export interface ContributionPullRequest {
    number: number;
    title: string;
    url: string;
    merged: boolean;
    mergedAt: string | null;
    author: string | null;
}

export interface ClosedIssue {
    number: number;
    title: string;
    url: string;
    closedAt: string;
    author: string | null;
    labels: string[];
    repo: ContributionRepo;
    pullRequests: ContributionPullRequest[];
}

export interface ClosedIssuesResult {
    total: number;
    issues: ClosedIssue[];
}
