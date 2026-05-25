import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { checkAuthRateLimit } from "@/lib/auth/rate-limit";
import { registerSchema } from "@/lib/auth/validation";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { setAuthCookies } from "@/lib/auth/cookies";
import { prisma } from "@/lib/db";
import { getClientIp, getUserAgent, jsonError } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const ipAddress = getClientIp(request);
  const rateLimit = await checkAuthRateLimit(`register:${ipAddress}`);

  if (!rateLimit.success) {
    return jsonError("Too many attempts. Try again later.", 429);
  }

  const parsed = registerSchema.safeParse(await request.json().catch(() => null));

  if (!parsed.success) {
    return jsonError("Invalid registration data", 422);
  }

  const emailLower = parsed.data.email.toLowerCase();
  const passwordHash = await hashPassword(parsed.data.password);

  try {
    const user = await prisma.user.create({
      data: {
        email: parsed.data.email,
        emailLower,
        name: parsed.data.name,
        passwordHash
      },
      select: { id: true, email: true, name: true, role: true }
    });

    await prisma.auditEvent.create({
      data: {
        userId: user.id,
        event: "auth.registered",
        ipAddress,
        userAgent: getUserAgent(request)
      }
    });

    const tokens = await createSession(user, {
      ipAddress,
      userAgent: getUserAgent(request)
    });
    await setAuthCookies(tokens.accessToken, tokens.refreshToken);

    return Response.json({ user }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return jsonError("Email is already registered", 409);
    }

    throw error;
  }
}
