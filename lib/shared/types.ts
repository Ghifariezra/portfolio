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
