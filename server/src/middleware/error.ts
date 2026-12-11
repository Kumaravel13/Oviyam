import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { ApiError } from "../lib/errors";
import { env } from "../env";

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    error: { code: "NOT_FOUND", message: `No route for ${req.method} ${req.originalUrl}` },
  });
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ApiError) {
    res.status(error.status).json({
      error: { code: error.code, message: error.message, details: error.details },
    });
    return;
  }
  if (error instanceof ZodError) {
    res.status(422).json({
      error: { code: "VALIDATION_FAILED", message: "Check the highlighted fields", details: error.issues },
    });
    return;
  }
  if (error?.name === "MulterError") {
    res.status(422).json({ error: { code: "UPLOAD_FAILED", message: "That image could not be read" } });
    return;
  }
  if (error?.code === 11000) {
    res.status(409).json({
      error: { code: "DUPLICATE", message: "That record already exists" },
    });
    return;
  }
  if (!env.isTest) console.error(error);
  res.status(500).json({
    error: {
      code: "INTERNAL",
      message: "Something went wrong on our side. Try again.",
    },
  });
};
