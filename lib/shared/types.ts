export type UUID = string;

export interface UserObject {
	id: UUID;
	username: string;
	email: string;
	role: string;
	about_me: string | null;
	fullname: string | null;
	image: string | null;
	cv_url: string | null;
	linkedin: string | null;
	github: string | null;
	created_at: string;
	updated_at: string;
}

export interface ProjectObject {
	id: UUID;
	user_id: UUID;
	title: string;
	slug: string;
	category_id: UUID | null;
	description: string | null;
	content: string | null;
	image: string | null;
	status: string;
	progress: number;
	embed_url: string | null;
	embed_type: string | null;
	created_at: string;
	updated_at: string;
}

export interface BlogObject {
	id: UUID;
	user_id: UUID;
	title: string;
	slug: string;
	description: string | null;
	content: string | null;
	image: string | null;
	type_language: string | null;
	progress: number;
	embed_url: string | null;
	embed_type: string | null;
	created_at: string;
	updated_at: string;
}

export interface ScheduleObject {
	id: UUID;
	publish_status: string;
	blog_id: UUID | null;
	project_id: UUID | null;
	publish_date: string | null;
	scheduled_at: string | null;
	created_at: string;
	updated_at: string;
}

export interface TagObject {
	id: UUID;
	name: string;
	slug: string;
	created_at: string;
	updated_at: string;
}

export interface CategoryObject {
	id: UUID;
	name: string;
	slug: string;
	created_at: string;
	updated_at: string;
}

export interface LockObject {
	id: UUID;
	locked_by: UUID;
	blog_id: UUID | null;
	project_id: UUID | null;
	locked_at: string;
}

export interface SkillObject {
	id: UUID;
	user_id: UUID;
	name: string;
	type_skill: string;
	image: string | null;
	created_at: string;
	updated_at: string;
}

export interface CertificateObject {
	id: UUID;
	user_id: UUID;
	name: string;
	type_certified: string;
	image: string | null;
	created_at: string;
	updated_at: string;
}

export interface CollaboratorObject {
	id: UUID;
	name: string;
	role: string | null;
	created_at: string;
	updated_at: string;
}

export interface CollaboratorLinkObject {
	id: UUID;
	collaborator_id: UUID;
	platform: string;
	url: string;
	created_at: string;
	updated_at: string;
}

export interface MessageObject {
	id: UUID;
	user_id: UUID;
	name: string;
	email: string;
	message: string;
	phone_number: string | null;
	status: string;
	created_at: string;
	updated_at: string;
}

export interface BatchJobObject {
	id: UUID;
	entity_type: string;
	entity_id: UUID;
	action: string;
	scheduled_at: string;
	status: string;
	executed_at: string | null;
	error_message: string | null;
	created_by: UUID | null;
	created_at: string;
	updated_at: string;
}

// â”€â”€â”€ Database Objects â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface UserObject {
	id: UUID;
	username: string;
	email: string;
	role: string;
	about_me: string | null;
	fullname: string | null;
	image: string | null;
	cv_url: string | null;
	linkedin: string | null;
	github: string | null;
	created_at: string;
	updated_at: string;
}

export interface ProjectObject {
	id: UUID;
	user_id: UUID;
	title: string;
	slug: string;
	category_id: UUID | null;
	description: string | null;
	content: string | null;
	image: string | null;
	status: string;
	progress: number;
	embed_url: string | null;
	embed_type: string | null;
	created_at: string;
	updated_at: string;
}

export interface BlogObject {
	id: UUID;
	user_id: UUID;
	title: string;
	slug: string;
	description: string | null;
	content: string | null;
	image: string | null;
	type_language: string | null;
	progress: number;
	embed_url: string | null;
	embed_type: string | null;
	created_at: string;
	updated_at: string;
}

export interface ScheduleObject {
	id: UUID;
	blog_id: UUID | null;
	project_id: UUID | null;
	publish_status: "draft" | "published" | "scheduled" | "archived";
	publish_date: string | null;
	scheduled_at: string | null;
	created_at: string;
	updated_at: string;
}

export interface TagObject {
	id: UUID;
	name: string;
	slug: string;
}

