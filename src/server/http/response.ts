import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function ok<T>(data: T, status = 200, meta?: Record<string, unknown>) {
  return NextResponse.json(
    meta ? { ok: true, data, meta } : { ok: true, data },
    { status }
  );
}

export function fail(
  status: number,
  code: string,
  message: string,
  details?: unknown
) {
  return NextResponse.json(
    { ok: false, error: { code, message, ...(details !== undefined ? { details } : {}) } },
    { status }
  );
}

export function handleRouteError(error: unknown) {
  if (error instanceof AppError) {
    return fail(error.status, error.code, error.message, error.details);
  }
  if (error instanceof ZodError) {
    return fail(
      400,
      "VALIDATION_ERROR",
      error.issues[0]?.message || "Invalid request payload",
      error.issues
    );
  }
  console.error("[ProcureFlow API Error]", error);
  return fail(500, "INTERNAL_ERROR", "An unexpected server error occurred");
}
