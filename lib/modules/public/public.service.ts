import { BaseService, type ServiceContext } from "@lib/core/service";
import type {
    HomeContentResponse,
    ProjectListItem,
    BlogListItem,
    CertificateObject
} from "@lib/shared/types";

export interface SkillItem {
    name: string;
    type_skill: 'Language' | 'Framework' | 'Tool' | 'Other';
}

export class PublicService extends BaseService {
    private static instance: PublicService;

    private constructor(ctx: ServiceContext) {
        super(ctx);
    }

    public static getInstance(ctx: ServiceContext): PublicService {
        if (!PublicService.instance) {
            PublicService.instance = new PublicService(ctx);
        }
        return PublicService.instance;
    }

    public async getHomeContent(): Promise<HomeContentResponse> {
        // 1. Ambil data gabungan Hero, Skills, & Certificates dari vw_home_content
        // 2. Ambil data Proyek & Blog secara paralel
        const [userRes, projectsRes, blogsRes] = await Promise.all([
            this.db.schema("portfolio")
                .from("vw_home_content")
                .select("*")
                .single(),

            this.db.schema("portfolio").from("vw_project_list")
                .select("*")
                .eq("publish_status", "published")
                .order("created_at", { ascending: false })
                .limit(2),

            this.db.schema("portfolio").from("vw_blog_list")
                .select("*")
                .eq("publish_status", "published")
                .order("created_at", { ascending: false })
                .limit(2)
        ]);

        // Un-wrap hasil query untuk memastikan tidak ada error database
        const userData = this.unwrap(userRes.data, userRes.error);
        const projects = this.unwrap<ProjectListItem[]>(projectsRes.data, projectsRes.error);
        const blogs = this.unwrap<BlogListItem[]>(blogsRes.data, blogsRes.error);

        // Grouping Skills dari field 'skills' yang sudah berupa array JSON
        const skillsList = (userData.skills as SkillItem[]) || [];
        const skills = {
            languages: skillsList
                .filter((s) => s.type_skill === 'Language')
                .map((s) => s.name),
            frameworks: skillsList
                .filter((s) => s.type_skill === 'Framework')
                .map((s) => s.name),
            tools: skillsList
                .filter((s) => s.type_skill === 'Tool' || s.type_skill === 'Other')
                .map((s) => s.name),
        };

        // 3. Ekstrak Certificates dari userData
        const certificatesList = (userData.certificates as CertificateObject[]) || [];

        return {
            hero: {
                image: userData.image,
                fullname: userData.fullname,
                role: userData.role,
                about_me: userData.about_me,
                cv_url: userData.cv_url,
                github: userData.github,
                linkedin: userData.linkedin,
            },
            skills,
            certificates: certificatesList, // <-- Tambahkan ini ke return object
            featured_projects: projects || [],
            recent_blogs: blogs || []
        };
    }

    public async getPublishedProjects(): Promise<ProjectListItem[]> {
        const { data, error } = await this.db.schema("portfolio")
            .from("vw_project_list")
            .select("*")
            .eq("publish_status", "published")
            .order("created_at", { ascending: false });

        return this.unwrap<ProjectListItem[]>(data, error);
    }

    public async getProjectBySlug(slug: string): Promise<ProjectListItem> {
        const { data, error } = await this.db.schema("portfolio")
            .from("vw_project_list")
            .select("*")
            .eq("publish_status", "published")
            .eq("slug", slug)
            .single();

        return this.unwrap<ProjectListItem>(data, error);
    }

    // ==========================================
    // NOTES (BLOGS) PUBLIC METHODS
    // ==========================================

    public async getPublishedBlogs(): Promise<BlogListItem[]> {
        const { data, error } = await this.db.schema("portfolio")
            .from("vw_blog_list")
            .select("*")
            .eq("publish_status", "published")
            .order("published_at", { ascending: false }); // Urutkan berdasarkan tanggal publish

        return this.unwrap<BlogListItem[]>(data, error);
    }

    public async getBlogBySlug(slug: string): Promise<BlogListItem> {
        const { data, error } = await this.db.schema("portfolio")
            .from("vw_blog_list")
            .select("*")
            .eq("publish_status", "published")
            .eq("slug", slug)
            .single();

        return this.unwrap<BlogListItem>(data, error);
    }
}