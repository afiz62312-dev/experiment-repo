import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import {
  createAccessToken,
  createOpaqueRefreshToken,
  getSessionIdFromRefreshToken,
  hashToken,
  REFRESH_TOKEN_TTL_DAYS
} from "@/lib/auth/tokens";

type SessionContext = {
  ipAddress?: string;
  userAgent?: string;
};

export async function createSession(
  user: { id: string; email: string; role: "USER" | "ADMIN" },
  context: SessionContext
) {
  const familyId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

  const session = await prisma.refreshSession.create({
    data: {
      userId: user.id,
      familyId,
      tokenHash: `pending:${crypto.randomUUID()}`,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      expiresAt
    }
  });

  const refreshToken = await createOpaqueRefreshToken(session.id);
  const tokenHash = hashToken(refreshToken);

  await prisma.refreshSession.update({
    where: { id: session.id },
    data: { tokenHash }
  });

  const accessToken = await createAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
    sessionId: session.id
  });

  return { accessToken, refreshToken };
}

export async function rotateSession(refreshToken: string, context: SessionContext) {
  const sessionId = await getSessionIdFromRefreshToken(refreshToken);
  const tokenHash = hashToken(refreshToken);

  const existing = await prisma.refreshSession.findUnique({
    where: { id: sessionId },
    include: { user: true }
  });

  if (!existing || existing.tokenHash !== tokenHash || existing.revokedAt || existing.expiresAt < new Date()) {
    if (existing?.familyId) {
      await revokeSessionFamily(existing.familyId);
    }
    throw new Error("Invalid refresh session");
  }

  if (existing.user.disabledAt) {
    await revokeSessionFamily(existing.familyId);
    throw new Error("User disabled");
  }

  return prisma.$transaction(async (tx) => {
    const nextSession = await tx.refreshSession.create({
      data: {
        userId: existing.userId,
        familyId: existing.familyId,
        tokenHash: `pending:${crypto.randomUUID()}`,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000)
      }
    });

    const nextRefreshToken = await createOpaqueRefreshToken(nextSession.id);

    await tx.refreshSession.update({
      where: { id: existing.id },
      data: {
        rotatedAt: new Date(),
        revokedAt: new Date(),
        replacedBySessionId: nextSession.id
      }
    });

    await tx.refreshSession.update({
      where: { id: nextSession.id },
      data: { tokenHash: hashToken(nextRefreshToken) }
    });

    const accessToken = await createAccessToken({
      sub: existing.user.id,
      email: existing.user.email,
      role: existing.user.role,
      sessionId: nextSession.id
    });

    return { accessToken, refreshToken: nextRefreshToken };
  });
}

export async function revokeRefreshToken(refreshToken: string) {
  const sessionId = await getSessionIdFromRefreshToken(refreshToken);

  await prisma.refreshSession.updateMany({
    where: { id: sessionId },
    data: { revokedAt: new Date() }
  });
}

export async function revokeSessionFamily(familyId: string) {
  await prisma.refreshSession.updateMany({
    where: { familyId, revokedAt: null },
    data: { revokedAt: new Date() }
  });
}
