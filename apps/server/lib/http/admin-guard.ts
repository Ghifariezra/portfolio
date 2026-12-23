import { ServiceUnavailableError, UnauthorizedError } from "@lib/core/errors";

const MIN_TOKEN_LENGTH = 24;

/** Route tulis dilindungi bearer token statis (cukup untuk portfolio pribadi). Fail-closed. */
export class AdminGuard {
    constructor(private readonly token: string | undefined) {}

    async assert(req: Request): Promise<void> {
        if (!this.token || this.token.length < MIN_TOKEN_LENGTH) {
            throw new ServiceUnavailableError("ADMIN_API_TOKEN is not configured");
        }

        const header = req.headers.get("Authorization") ?? "";
        const provided = header.startsWith("Bearer ") ? header.slice(7) : "";

        if (!provided || !(await AdminGuard.safeEqual(provided, this.token))) {
            throw new UnauthorizedError();
        }
    }

    /** Bandingkan hash SHA-256 supaya waktu eksekusi tidak bocor panjang/isi token. */
    private static async safeEqual(a: string, b: string): Promise<boolean> {
        const enc = new TextEncoder();
        const [ha, hb] = await Promise.all([
            crypto.subtle.digest("SHA-256", enc.encode(a)),
            crypto.subtle.digest("SHA-256", enc.encode(b)),
        ]);
        const x = new Uint8Array(ha);
        const y = new Uint8Array(hb);

        let diff = 0;
        for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
        return diff === 0;
    }
}
