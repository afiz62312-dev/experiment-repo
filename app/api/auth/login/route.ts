import { NextRequest } from "next/server";
import { checkAuthRateLimit } from "@/lib/auth/rate-limit";
import { loginSchema } from "@/lib/auth/validation";
import { verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { setAuthCookies } from "@/lib/auth/cookies";
import { prisma } from "@/lib/db";
import { getClientIp, getUserAgent, jsonError } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const ipAddress = getClientIp(request);
  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);

  if (!parsed.success) {
    return jsonError("Invalid credentials", 401);
  }

  const rateLimit = await checkAuthRateLimit(`login:${ipAddress}:${parsed.data.email.toLowerCase()}`);

  if (!rateLimit.success) {
    return jsonError("Too many attempts. Try again later.", 429);
  }

  const user = await prisma.user.findUnique({
    where: { emailLower: parsed.data.email.toLowerCase() },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      passwordHash: true,
      disabledAt: true
    }
  });

  if (!user || user.disabledAt || !(await verifyPassword(user.passwordHash, parsed.data.password))) {
    return jsonError("Invalid credentials", 401);
  }

  await prisma.auditEvent.create({
    data: {
      userId: user.id,
      event: "auth.logged_in",
      ipAddress,
      userAgent: getUserAgent(request)
    }
  });

  const tokens = await createSession(user, {
    ipAddress,
    userAgent: getUserAgent(request)
  });
  await setAuthCookies(tokens.accessToken, tokens.refreshToken);

  return Response.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role
    }
  });
}
