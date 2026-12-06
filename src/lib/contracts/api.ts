import { Role } from "./enums";

export interface SessionUser {
  id: string;
  tenantId: string;
  tenantName: string;
  email: string;
  fullName: string;
  role: Role;
  departmentId: string | null;
  supplierId: string | null;
}

export interface ApiSuccess<T> {
  ok: true;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiError {
  ok: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;
