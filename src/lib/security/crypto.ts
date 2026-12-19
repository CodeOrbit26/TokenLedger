import crypto from "crypto";
import { getServerEnv } from "@/config/env";

const AAD = Buffer.from("tokenledger-secret-v1", "utf8");
const TEST_EPHEMERAL_SECRET = crypto.randomBytes(32);

function getCipherKey(): Buffer {
  if (typeof window !== "undefined") {
    throw new Error("Server encryption helper must never run in the browser.");
  }
  const env = getServerEnv();
  if (env.ENCRYPTION_SECRET && env.ENCRYPTION_SECRET.length >= 16) {
    return crypto
      .createHash("sha256")
      .update(env.ENCRYPTION_SECRET, "utf8")
      .digest();
  }
  if (process.env.NODE_ENV === "test") {
    return TEST_EPHEMERAL_SECRET;
  }
  throw new Error(
    "ENCRYPTION_SECRET (minimum 16 characters) is required for authenticated credential encryption.",
  );
}

/**
 * Encrypts sensitive provider credentials using AES-256-GCM with random 96-bit IV + AAD.
 */
export function encryptSecret(plaintext: string): string {
  const key = getCipherKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(AAD);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptSecret(payload: string): string {
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Unsupported encrypted credential envelope version.");
  }
  const [, ivB64, tagB64, dataB64] = parts;
  const key = getCipherKey();
  const iv = Buffer.from(ivB64!, "base64");
  const tag = Buffer.from(tagB64!, "base64");
  const data = Buffer.from(dataB64!, "base64");

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAAD(AAD);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString(
    "utf8",
  );
}

export function maskSecret(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length <= 8) return "••••";
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

export function generateOwnerEditToken(): string {
  return `tlk_${crypto.randomBytes(18).toString("hex")}`;
}
