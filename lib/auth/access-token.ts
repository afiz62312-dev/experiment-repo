import { SignJWT, jwtVerify } from "jose";
import { env } from "@/lib/env";

const accessSecret = new TextEncoder().encode(env.AUTH_ACCESS_TOKEN_SECRET);

export type AccessTokenClaims = {
  sub: string;
  email: string;
  role: "USER" | "ADMIN";
  sessionId: string;
};

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

export async function createAccessToken(claims: AccessTokenClaims) {
  return new SignJWT({
    email: claims.email,
    role: claims.role,
    sessionId: claims.sessionId
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(claims.sub)
    .setIssuer(env.AUTH_ISSUER)
    .setAudience(env.AUTH_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
    .sign(accessSecret);
}

export async function verifyAccessToken(token: string) {
  const { payload } = await jwtVerify(token, accessSecret, {
    issuer: env.AUTH_ISSUER,
    audience: env.AUTH_AUDIENCE
  });

  return {
    sub: payload.sub,
    email: payload.email,
    role: payload.role,
    sessionId: payload.sessionId
  } as AccessTokenClaims;
}
