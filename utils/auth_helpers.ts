import { Buffer } from "node:buffer";

export function generateSecureRandomString(): string {
  // Human readable alphabet (a-z, 0-9 without l, o, 0, 1 to avoid confusion)
  const alphabet = "abcdefghijklmnpqrstuvwxyz23456789";

  // Generate 24 bytes = 192 bits of entropy.
  // We're only going to use 5 bits per byte so the total entropy will be 192 * 5 / 8 = 120 bits
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);

  let id = "";
  for (let i = 0; i < bytes.length; i++) {
    // >> 3 s"removes" the right-most 3 bits of the byte
    id += alphabet[bytes[i] >> 3];
  }
  return id;
}

/** For random secrets only. Passwords need hashPassword. */
export async function hashSecret(secret: string): Promise<Uint8Array> {
  const secretBytes = new TextEncoder().encode(secret);
  const secretHashBuffer = await crypto.subtle.digest("SHA-256", secretBytes);
  const uint8Array = new Uint8Array(secretHashBuffer);

  return uint8Array;
}

const tokenPrefix = "sha256$";

/** Hashes a generated token for storage as text. */
export async function hashToken(token: string): Promise<string> {
  return tokenPrefix + Buffer.from(await hashSecret(token)).toString("base64");
}

/** Also accepts tokens that were stored in plain text before hashing was introduced. */
export async function verifyToken(token: string, stored: string): Promise<boolean> {
  const expected = stored.startsWith(tokenPrefix) ? stored : await hashToken(stored);
  return constantTimeEqual(Buffer.from(await hashToken(token)), Buffer.from(expected));
}

type StoredPassword = { passwordHash: Uint8Array; passwordSalt: string };

// The salt names its algorithm. Salts without this prefix belong to old SHA-256 hashes.
const pbkdf2Prefix = "pbkdf2-sha256-600000$";

export async function hashPassword(password: string): Promise<StoredPassword> {
  const passwordSalt = pbkdf2Prefix + generateSecureRandomString();
  return { passwordSalt, passwordHash: await pbkdf2(password, passwordSalt) };
}

export async function verifyPassword(password: string, stored: StoredPassword): Promise<boolean> {
  const hash = isOutdatedPassword(stored)
    ? await hashSecret(password + stored.passwordSalt)
    : await pbkdf2(password, stored.passwordSalt);
  return constantTimeEqual(hash, stored.passwordHash);
}

export function isOutdatedPassword({ passwordSalt }: Pick<StoredPassword, "passwordSalt">) {
  return !passwordSalt.startsWith(pbkdf2Prefix);
}

// Deployed Workers can reject more than 100,000 iterations per call, so chain six calls.
async function pbkdf2(password: string, salt: string): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const params = {
    name: "PBKDF2",
    hash: "SHA-256",
    salt: encoder.encode(salt),
    iterations: 100_000,
  };
  let derived = encoder.encode(password);
  for (let round = 0; round < 6; round++) {
    const key = await crypto.subtle.importKey("raw", derived, "PBKDF2", false, ["deriveBits"]);
    derived = new Uint8Array(await crypto.subtle.deriveBits(params, key, 256));
  }
  return derived;
}

export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) {
    return false;
  }
  let c = 0;
  for (let i = 0; i < a.byteLength; i++) {
    c |= a[i] ^ b[i];
  }
  return c === 0;
}
