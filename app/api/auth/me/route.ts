import { NextRequest } from "next/server";
import { ACCESS_COOKIE } from "@/lib/auth/cookie-names";
import { verifyAccessToken } from "@/lib/auth/tokens";
import { prisma } from "@/lib/db";
import { jsonError } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const accessToken = request.cookies.get(ACCESS_COOKIE)?.value;

  if (!accessToken) {
    return jsonError("Unauthenticated", 401);
  }

  try {
    const claims = await verifyAccessToken(accessToken);
    const user = await prisma.user.findUnique({
      where: { id: claims.sub },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        emailVerifiedAt: true
      }
    });

    if (!user) {
      return jsonError("Unauthenticated", 401);
    }

    return Response.json({ user });
  } catch {
    return jsonError("Unauthenticated", 401);
  }
}
