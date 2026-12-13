import crypto from "node:crypto";
import { prisma } from "../../lib/prisma.js";
import { hashPassword } from "../../lib/password.js";
import { signToken } from "../../lib/jwt.js";
import { AppError } from "../../lib/http-error.js";
import type { RegisterInput } from "./schema.js";

export async function registerUser(input: RegisterInput) {
  const email = input.email.toLowerCase();

  const existing = await prisma.user.findUnique({ where: { email } });

  if (existing) {
    throw AppError.conflict("email_taken", "A user with this email already exists");
  }

  const passwordHash = await hashPassword(input.password);

  const user = await prisma.user.create({
    data: { email, passwordHash, name: input.name, role: "USER" },
  });

  const accessToken = signToken({ sub: user.id, role: user.role });

  return {
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
    accessToken,
  };
}

export function generateRefreshToken(): string {
  return crypto.randomBytes(48).toString("hex");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generateFamilyId(): string {
  return crypto.randomUUID();
}

export async function createRefreshTokenRecord(
  userId: string,
  familyId: string,
): Promise<string> {
  const token = generateRefreshToken();
  const tokenHash = hashToken(token);
  const ttlDays = Number(process.env.REFRESH_TOKEN_TTL_DAYS) || 7;

  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash,
      familyId,
      expiresAt: new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000),
    },
  });

  return token;
}