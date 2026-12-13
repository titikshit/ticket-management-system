import type { Request, Response, NextFunction } from "express";
import { registerSchema, loginSchema } from "./schema.js";
import { registerUser, loginUser, getRefreshCookieMaxAge } from "./service.js";
import { AppError } from "../../lib/http-error.js";
import { env } from "../../config/env.js";

export async function registerController(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = registerSchema.safeParse(req.body);

    if (!parsed.success) {
      const messages = parsed.error.issues.map((i) => i.message).join("; ");
      throw AppError.badRequest("validation_error", messages);
    }

    const result = await registerUser(parsed.data);

    res
      .cookie("refresh", result.refreshToken, {
        httpOnly: true,
        sameSite: "strict",
        secure: env.NODE_ENV === "production",
        path: "/api/auth",
        maxAge: getRefreshCookieMaxAge(),
      })
      .status(201)
      .json({ user: result.user, accessToken: result.accessToken });
  } catch (error) {
    next(error);
  }
}

export async function loginController(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = loginSchema.safeParse(req.body);

    if (!parsed.success) {
      const messages = parsed.error.issues.map((i) => i.message).join("; ");
      throw AppError.badRequest("validation_error", messages);
    }

    const result = await loginUser(parsed.data);

    res
      .cookie("refresh", result.refreshToken, {
        httpOnly: true,
        sameSite: "strict",
        secure: env.NODE_ENV === "production",
        path: "/api/auth",
        maxAge: getRefreshCookieMaxAge(),
      })
      .status(200)
      .json({ user: result.user, accessToken: result.accessToken });
  } catch (error) {
    next(error);
  }
}