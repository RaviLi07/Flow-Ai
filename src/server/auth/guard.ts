import { NextRequest } from "next/server";
import { SessionUser } from "@/lib/contracts/api";
import { Permission, hasPermission } from "@/lib/contracts/rbac";
import { ensureDatabaseReady } from "@/server/db/migrate";
import { AppError } from "@/server/http/response";
import { SESSION_COOKIE_NAME, verifySessionToken } from "./session";

function extractToken(req: NextRequest): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    return { token: authHeader.slice(7).trim(), viaCookie: false };
  }
  const cookieToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (cookieToken) {
    return { token: cookieToken, viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function verifyMutationOrigin(req: NextRequest, viaCookie: boolean): void {
  if (!viaCookie) return;
  const method = req.method.toUpperCase();
  if (["GET", "HEAD", "OPTIONS"].includes(method)) return;

  const requestedWith = req.headers.get("x-requested-with");
  if (requestedWith === "ProcureFlowUI" || requestedWith === "XMLHttpRequest") {
    return;
  }

  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (origin && host) {
    try {
      const parsed = new URL(origin);
      if (parsed.host === host) return;
    } catch {
      // fall through to reject
    }
    throw new AppError(403, "CSRF_REJECTED", "Cross-origin state-changing request rejected");
  }
}

export async function getOptionalSession(req: NextRequest): Promise<SessionUser | null> {
  await ensureDatabaseReady();
  const { token } = extractToken(req);
  if (!token) return null;
  return verifySessionToken(token);
}

export async function requireAuth(
  req: NextRequest,
  permission?: Permission
): Promise<SessionUser> {
  await ensureDatabaseReady();
  const { token, viaCookie } = extractToken(req);
  if (!token) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }

  verifyMutationOrigin(req, viaCookie);

  const user = await verifySessionToken(token);
  if (!user) {
    throw new AppError(401, "INVALID_SESSION", "Session expired or invalid");
  }

  if (permission && !hasPermission(user.role, permission)) {
    throw new AppError(
      403,
      "FORBIDDEN",
      `Role ${user.role} lacks required permission: ${permission}`
    );
  }

  return user;
}
