import crypto from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { NextResponse } from "next/server";
import { SessionUser } from "@/lib/contracts/api";
import { Role } from "@/lib/contracts/enums";

export const SESSION_COOKIE_NAME = "pf_session";

const globalForSecret = globalThis as unknown as {
  __pfSessionSecret?: Uint8Array;
};

function getSessionSecret(): Uint8Array {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return new TextEncoder().encode(process.env.SESSION_SECRET);
  }
  if (!globalForSecret.__pfSessionSecret) {
    globalForSecret.__pfSessionSecret = crypto.randomBytes(32);
  }
  return globalForSecret.__pfSessionSecret;
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    sub: user.id,
    tenantId: user.tenantId,
    tenantName: user.tenantName,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    departmentId: user.departmentId,
    supplierId: user.supplierId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(getSessionSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getSessionSecret());
    if (!payload.sub || !payload.tenantId || !payload.email || !payload.role) {
      return null;
    }
    return {
      id: String(payload.sub),
      tenantId: String(payload.tenantId),
      tenantName: String(payload.tenantName || ""),
      email: String(payload.email),
      fullName: String(payload.fullName || ""),
      role: payload.role as Role,
      departmentId: payload.departmentId ? String(payload.departmentId) : null,
      supplierId: payload.supplierId ? String(payload.supplierId) : null,
    };
  } catch {
    return null;
  }
}

export function attachSessionCookie(res: NextResponse, token: string): void {
  const isLocalHttp = process.env.NODE_ENV === "test";
  const parts = [
    `${SESSION_COOKIE_NAME}=${token}`,
    "Path=/",
    "HttpOnly",
    "Max-Age=86400",
    ...(isLocalHttp
      ? ["SameSite=Lax"]
      : ["Secure", "SameSite=None", "Partitioned"]),
  ];
  res.headers.append("Set-Cookie", parts.join("; "));
}

export function clearSessionCookie(res: NextResponse): void {
  const isLocalHttp = process.env.NODE_ENV === "test";
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "Max-Age=0",
    ...(isLocalHttp
      ? ["SameSite=Lax"]
      : ["Secure", "SameSite=None", "Partitioned"]),
  ];
  res.headers.append("Set-Cookie", parts.join("; "));
}
