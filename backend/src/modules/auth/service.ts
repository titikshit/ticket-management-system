import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import type { PrismaClient } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { hashPassword, verifyPassword } from "../../lib/password.js";
import { signToken } from "../../lib/jwt.js";
import { AppError } from "../../lib/http-error.js";
import { env } from "../../config/env.js";
import type { RegisterInput, LoginInput } from "./schema.js";

const REFRESH_TTL_MS = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

export async function registerUser(input: RegisterInput) {
  const email = input.email.toLowerCase();

  try {
    const passwordHash = await hashPassword(input.password);

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { email, passwordHash, name: input.name, role: "USER" },
      });

      const refreshToken = await issueRefreshToken(tx, user.id);
      const accessToken = signToken({ sub: user.id, role: user.role });

      return {
        user: { id: user.id, email: user.email, name: user.name, role: user.role },
        accessToken,
        refreshToken,
      };
    });

    return result;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw AppError.conflict("email_taken", "A user with this email already exists");
    }
    throw error;
  }
}

function generateRefreshToken(): string {
  return crypto.randomBytes(48).toString("hex");
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function generateFamilyId(): string {
  return crypto.randomUUID();
}

export async function issueRefreshToken(
  client: PrismaClient | Prisma.TransactionClient,
  userId: string,
  familyId?: string,
): Promise<string> {
  const token = generateRefreshToken();
  const tokenHash = hashToken(token);

  await client.refreshToken.create({
    data: {
      userId,
      tokenHash,
      familyId: familyId ?? generateFamilyId(),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    },
  });

  return token;
}

const DUMMY_HASH = "$2b$10$" + "x".repeat(53);

export async function loginUser(input: LoginInput) {
  const email = input.email.toLowerCase();

  const user = await prisma.user.findUnique({ where: { email } });

  const hash = user ? user.passwordHash : DUMMY_HASH;
  const valid = await verifyPassword(input.password, hash);

  if (!user || !valid) {
    throw AppError.unauthorized("invalid_credentials", "Invalid email or password");
  }

  const refreshToken = await issueRefreshToken(prisma, user.id);
  const accessToken = signToken({ sub: user.id, role: user.role });

  return {
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
    accessToken,
    refreshToken,
  };
}

export async function refreshSession(refreshTokenValue: string) {
  const tokenHash = hashToken(refreshTokenValue);

  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!stored || stored.expiresAt < new Date() || stored.revokedAt) {
    throw AppError.unauthorized("invalid_token", "Invalid or expired refresh token");
  }

  if (stored.usedAt) {
    await prisma.refreshToken.updateMany({
      where: { familyId: stored.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw AppError.unauthorized("token_revoked", "Refresh token has been revoked");
  }

  const result = await prisma.$transaction(async (tx) => {
    const { count } = await tx.refreshToken.updateMany({
      where: { id: stored.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    if (count === 0) {
      await tx.refreshToken.updateMany({
        where: { familyId: stored.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return { type: "replay" as const };
    }

    const newToken = await issueRefreshToken(tx, stored.userId, stored.familyId);
    const accessToken = signToken({ sub: stored.user.id, role: stored.user.role });

    return { type: "rotated" as const, accessToken, refreshToken: newToken };
  });

  if (result.type === "replay") {
    throw AppError.unauthorized("token_revoked", "Refresh token has been revoked");
  }

  return { accessToken: result.accessToken, refreshToken: result.refreshToken };
}

export async function logoutSession(refreshTokenValue: string) {
  const tokenHash = hashToken(refreshTokenValue);

  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });

  if (!stored) return;

  await prisma.refreshToken.updateMany({
    where: { familyId: stored.familyId, revokedAt: null },
    data: { revokedAt: new Date(), usedAt: new Date() },
  });
}

export function getRefreshCookieMaxAge(): number {
  return REFRESH_TTL_MS;
}