import { beforeAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { resetDbForTests } from "@/server/db/client";
import { ensureDatabaseReady } from "@/server/db/migrate";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { signSessionToken, verifySessionToken } from "@/server/auth/session";
import { Role } from "@/lib/contracts/enums";
import { hasPermission } from "@/lib/contracts/rbac";
import { POST as bootstrapPost } from "@/app/api/v1/auth/bootstrap/route";
import { POST as loginPost } from "@/app/api/v1/auth/login/route";
import { GET as meGet } from "@/app/api/v1/auth/me/route";
import { GET as deptsGet } from "@/app/api/v1/departments/route";
import { GET as budgetsGet } from "@/app/api/v1/budgets/route";

describe("Phase 1 — Foundation, Auth & Governance", () => {
  let adminToken = "";

  beforeAll(async () => {
    resetDbForTests();
    await ensureDatabaseReady();
  });

  it("hashes and verifies passwords with scrypt", async () => {
    const hash = await hashPassword("StrongPass#2026");
    expect(hash).toContain(":");
    expect(await verifyPassword("StrongPass#2026", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);
  });

  it("signs and verifies JWT sessions", async () => {
    const token = await signSessionToken({
      id: "usr-test",
      tenantId: "tenant-acme-001",
      tenantName: "Meridian",
      email: "test@meridian.example",
      fullName: "Test User",
      role: Role.PROCUREMENT_MANAGER,
      departmentId: null,
      supplierId: null,
    });
    const decoded = await verifySessionToken(token);
    expect(decoded?.email).toBe("test@meridian.example");
    expect(decoded?.role).toBe(Role.PROCUREMENT_MANAGER);
  });

  it("enforces 9-role RBAC permission matrix", () => {
    expect(hasPermission(Role.SUPER_ADMIN, "platform:manage")).toBe(true);
    expect(hasPermission(Role.REQUESTER, "platform:manage")).toBe(false);
    expect(hasPermission(Role.FINANCE_CONTROLLER, "invoices:approve")).toBe(true);
    expect(hasPermission(Role.SUPPLIER, "po:acknowledge")).toBe(true);
    expect(hasPermission(Role.SUPPLIER, "approvals:decide")).toBe(false);
  });

  it("bootstraps one-time admin and locks subsequent bootstrap attempts", async () => {
    const req = new NextRequest("http://localhost:3000/api/v1/auth/bootstrap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Foundation Admin",
        email: "admin-p1@meridian.example",
        password: "AdminPassword123!",
      }),
    });
    const res = await bootstrapPost(req);
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.ok).toBe(true);
    adminToken = body.data.token;

    // Second attempt must fail with 409
    const retry = await bootstrapPost(
      new NextRequest("http://localhost:3000/api/v1/auth/bootstrap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: "Attacker",
          email: "evil@meridian.example",
          password: "AdminPassword123!",
        }),
      })
    );
    expect(retry.status).toBe(409);
  });

  it("authenticates via login and returns seeded departments & budgets", async () => {
    const loginRes = await loginPost(
      new NextRequest("http://localhost:3000/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "admin-p1@meridian.example",
          password: "AdminPassword123!",
        }),
      })
    );
    expect(loginRes.status).toBe(200);

    const meRes = await meGet(
      new NextRequest("http://localhost:3000/api/v1/auth/me", {
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    expect(meRes.status).toBe(200);

    const deptRes = await deptsGet(
      new NextRequest("http://localhost:3000/api/v1/departments", {
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    const deptJson = await deptRes.json();
    expect(deptJson.data.length).toBeGreaterThanOrEqual(4);

    const budRes = await budgetsGet(
      new NextRequest("http://localhost:3000/api/v1/budgets", {
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    const budJson = await budRes.json();
    expect(budJson.data.length).toBeGreaterThanOrEqual(4);
  });
});
