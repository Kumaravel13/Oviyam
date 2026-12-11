import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";
import { validationFailed } from "../lib/errors";

type Source = "body" | "query" | "params";

export function validate<T>(schema: ZodType<T>, source: Source = "body") {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      return next(validationFailed(result.error.issues));
    }
    if (source === "body") req.body = result.data;
    else if (source === "query") (req as Request & { validatedQuery?: T }).validatedQuery = result.data;
    else (req as Request & { validatedParams?: T }).validatedParams = result.data;
    next();
  };
}

export function validatedQuery<T>(req: Request): T {
  return (req as Request & { validatedQuery: T }).validatedQuery;
}
