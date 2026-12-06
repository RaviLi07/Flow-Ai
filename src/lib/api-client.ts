"use client";

import { ApiResponse } from "@/lib/contracts/api";

// Kept strictly in JS memory — never written to localStorage or sessionStorage
let memoryToken: string | null = null;

export function setMemoryToken(token: string | null) {
  memoryToken = token;
}

export function getMemoryToken(): string | null {
  return memoryToken;
}

export class ApiClientError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set("X-Requested-With", "ProcureFlowUI");
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (memoryToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${memoryToken}`);
  }

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: "include",
  });

  const payload = (await res.json().catch(() => null)) as ApiResponse<T> | null;
  if (!res.ok || !payload || !payload.ok) {
    const code = payload && !payload.ok ? payload.error.code : "REQUEST_FAILED";
    const message =
      payload && !payload.ok
        ? payload.error.message
        : `Request failed with status ${res.status}`;
    throw new ApiClientError(res.status, code, message);
  }

  return payload.data;
}

export async function apiDownload(path: string, filename: string): Promise<void> {
  const headers = new Headers({ "X-Requested-With": "ProcureFlowUI" });
  if (memoryToken) {
    headers.set("Authorization", `Bearer ${memoryToken}`);
  }
  const res = await fetch(path, { headers, credentials: "include" });
  if (!res.ok) {
    throw new ApiClientError(res.status, "DOWNLOAD_FAILED", "Unable to download file");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
