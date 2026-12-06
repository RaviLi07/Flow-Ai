import { beforeAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { resetDbForTests } from "@/server/db/client";
import { ensureDatabaseReady } from "@/server/db/migrate";
import { checkRateLimit, resetRateLimiter } from "@/server/auth/rate-limit";
import { signSessionToken } from "@/server/auth/session";
import { Role } from "@/lib/contracts/enums";
import { GET as requisitionsGet } from "@/app/api/v1/requisitions/route";
import { GET as platformMetricsGet } from "@/app/api/v1/platform/metrics/route";
import { POST as registerPost } from "@/app/api/v1/auth/register/route";

describe("Security — OWASP Controls, RBAC & Multi-Tenant Isolation", () => {
  beforeAll(async () => {
    resetDbForTests();
    await ensureDatabaseReady();
    resetRateLimiter();
  });

  it("blocks unauthenticated requests to protected API routes", async () => {
    const res = await requisitionsGet(
      new NextRequest("http://localhost:3000/api/v1/requisitions")
    );
    expect(res.status).toBe(401);
  });

  it("enforces RBAC by blocking non-Super-Admin access to platform governance", async () => {
    const buyerToken = await signSessionToken({
      id: "usr-buyer",
      tenantId: "tenant-acme-001",
      tenantName: "Meridian",
      email: "buyer@meridian.example",
      fullName: "Buyer",
      role: Role.BUYER,
      departmentId: null,
      supplierId: null,
    });

    const res = await platformMetricsGet(
      new NextRequest("http://localhost:3000/api/v1/platform/metrics", {
        headers: { Authorization: `Bearer ${buyerToken}` },
      })
    );
    expect(res.status).toBe(403);
  });

  it("isolates tenant data so a newly provisioned tenant sees zero records from Meridian", async () => {
    const regRes = await registerPost(
      new NextRequest("http://localhost:3000/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: "Isolated Tenant Owner",
          email: "owner@isolated-corp.example",
          password: "SecurePassword99!",
          companyName: "Isolated Aerospace Corp",
          joinDefaultWorkspace: false,
        }),
      })
    );
    expect(regRes.status).toBe(201);
    const regJson = await regRes.json();
    const isolatedToken = regJson.data.token;

    const prRes = await requisitionsGet(
      new NextRequest("http://localhost:3000/api/v1/requisitions", {
        headers: { Authorization: `Bearer ${isolatedToken}` },
      })
    );
    const prJson = await prRes.json();
    expect(prJson.ok).toBe(true);
    expect(prJson.data).toHaveLength(0);
  });

  it("enforces sliding-window rate limiting", () => {
    const key = "test-rate-limit";
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(false);
  });
});
