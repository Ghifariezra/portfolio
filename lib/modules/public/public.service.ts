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

export interface AppInstallItem {
    date: string;
    installCount: number;
}

export interface GeoSpreadItem {
    market: string;
    installCount: number;
}

// Tambahan Interface untuk hasil olahan
export interface TopRegionItem {
    market: string;
    installCount: number;
    percentage: string;
}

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

        const userData = this.unwrap(userRes.data, userRes.error);
        const projects = this.unwrap<ProjectListItem[]>(
            projectsRes.data,
            projectsRes.error,
        );
        const blogs = this.unwrap<BlogListItem[]>(blogsRes.data, blogsRes.error);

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
            certificates: certificatesList,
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

    public async getPublishedBlogs(): Promise<BlogListItem[]> {
        const { data, error } = await this.db
            .schema("portfolio")
            .from("vw_blog_list")
            .select("*")
            .eq("publish_status", "published")
            .order("published_at", { ascending: false });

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
                return null;
            }
            return await response.json();
        } catch (error) {
            console.error(`Fetch failed for ${endpoint}:`, error);
            return null;
        }
    }

    // --- FUNGSI BARU KHUSUS UNTUK MEMPROSES MS STORE ANALYTICS ---
    private async processMsAnalytics(token: string, msStoreId: string, startDate: string, endDate: string) {
        const baseParams = { applicationId: msStoreId, startDate, endDate };

        const [rawTimeline, rawGeo] = await Promise.all([
            this.fetchMsApi("appacquisitions", token, baseParams) as Promise<MicrosoftStoreAnalyticsResponse | null>,
            this.fetchMsApi("appacquisitions", token, { ...baseParams, groupby: "market" }) as Promise<MicrosoftStoreAnalyticsResponse | null>,
        ]);

        let totalInstalls = 0;
        if (rawTimeline && Array.isArray(rawTimeline.Value)) {
            totalInstalls = rawTimeline.Value.reduce((sum, item) => sum + (item.acquisitionQuantity || 0), 0);
        }

        const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
        const geoMap = new Map<string, number>();

        if (rawGeo && Array.isArray(rawGeo.Value)) {
            rawGeo.Value.forEach((item) => {
                let countryName = item.market || "Unknown";
                if (countryName !== "Unknown") {
                    try {
                        countryName = regionNames.of(countryName) || countryName;
                    } catch (_e) { }
                }
                const currentTotal = geoMap.get(countryName) || 0;
                geoMap.set(countryName, currentTotal + (item.acquisitionQuantity || 0));
            });
        }

        const topRegions = Array.from(geoMap.entries())
            .map(([market, installCount]) => ({
                market,
                installCount,
                percentage: totalInstalls > 0 ? ((installCount / totalInstalls) * 100).toFixed(0) : "0"
            }))
            .sort((a, b) => b.installCount - a.installCount);

        return {
            TotalInstalls: totalInstalls,
            TopRegions: topRegions,
            DataFreshnessTimestamp: rawTimeline?.DataFreshnessTimestamp || new Date().toISOString(),
        };
    }

    // --- FUNGSI UTAMA UNTUK MENGAMBIL APPS SEKALIGUS ANALYTICS NYA ---
    public async getAppsWithAnalytics(env: Env) {
        // 1. Tarik semua list app dari database
        const { data, error } = await this.db
            .schema("portfolio")
            .from("vw_app_list")
            .select("*")
            .order("created_at", { ascending: false });

        const apps = this.unwrap(data, error) || [];

        // 2. Setup tanggal 5 tahun ke belakang untuk fetch MS Store
        const today = new Date();
        const pastDate = new Date();
        pastDate.setFullYear(today.getFullYear() - 5);

        const startDate = pastDate.toISOString().split("T")[0];
        const endDate = today.toISOString().split("T")[0];

        let token = "";
        try {
            // 3. Tarik token MS (Bungkus dengan Try-Catch)
            token = await this.getMicrosoftAccessToken(env);
        } catch (authError) {
            console.error("Microsoft Auth Error:", authError);
            // Jika token gagal, tetap kembalikan apps tanpa menghentikan sistem (Graceful degradation)
            return apps.map(app => ({ ...app, analytics: null }));
        }

        // 4. Looping & injeksi data Analytics ke dalam list Apps
        const enhancedApps = await Promise.all(
            apps.map(async (app) => {
                // Jika belum published atau tidak ada store ID, kembalikan analytics null
                if (app.status !== "published" || !app.microsoft_store_id) {
                    return { ...app, analytics: null };
                }

                try {
                    // Proses tarik data analytics
                    const analytics = await this.processMsAnalytics(
                        token,
                        app.microsoft_store_id,
                        startDate,
                        endDate
                    );

                    return { ...app, analytics };
                } catch (analyticsError) {
                    console.error(`Gagal mengambil analytics untuk app ${app.name}:`, analyticsError);
                    return { ...app, analytics: null };
                }
            })
        );

        return enhancedApps;
    }
}