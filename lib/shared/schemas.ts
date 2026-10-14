import { z } from "zod";

// Base Validations
export const UUIDSchema = z.string().uuid("Invalid UUID format");

// --- User Validations ---
export const LoginSchema = z.object({
	email: z.string().email("Invalid email format"),
	password: z.string().min(6, "Password must be at least 6 characters"),
});

export const UpsertUserSchema = z.object({
	username: z.string().min(3, "Username must be at least 3 characters"),
	email: z.string().email(),
	role: z.string().default("user"),
	about_me: z.string().nullable().optional(),
	fullname: z.string().nullable().optional(),
	image: z.string().url().nullable().optional(),
	cv_url: z.string().url().nullable().optional(),
	linkedin: z.string().url().nullable().optional(),
	github: z.string().url().nullable().optional(),
});

// --- Project Validations ---
export const UpsertProjectSchema = z.object({
	id: UUIDSchema.nullable().optional(),
	user_id: UUIDSchema,
	title: z.string().min(1, "Title is required"),
	slug: z.string().min(1, "Slug is required"),
	category_id: UUIDSchema.nullable().optional(),
	description: z.string().nullable().optional(),
	content: z.string().nullable().optional(),
	image: z.string().url().nullable().optional(),
	status: z.string().default("Individual"),
	progress: z.number().min(0).max(100),
	embed_url: z.string().url().nullable().optional(),
	embed_type: z.string().nullable().optional(),
});

// --- Blog Validations ---
export const UpsertBlogSchema = z.object({
	id: UUIDSchema.nullable().optional(),
	user_id: UUIDSchema,
	title: z.string().min(1, "Title is required"),
	slug: z.string().min(1, "Slug is required"),
	description: z.string().nullable().optional(),
	content: z.string().nullable().optional(),
	image: z.string().url().nullable().optional(),
	type_language: z.string().nullable().optional(),
	progress: z.number().min(0).max(100),
	embed_url: z.string().url().nullable().optional(),
	embed_type: z.string().nullable().optional(),
});

// --- Scheduling Validations ---
export const UpsertScheduleSchema = z
	.object({
		publish_status: z.enum(["draft", "published", "scheduled", "archived"]),
		blog_id: UUIDSchema.nullable().optional(),
		project_id: UUIDSchema.nullable().optional(),
		publish_date: z.string().nullable().optional(), // Expected 'YYYY-MM-DD'
		scheduled_at: z.string().datetime().nullable().optional(), // Expected ISO string
	})
	.refine(
		(data) => {
			return (
				(data.blog_id && !data.project_id) || (!data.blog_id && data.project_id)
			);
		},
		{
			message: "Provide either blog_id OR project_id, but not both or neither.",
			path: ["blog_id"],
		},
	);

// --- Assignments ---
export const AssignTagsSchema = z.object({
	resource_id: UUIDSchema, // Could be blog_id or project_id depending on the service
	tag_ids: z.array(UUIDSchema),
});

// --- Metadata Validations ---
export const UpsertTagSchema = z.object({
	id: UUIDSchema.nullable().optional(),
	name: z.string().min(1),
	slug: z.string().min(1),
});

export const UpsertCategorySchema = UpsertTagSchema; // Can reuse

// --- Locking Validations ---
export const LockContentSchema = z
	.object({
		locked_by: UUIDSchema,
		blog_id: UUIDSchema.nullable().optional(),
		project_id: UUIDSchema.nullable().optional(),
	})
	.refine(
		(data) => {
			return (
				(data.blog_id && !data.project_id) || (!data.blog_id && data.project_id)
			);
		},
		{
			message: "Provide either blog_id OR project_id, but not both or neither.",
			path: ["blog_id"],
		},
	);

export const UnlockContentSchema = z
	.object({
		blog_id: UUIDSchema.nullable().optional(),
		project_id: UUIDSchema.nullable().optional(),
	})
	.refine(
		(data) => {
			return (
				(data.blog_id && !data.project_id) || (!data.blog_id && data.project_id)
			);
		},
		{ message: "Provide either blog_id OR project_id", path: ["blog_id"] },
	);

// --- Assignments ---
export const AssignCollaboratorsSchema = z.object({
	project_id: UUIDSchema,
	collaborator_ids: z.array(UUIDSchema),
});

// --- Resume Validations ---
export const UpsertSkillSchema = z.object({
	id: UUIDSchema.nullable().optional(),
	user_id: UUIDSchema,
	name: z.string().min(1),
	type_skill: z.string().min(1),
	image: z.string().url().nullable().optional(),
});

export const UpsertCertificateSchema = z.object({
	id: UUIDSchema.nullable().optional(),
	user_id: UUIDSchema,
	name: z.string().min(1),
	type_certified: z.string().min(1),
	image: z.string().url().nullable().optional(),
});

// --- Collaborator Validations ---
export const UpsertCollaboratorSchema = z.object({
	id: UUIDSchema.nullable().optional(),
	name: z.string().min(1),
	role: z.string().nullable().optional(),
});

export const UpsertCollaboratorLinkSchema = z.object({
	id: UUIDSchema.nullable().optional(),
	collaborator_id: UUIDSchema,
	platform: z.string().min(1),
	url: z.string().url(),
});

// --- Miscellaneous Validations ---
export const UpsertMessageSchema = z.object({
	id: UUIDSchema.nullable().optional(),
	user_id: UUIDSchema.optional(), // Can be null for anonymous messages
	name: z.string().min(1),
	email: z.string().email(),
	message: z.string().min(1),
	phone_number: z.string().nullable().optional(),
	status: z.enum(["unread", "read", "replied"]).default("unread"),
});

export const UpsertBatchJobSchema = z.object({
	id: UUIDSchema.nullable().optional(),
	entity_type: z.enum(["project", "blog"]),
	entity_id: UUIDSchema,
	action: z.enum(["publish", "archive", "draft"]),
	scheduled_at: z.string().datetime(), // ISO 8601 string
	status: z.enum(["pending", "success", "failed"]).default("pending"),
	executed_at: z.string().datetime().nullable().optional(),
	error_message: z.string().nullable().optional(),
	created_by: UUIDSchema.nullable().optional(),
});

// --- App Validations ---
export const UpsertAppSchema = z.object({
	id: UUIDSchema.nullable().optional(),
	user_id: UUIDSchema,
	title: z.string().min(1, "Title is required"),
	description: z.string().nullable().optional(),
	image: z.string().url("Invalid image URL").nullable().optional(),
	status: z.string().default("coming_soon"), // 'published' | 'coming_soon'
	microsoft_store_id: z.string().nullable().optional(),
	store_url: z.string().url("Invalid store URL").nullable().optional(),
});
