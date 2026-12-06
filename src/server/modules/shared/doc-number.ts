import crypto from "node:crypto";

export function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export function makeDocNumber(prefix: string, sequenceHint: number): string {
  const year = new Date().getFullYear();
  const seq = String(sequenceHint).padStart(4, "0");
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `${prefix}-${year}-${seq}-${suffix}`;
}
