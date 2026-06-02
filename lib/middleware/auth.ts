import type { AppContext } from "@lib/core/context";
import { unauthorized } from "@lib/core/response";
import type { MiddlewareHandler } from "hono";
import { getCookie } from "hono/cookie";
import * as jose from "jose";

type JwtPayload = {
	sub: string;
	role?: string;
	exp?: number;
};

export const authenticate: MiddlewareHandler<AppContext> = async (c, next) => {
	// 1. Ambil token dari Cookie (bukan dari Header)
	const token = getCookie(c, "token");

	if (!token) {
		return unauthorized(c, "Authentication token missing");
	}

	const { JWT_SECRET } = c.var.env;

	try {
		const secret = new TextEncoder().encode(JWT_SECRET);
		const { payload } = await jose.jwtVerify<JwtPayload>(token, secret);

		if (!payload.sub) {
			return unauthorized(c, "Invalid token: missing subject");
		}

		c.set("userId", payload.sub);
	} catch (err) {
		if (err instanceof jose.errors.JWTExpired) {
			return unauthorized(c, "Token expired");
		}
		if (
			err instanceof jose.errors.JWSSignatureVerificationFailed ||
			err instanceof jose.errors.JWTInvalid
		) {
			console.error("JWT verification error:", err);
			return unauthorized(c, "Invalid token");
		}

		return unauthorized(c, "Authentication failed");
	}

	await next();
};

/**
 * Same as `authenticate` but does NOT block — useful for optional auth routes.
 * Sets `c.var.userId` if a valid token is present, otherwise leaves it null.
 */
export const authenticateOptional: MiddlewareHandler<AppContext> = async (
	c,
	next,
) => {
	// 1. Ambil dari cookie
	const token = getCookie(c, "token");

	if (token) {
		const { JWT_SECRET } = c.var.env;
		try {
			const secret = new TextEncoder().encode(JWT_SECRET);
			const { payload } = await jose.jwtVerify<JwtPayload>(token, secret);
			if (payload.sub) c.set("userId", payload.sub);
		} catch {
			// Silently ignore — optional auth
		}
	}

	await next();
};

/**
 * Helper to generate (sign) a new JWT token.
 *
 * @param payload - Data to be embedded in the token (e.g., sub/userId, role)
 * @param secretKey - The JWT_SECRET from environment variables
 * @param expiresIn - Expiration time (e.g., "7d", "2h", "15m"). Defaults to "7d"
 *
 * @example
 * const token = await signToken({ sub: user.id, role: user.role }, c.var.env.JWT_SECRET);
 */
export const signToken = async (
	payload: Omit<JwtPayload, "exp">, // Ambil tipe dari JwtPayload, abaikan 'exp' karena di-set otomatis
	secretKey: string,
	expiresIn: string | number = "7d",
): Promise<string> => {
	const secret = new TextEncoder().encode(secretKey);

	return await new jose.SignJWT(payload)
		.setProtectedHeader({
			alg: "HS256",
		})
		.setIssuedAt()
		.setExpirationTime(expiresIn)
		.sign(secret);
};
