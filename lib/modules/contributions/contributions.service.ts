import type {
    ClosedIssue,
    ClosedIssuesResult,
    ContributionPullRequest,
    RawClosedIssue,
    RawClosedIssuePr,
} from "../../dto/github.dto";
import type { GithubClient } from "../github/github.client";

type EvidenceIssue = RawClosedIssue & { closedAt: string };

export class ContributionsService {
    constructor(private readonly client: GithubClient) {}

    async getClosedIssues(login: string): Promise<ClosedIssuesResult> {
        const raw = await this.client.getClosedIssuesAssignedTo(login);

        const issues = raw
            .filter(ContributionsService.isEvidence)
            .map(ContributionsService.toIssue)
            .sort((a, b) => b.closedAt.localeCompare(a.closedAt)); // terbaru dulu

        return { total: issues.length, issues };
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
