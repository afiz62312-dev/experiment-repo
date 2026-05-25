import { NextRequest } from "next/server";
import { clearAuthCookies } from "@/lib/auth/cookies";
import { REFRESH_COOKIE } from "@/lib/auth/cookie-names";
import { revokeRefreshToken } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;

  if (refreshToken) {
    await revokeRefreshToken(refreshToken).catch(() => undefined);
  }

  await clearAuthCookies();
  return Response.json({ ok: true });
}
