import type { ErrorRequestHandler } from "express";
import { AppError } from "../lib/http-error.js";

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }

  res.status(500).json({ error: { code: "internal_error", message: "Unexpected error" } });
};