export interface CategoryObject {
	id: UUID;
	name: string;
	slug: string;
}

export interface ProjectListItem {
	id: string;
	title: string;
	slug: string;
	description: string | null;
	content: string | null;
	image: string | null;
	development_status: string;
	progress: number;
	embed_url: string | null;
	embed_type: string | null;
	created_at: string;
	updated_at: string;

	// Category Data
	category_id: string | null;
	category_name: string | null;
	category_slug: string | null;

	// Schedule Data
	publish_status: "draft" | "published" | "scheduled" | "archived";
	publish_date: string | null;

	// Lock Data
	is_locked: boolean;
	locked_by: string | null;

	// JSON Aggregations
	tags: TagObject[];
	collaborators: CollaboratorObject[];
}

export interface BlogListItem {
	id: UUID;
	title: string;
	slug: string;
	description: string | null;
	content: string | null;
	image: string | null;
	type_language: string | null;
	progress: number;
	embed_url: string | null;
	embed_type: string | null;
	created_at: string;
	updated_at: string;

	// Schedule Data
	publish_status: "draft" | "published" | "scheduled" | "archived";
	publish_date: string | null;
	scheduled_at: string | null;
	published_at: string | null;

	// Lock Data
	is_locked: boolean;
	locked_by: UUID | null;

	// JSON Aggregations
	tags: TagObject[];
}

export interface PublishStatusSummary {
	draft: number;
	scheduled: number;
	published: number;
	archived: number;
	total: number;
}

export interface BatchJobsSummary {
	success: number;
	pending: number;
	failed: number;
	total: number;
}

export interface DashboardAnalytics {
	total_projects: number;
	new_projects_this_week: number;
	published_blogs: number;
	unread_messages: number;
	pending_jobs: number;
	publish_status_summary: PublishStatusSummary;
	batch_jobs_summary: BatchJobsSummary;
}

export interface RecentActivity {
	activity_id: string;
	type: "batch_job" | "schedule" | "message" | "draft";
	status: string;
	title: string;
	description: string;
	created_at: string;
}

export interface AnalyticsOverviewResponse {
	metrics: DashboardAnalytics;
	recentActivities: RecentActivity[];
}

export interface HomeSkills {
	languages: string[];
	frameworks: string[];
	tools: string[];
}

export interface HomeHero {
	image: string | null;
	fullname: string | null;
	role: string | null;
	about_me: string | null;
	cv_url: string | null;
	github: string | null;
	linkedin: string | null;
}

export interface HomeContentResponse {
	hero: HomeHero | null;
	skills: HomeSkills;
	certificates: CertificateObject[];
	featured_projects: ProjectListItem[];
	recent_blogs: BlogListItem[];
}

// ─── Database Objects ────────────────────────────────────────────────────────

export interface AppObject {
	id: UUID;
	user_id: UUID;
	title: string;
	description: string | null;
	image: string | null;
	status: string;
	microsoft_store_id: string | null;
	store_url: string | null;
	created_at: string;
	updated_at: string;
}

// ─── View Objects (List Items) ───────────────────────────────────────────────

export interface AppListItem {
	id: UUID;
	name: string; // Alias dari title di vw_app_list
	description: string | null;
	image: string | null;
	status: string;
	microsoft_store_id: string | null;
	url_store: string | null; // Alias dari store_url di vw_app_list
	created_at: string;
	updated_at: string;

	// JSON Aggregation format string[]
	tags: string[];
}

export type GithubContributionDay = {
	date: string;
	contributionCount: number;
	color: string;
	weekday: number;
};

export type GithubContributions = {
	total: number;
	commits: number;
	pullRequests: number;
	issues: number;
	reviews: number;
	discussions: number;
	discussionComments: number;
	privateContributions: number;
	weeks: GithubContributionDay[][];
};

export type GithubActivityItem = {
	id: string;
	type: string;
	repo: string;
	createdAt: string;
	action: string | null;
	commits: number | null;
	ref: string | null;
	title: string | null;
	url: string | null;
};

export type GithubProfile = {
	login: string;
	avatar: string;
	url: string;
	followers: number;
	following: number;
	publicRepos: number;
};
