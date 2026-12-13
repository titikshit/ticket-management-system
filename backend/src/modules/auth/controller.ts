import type { Request, Response, NextFunction } from "express";
import { registerSchema, loginSchema } from "./schema.js";
import { registerUser, loginUser, refreshSession, logoutSession, getRefreshCookieMaxAge } from "./service.js";
import { AppError } from "../../lib/http-error.js";
import { env } from "../../config/env.js";

const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true as const,
  sameSite: "strict" as const,
  secure: env.NODE_ENV === "production",
  path: "/api/auth",
};

function setRefreshCookie(res: Response, token: string): void {
  res.cookie("refresh", token, { ...REFRESH_COOKIE_OPTIONS, maxAge: getRefreshCookieMaxAge() });
}

function clearRefreshCookie(res: Response): void {
  res.cookie("refresh", "", { ...REFRESH_COOKIE_OPTIONS, maxAge: 0 });
}

export async function registerController(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = registerSchema.safeParse(req.body);

    if (!parsed.success) {
      const messages = parsed.error.issues.map((i) => i.message).join("; ");
      throw AppError.badRequest("validation_error", messages);
    }

    const result = await registerUser(parsed.data);

    setRefreshCookie(res, result.refreshToken);
    res.status(201).json({ user: result.user, accessToken: result.accessToken });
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

    setRefreshCookie(res, result.refreshToken);
    res.status(200).json({ user: result.user, accessToken: result.accessToken });
  } catch (error) {
    next(error);
  }
}

export async function refreshController(req: Request, res: Response, next: NextFunction) {
  try {
    const cookie = req.cookies?.refresh;

    if (!cookie) {
      throw AppError.unauthorized("missing_token", "Refresh cookie required");
    }

    const result = await refreshSession(cookie);

    setRefreshCookie(res, result.refreshToken);
    res.status(200).json({ accessToken: result.accessToken });
  } catch (error) {
    next(error);
  }
}

export async function logoutController(req: Request, res: Response, next: NextFunction) {
  try {
    const cookie = req.cookies?.refresh;

    if (cookie) {
      await logoutSession(cookie);
    }

    clearRefreshCookie(res);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}