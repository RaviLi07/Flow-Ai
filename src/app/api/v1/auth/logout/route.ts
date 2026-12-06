import { clearSessionCookie } from "@/server/auth/session";
import { ok } from "@/server/http/response";

export async function POST() {
  const res = ok({ signedOut: true });
  clearSessionCookie(res);
  return res;
}
