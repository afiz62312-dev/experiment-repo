import crypto from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { env } from "@/lib/env";
export {
  ACCESS_TOKEN_TTL_SECONDS,
  createAccessToken,
  verifyAccessToken
} from "@/lib/auth/access-token";
export type { AccessTokenClaims } from "@/lib/auth/access-token";

const refreshSecret = new TextEncoder().encode(env.AUTH_REFRESH_TOKEN_SECRET);

export const REFRESH_TOKEN_TTL_DAYS = 30;

export async function createOpaqueRefreshToken(sessionId: string) {
  const nonce = crypto.randomBytes(32).toString("base64url");

  return new SignJWT({ nonce })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(sessionId)
    .setIssuer(env.AUTH_ISSUER)
    .setAudience(env.AUTH_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${REFRESH_TOKEN_TTL_DAYS}d`)
    .sign(refreshSecret);
}

export async function getSessionIdFromRefreshToken(token: string) {
  const { payload } = await jwtVerify(token, refreshSecret, {
    issuer: env.AUTH_ISSUER,
    audience: env.AUTH_AUDIENCE
  });

  if (!payload.sub) {
    throw new Error("Refresh token is missing subject");
  }

  return payload.sub;
}

export function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}
