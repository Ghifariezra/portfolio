import type { Env } from "@lib/config/env";
import { BaseService, type ServiceContext } from "@lib/core/service";
import type {
    BlogListItem,
    CertificateObject,
    HomeContentResponse,
    ProjectListItem,
} from "@lib/shared/types";

export interface SkillItem {
    name: string;
    type_skill: "Language" | "Framework" | "Tool" | "Other";
}

export interface OAuthTokenResponse {
    token_type: string;
    expires_in: string;
    ext_expires_in: string;
    expires_on: string;
    not_before: string;
    resource: string;
    access_token: string;
}

// --- INTERFACE UNTUK RAW MICROSOFT RESPONSES ---
export interface RawAppAcquisitionItem {
    applicationId: string;
    date?: string;
    market?: string;
    acquisitionQuantity: number;
}

export interface MicrosoftStoreAnalyticsResponse {
    Value?: RawAppAcquisitionItem[];
    TotalCount?: number;
    DataFreshnessTimestamp?: string;
}
// ---------------------------------------------

let cachedMsToken: string | null = null;
let msTokenExpiryTime: number = 0;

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
			this.db.schema("portfolio").from("vw_home_content").select("*").single(),

			this.db
				.schema("portfolio")
				.from("vw_project_list")
				.select("*")
				.eq("publish_status", "published")
				.order("created_at", { ascending: false })
				.limit(2),

			this.db
				.schema("portfolio")
				.from("vw_blog_list")
				.select("*")
				.eq("publish_status", "published")
				.order("created_at", { ascending: false })
				.limit(2),
		]);

		// Un-wrap hasil query untuk memastikan tidak ada error database
		const userData = this.unwrap(userRes.data, userRes.error);
		const projects = this.unwrap<ProjectListItem[]>(
			projectsRes.data,
			projectsRes.error,
		);
		const blogs = this.unwrap<BlogListItem[]>(blogsRes.data, blogsRes.error);

		// Grouping Skills dari field 'skills' yang sudah berupa array JSON
		const skillsList = (userData.skills as SkillItem[]) || [];
		const skills = {
			languages: skillsList
				.filter((s) => s.type_skill === "Language")
				.map((s) => s.name),
			frameworks: skillsList
				.filter((s) => s.type_skill === "Framework")
				.map((s) => s.name),
			tools: skillsList
				.filter((s) => s.type_skill === "Tool" || s.type_skill === "Other")
				.map((s) => s.name),
		};

		// 3. Ekstrak Certificates dari userData
		const certificatesList =
			(userData.certificates as CertificateObject[]) || [];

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
			recent_blogs: blogs || [],
		};
	}

	public async getPublishedProjects(): Promise<ProjectListItem[]> {
		const { data, error } = await this.db
			.schema("portfolio")
			.from("vw_project_list")
			.select("*")
			.eq("publish_status", "published")
			.order("created_at", { ascending: false });

		return this.unwrap<ProjectListItem[]>(data, error);
	}

	public async getProjectBySlug(slug: string): Promise<ProjectListItem> {
		const { data, error } = await this.db
			.schema("portfolio")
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
		const { data, error } = await this.db
			.schema("portfolio")
			.from("vw_blog_list")
			.select("*")
			.eq("publish_status", "published")
			.order("published_at", { ascending: false }); // Urutkan berdasarkan tanggal publish

		return this.unwrap<BlogListItem[]>(data, error);
	}

	public async getBlogBySlug(slug: string): Promise<BlogListItem> {
		const { data, error } = await this.db
			.schema("portfolio")
			.from("vw_blog_list")
			.select("*")
			.eq("publish_status", "published")
			.eq("slug", slug)
			.single();

		return this.unwrap<BlogListItem>(data, error);
	}

    private async getMicrosoftAccessToken(env: Env): Promise<string> {
        const now = Date.now();
        if (cachedMsToken && now < msTokenExpiryTime - 300000) {
            return cachedMsToken;
        }

        const tokenUrl = `https://login.microsoftonline.com/${env.TENANT_ID}/oauth2/token`;

        const body = new URLSearchParams({
            grant_type: env.GRANT_TYPE,
            client_id: env.CLIENT_ID,
            client_secret: env.CLIENT_SECRET,
            resource: env.RESOURCE,
        });

        const response = await fetch(tokenUrl, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: body.toString(),
        });

        if (!response.ok) {
            throw new Error(`Failed to fetch Microsoft Access Token: ${response.statusText}`);
        }

        const data = (await response.json()) as OAuthTokenResponse;

        cachedMsToken = data.access_token;
        msTokenExpiryTime = now + parseInt(data.expires_in, 10) * 1000;

        // biome-ignore lint/style/noNonNullAssertion: ...
        return cachedMsToken!;
    }

    /**
     * Helper aman (anti-crash) untuk fetch ke MS Analytics
     */
    private async fetchMsApi(endpoint: string, token: string, params: Record<string, string>) {
        const url = new URL(`https://manage.devcenter.microsoft.com/v1.0/my/analytics/${endpoint}`);
        for (const [key, value] of Object.entries(params)) {
            url.searchParams.append(key, value);
        }

        try {
            const response = await fetch(url.toString(), {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                    Accept: "application/json",
                },
            });

            if (!response.ok) {
                console.error(`MS API Error on ${endpoint}: ${response.statusText}`);
                return null; // Return null agar Hono tidak 500 error
            }
            return await response.json();
        } catch (error) {
            console.error(`Fetch failed for ${endpoint}:`, error);
            return null;
        }
    }

    public async getAppAnalytics(
        env: Env,
        appId: string,
        startDate: string,
        endDate: string,
    ) {
        const token = await this.getMicrosoftAccessToken(env);
        const baseParams = { applicationId: appId, startDate, endDate };

        // Tarik data menggunakan SATU endpoint resmi (appacquisitions)
        const [rawTimeline, rawGeo] = await Promise.all([
            // 1. Timeline Harian (Default grouping by date)
            this.fetchMsApi("appacquisitions", token, baseParams) as Promise<MicrosoftStoreAnalyticsResponse | null>,

            // 2. Sebaran Geografis (Rahasianya ada di param groupby=market)
            this.fetchMsApi("appacquisitions", token, { ...baseParams, groupby: "market" }) as Promise<MicrosoftStoreAnalyticsResponse | null>,
        ]);

        // --- NORMALISASI DATA ---
        let timelineValues: { date: string; installCount: number }[] = [];
        let totalInstalls = 0;

        if (rawTimeline && Array.isArray(rawTimeline.Value)) {
            timelineValues = rawTimeline.Value.map((item) => ({
                date: item.date || "",
                installCount: item.acquisitionQuantity || 0,
            }));

            // PERBAIKAN BUG: Hitung total murni dari penjumlahan quantity. 
            // JANGAN gunakan rawTimeline.TotalCount karena itu adalah "Jumlah Baris".
            totalInstalls = timelineValues.reduce((sum, item) => sum + item.installCount, 0);
        }

        const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
        let geoValues: { market: string; installCount: number }[] = [];

        if (rawGeo && Array.isArray(rawGeo.Value)) {
            geoValues = rawGeo.Value.map((item) => {
                let countryName = item.market || "Unknown";
                if (countryName !== "Unknown") {
                    try {
                        countryName = regionNames.of(countryName) || countryName;
                    } catch (_e) {
                        // Abaikan error jika ISO code tidak dikenali
                    }
                }
                return {
                    market: countryName,
                    installCount: item.acquisitionQuantity || 0,
                };
            });

            // Urutkan dari Installs terbanyak ke terdikit
            geoValues.sort((a, b) => b.installCount - a.installCount);
        }

        return {
            TotalInstalls: totalInstalls,
            DataFreshnessTimestamp: rawTimeline?.DataFreshnessTimestamp || new Date().toISOString(),
            Timeline: timelineValues,
            GeographicalSpread: geoValues,
        };
    }
}