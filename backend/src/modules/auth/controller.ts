import type { Request, Response, NextFunction } from "express";
import { registerSchema } from "./schema.js";
import { registerUser, generateFamilyId, createRefreshTokenRecord } from "./service.js";
import { AppError } from "../../lib/http-error.js";

export async function registerController(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = registerSchema.safeParse(req.body);

    if (!parsed.success) {
      const messages = parsed.error.issues.map((i) => i.message).join("; ");
      throw AppError.badRequest("validation_error", messages);
    }

    const result = await registerUser(parsed.data);

    const familyId = generateFamilyId();
    const refreshToken = await createRefreshTokenRecord(result.user.id as string, familyId);

    res
      .cookie("refresh", refreshToken, {
        httpOnly: true,
        sameSite: "strict",
        secure: process.env.NODE_ENV === "production",
        path: "/api/auth",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      })
      .status(201)
      .json(result);
  } catch (error) {
    next(error);
  }
}