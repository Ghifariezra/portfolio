import type {
    ClosedIssue,
    ClosedIssuesResult,
    ContributionPullRequest,
    RawClosedIssue,
    RawClosedIssuePr,
    RawClosingIssue,
    RawMergedPr,
} from "../../dto/github.dto";
import type { GithubClient } from "../github/github.client";

type EvidenceIssue = RawClosedIssue & { closedAt: string };

export class ContributionsService {
    constructor(private readonly client: GithubClient) {}

    async getClosedIssues(login: string): Promise<ClosedIssuesResult> {
        // Dua sumber: issue yang di-assign ke kita, dan issue yang ditutup oleh PR merged kita.
        // Sumber kedua perlu karena banyak maintainer menutup issue lewat PR tanpa meng-assign kontributor.
        const [assigned, mergedPrs] = await Promise.all([
            this.client.getClosedIssuesAssignedTo(login),
            this.client.getMergedPullRequestsBy(login),
        ]);

        const issues = ContributionsService.combine(assigned, mergedPrs)
            .filter(ContributionsService.isEvidence)
            .map(ContributionsService.toIssue)
            .sort((a, b) => b.closedAt.localeCompare(a.closedAt)); // terbaru dulu

        return { total: issues.length, issues };
    }

    /**
     * Gabungkan kedua sumber jadi satu daftar issue, unik per "owner/repo#number".
     * Daftar PR tiap issue digabung dan di-dedupe berdasarkan URL. PR tanpa issue tidak menghasilkan entri.
     */
    private static combine(assigned: RawClosedIssue[], mergedPrs: RawMergedPr[]): RawClosedIssue[] {
        const byKey = new Map<string, RawClosedIssue>();

        const add = (issue: RawClosingIssue, linked: RawClosedIssuePr[]) => {
            const key = `${issue.repository.nameWithOwner}#${issue.number}`;
            const existing = byKey.get(key);

            const prs = [...(existing?.closedByPullRequestsReferences.nodes ?? [])];
            for (const pr of linked) {
                if (!prs.some((p) => p.url === pr.url)) prs.push(pr);
            }

            const base: RawClosingIssue = existing ?? issue;
            byKey.set(key, { ...base, closedByPullRequestsReferences: { nodes: prs } });
        };

        for (const issue of assigned) add(issue, issue.closedByPullRequestsReferences.nodes);

        for (const { closingIssuesReferences, ...pr } of mergedPrs) {
            for (const issue of closingIssuesReferences.nodes) {
                if (issue) add(issue, [pr]);
            }
        }

        return [...byKey.values()];
    }

    // Repo privat tidak boleh bocor walau token bisa melihatnya; "not planned" bukan pekerjaan yang selesai.
    private static isEvidence(i: RawClosedIssue): i is EvidenceIssue {
        return !i.repository.isPrivate && i.closedAt !== null && i.stateReason !== "NOT_PLANNED";
    }

    private static toIssue(i: EvidenceIssue): ClosedIssue {
        return {
            number: i.number,
            title: i.title,
            url: i.url,
            closedAt: i.closedAt,
            author: i.author?.login ?? null,
            labels: i.labels.nodes.map((l) => l.name),
            repo: {
                name: i.repository.nameWithOwner,
                url: i.repository.url,
                about: i.repository.description,
                stars: i.repository.stargazerCount,
                language: i.repository.primaryLanguage?.name ?? null,
            },
            pullRequests: i.closedByPullRequestsReferences.nodes.map(ContributionsService.toPullRequest),
        };
    }

    private static toPullRequest(pr: RawClosedIssuePr): ContributionPullRequest {
        return {
            number: pr.number,
            title: pr.title,
            url: pr.url,
            merged: pr.merged,
            mergedAt: pr.mergedAt,
            author: pr.author?.login ?? null,
        };
    }
}
