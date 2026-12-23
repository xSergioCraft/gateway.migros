import { createHash, randomBytes } from "crypto";

export const ACCOUNT_RESET_COOKIE = "gateway_account_reset";
export const ACCOUNT_RESET_TTL_MS = 24 * 60 * 60 * 1000;

export function createAccountResetToken() {
  return randomBytes(32).toString("hex");
}

export function hashAccountResetToken(token) {
  return `account-reset:${createHash("sha256").update(token).digest("hex")}`;
}

export function isAccountResetToken(token) {
  return typeof token === "string" && /^[a-f0-9]{64}$/i.test(token);
}

export function isAccountResetExpired(createdAt) {
  const createdAtMs = Date.parse(createdAt || "");
  return !Number.isFinite(createdAtMs)
    || createdAtMs > Date.now()
    || Date.now() - createdAtMs > ACCOUNT_RESET_TTL_MS;
}
