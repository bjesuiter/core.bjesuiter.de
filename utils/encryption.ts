import { Buffer } from "node:buffer";

const prefix = "aes-256-gcm$";

/**
 * Encrypts a secret for storage. `rowId` is authenticated along with it, so a value that is
 * copied to another row cannot be decrypted there.
 */
export async function encryptSecret(secret: string, rowId: string, key: string): Promise<string> {
  const encoder = new TextEncoder();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: encoder.encode(rowId) },
    await importKey(key),
    encoder.encode(secret),
  );
  return prefix + [iv, new Uint8Array(data)].map(toBase64).join("$");
}

/** Returns values that were stored before encryption was introduced unchanged. */
export async function decryptSecret(stored: string, rowId: string, key: string): Promise<string> {
  if (!stored.startsWith(prefix)) return stored;
  const [iv, data] = stored.slice(prefix.length).split("$").map(fromBase64);
  const secret = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv, additionalData: new TextEncoder().encode(rowId) },
    await importKey(key),
    data,
  );
  return new TextDecoder().decode(secret);
}

function importKey(key: string) {
  return crypto.subtle.importKey("raw", fromBase64(key), "AES-GCM", false, ["encrypt", "decrypt"]);
}

function toBase64(bytes: Uint8Array) {
  return Buffer.from(bytes).toString("base64");
}

function fromBase64(text: string) {
  return new Uint8Array(Buffer.from(text, "base64"));
}
