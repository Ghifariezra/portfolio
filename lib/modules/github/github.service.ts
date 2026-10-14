import {
	BaseService,
	type ServiceContext,
	ServiceError,
} from "@lib/core/service";
import type {
	GithubActivityItem,
	GithubContributions,
	GithubProfile,
} from "@lib/shared/types";

const GQL_URL = "https://api.github.com/graphql";
const REST_URL = "https://api.github.com";

const CONTRIB_QUERY = /* GraphQL */ `
	query ($login: String!, $from: DateTime!, $to: DateTime!) {
		user(login: $login) {
			repositoryDiscussions {
				totalCount
			}
			repositoryDiscussionComments {
				totalCount
			}
			contributionsCollection(from: $from, to: $to) {
				totalCommitContributions
				totalPullRequestContributions
				totalIssueContributions
				totalPullRequestReviewContributions
				restrictedContributionsCount
				contributionCalendar {
					totalContributions
					weeks {
						contributionDays {
							date
							contributionCount
							color
							weekday
						}
					}
				}
			}
		}
	}
`;

// BARU: komentar discussion milik user
const DISCUSSION_QUERY = /* GraphQL */ `
	query ($login: String!) {
		user(login: $login) {
			repositoryDiscussionComments(first: 20) {
				nodes {
					id
					url
					createdAt
					discussion {
						title
						repository {
							nameWithOwner
						}
					}
				}
			}
		}
	}
`;

export class GithubService extends BaseService {
	private static instance: GithubService;

	private constructor(ctx: ServiceContext) {
		super(ctx);
	}

	public static getInstance(ctx: ServiceContext): GithubService {
		if (!GithubService.instance) {
			GithubService.instance = new GithubService(ctx);
		}
		return GithubService.instance;
	}

	private get headers(): Record<string, string> {
		return {
			Authorization: `Bearer ${this.env.GITHUB_TOKEN}`,
			"User-Agent": "portfolio-api",
			Accept: "application/vnd.github+json",
		};
	}

	private async rest<T>(path: string): Promise<T> {
		const res = await fetch(`${REST_URL}${path}`, { headers: this.headers });
		if (!res.ok)
			throw new ServiceError(`GitHub REST ${res.status}`, "UPSTREAM");
		return (await res.json()) as T;
	}

	public async getContributions(days = 365): Promise<GithubContributions> {
		const to = new Date();
		const from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000);

		const res = await fetch(GQL_URL, {
			method: "POST",
			headers: { ...this.headers, "Content-Type": "application/json" },
			body: JSON.stringify({
				query: CONTRIB_QUERY,
				variables: {
					login: this.env.GITHUB_USERNAME,
					from: from.toISOString(),
					to: to.toISOString(),
				},
			}),
		});

		if (!res.ok)
			throw new ServiceError(`GitHub GraphQL ${res.status}`, "UPSTREAM");

		// biome-ignore lint/suspicious/noExplicitAny: response GitHub, di-map manual di bawah
		const json: any = await res.json();
		if (json.errors) throw new ServiceError(json.errors[0].message, "UPSTREAM");
		if (!json.data?.user)
			throw new ServiceError("GitHub user not found", "NOT_FOUND");

		const u = json.data.user;
		const c = u.contributionsCollection;
		return {
			total: c.contributionCalendar.totalContributions,
			commits: c.totalCommitContributions,
			pullRequests: c.totalPullRequestContributions,
			issues: c.totalIssueContributions,
			reviews: c.totalPullRequestReviewContributions,
			discussions: u.repositoryDiscussions.totalCount,
			discussionComments: u.repositoryDiscussionComments.totalCount,
			privateContributions: c.restrictedContributionsCount,
			weeks: c.contributionCalendar.weeks.map(
				(w: { contributionDays: unknown[] }) => w.contributionDays,
			),
		};
	}

	// BARU: ambil komentar discussion lewat GraphQL.
	// Kalau gagal, return [] supaya recent activity tetap jalan.
	private async getDiscussionComments(): Promise<GithubActivityItem[]> {
		try {
			const res = await fetch(GQL_URL, {
				method: "POST",
				headers: { ...this.headers, "Content-Type": "application/json" },
				body: JSON.stringify({
					query: DISCUSSION_QUERY,
					variables: { login: this.env.GITHUB_USERNAME },
				}),
			});
			if (!res.ok) return [];

			// biome-ignore lint/suspicious/noExplicitAny: response GitHub, di-map manual di bawah
			const json: any = await res.json();
			// biome-ignore lint/suspicious/noExplicitAny: node GraphQL, di-map manual di bawah
			const nodes: any[] =
				json.data?.user?.repositoryDiscussionComments?.nodes ?? [];

			return nodes.map((n) => ({
				id: `dc-${n.id}`,
				type: "DiscussionCommentEvent",
				repo: n.discussion.repository.nameWithOwner,
				createdAt: n.createdAt,
				action: "created",
				commits: null,
				ref: null,
				title: n.discussion.title,
				url: n.url,
			}));
		} catch {
			return [];
		}
	}

	// DIGANTI: REST events + komentar discussion digabung
	public async getRecentActivity(limit = 10): Promise<GithubActivityItem[]> {
		const [events, comments] = await Promise.all([
			// biome-ignore lint/suspicious/noExplicitAny: event payload beda tiap tipe
			this.rest<any[]>(
				`/users/${this.env.GITHUB_USERNAME}/events/public?per_page=100`,
			),
			this.getDiscussionComments(),
		]);

		const mapped: GithubActivityItem[] = events.map((e) => ({
			id: e.id,
			type: e.type,
			repo: e.repo.name,
			createdAt: e.created_at,
			action: e.payload?.action ?? null,
			commits: e.payload?.size ?? null,
			ref: e.payload?.ref ?? null,
			title:
				e.payload?.pull_request?.title ??
				e.payload?.issue?.title ??
				e.payload?.discussion?.title ??
				null,
			url:
				e.payload?.pull_request?.html_url ??
				e.payload?.comment?.html_url ??
				e.payload?.issue?.html_url ??
				e.payload?.discussion?.html_url ??
				null,
		}));

		return [...mapped, ...comments]
			.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
			.slice(0, limit);
	}

	public async getProfile(): Promise<GithubProfile> {
		// biome-ignore lint/suspicious/noExplicitAny: response GitHub, di-map manual di bawah
		const u = await this.rest<any>(`/users/${this.env.GITHUB_USERNAME}`);
		return {
			login: u.login,
			avatar: u.avatar_url,
			url: u.html_url,
			followers: u.followers,
			following: u.following,
			publicRepos: u.public_repos,
		};
	}
}