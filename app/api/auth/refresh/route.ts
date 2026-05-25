import { NextRequest } from "next/server";
import { setAuthCookies } from "@/lib/auth/cookies";
import { REFRESH_COOKIE } from "@/lib/auth/cookie-names";
import { rotateSession } from "@/lib/auth/session";
import { getClientIp, getUserAgent, jsonError } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;

  if (!refreshToken) {
    return jsonError("Missing refresh token", 401);
  }

  try {
    const tokens = await rotateSession(refreshToken, {
      ipAddress: getClientIp(request),
      userAgent: getUserAgent(request)
    });

    await setAuthCookies(tokens.accessToken, tokens.refreshToken);

    return Response.json({ ok: true });
  } catch {
    return jsonError("Invalid refresh token", 401);
  }
}
