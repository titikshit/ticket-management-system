import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { hashPassword } from "../../lib/password.js";
import { signToken } from "../../lib/jwt.js";
import { AppError } from "../../lib/http-error.js";
import { env } from "../../config/env.js";
import type { RegisterInput, LoginInput } from "./schema.js";
import { verifyPassword } from "../../lib/password.js";

const REFRESH_TTL_MS = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

export async function registerUser(input: RegisterInput) {
  const email = input.email.toLowerCase();

  try {
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { email, passwordHash: await hashPassword(input.password), name: input.name, role: "USER" },
      });

      const token = generateRefreshToken();
      const tokenHash = hashToken(token);

      await tx.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash,
          familyId: generateFamilyId(),
          expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
        },
      });

      const accessToken = signToken({ sub: user.id, role: user.role });

      return {
        user: { id: user.id, email: user.email, name: user.name, role: user.role },
        accessToken,
        refreshToken: token,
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

export async function loginUser(input: LoginInput) {
  const email = input.email.toLowerCase();

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    throw AppError.unauthorized("invalid_credentials", "Invalid email or password");
  }

  const valid = await verifyPassword(input.password, user.passwordHash);

  if (!valid) {
    throw AppError.unauthorized("invalid_credentials", "Invalid email or password");
  }

  const token = generateRefreshToken();
  const tokenHash = hashToken(token);

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      familyId: generateFamilyId(),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    },
  });

  const accessToken = signToken({ sub: user.id, role: user.role });

  return {
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
    accessToken,
    refreshToken: token,
  };
}

export function getRefreshCookieMaxAge(): number {
  return REFRESH_TTL_MS;
}