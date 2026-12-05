import { constants, publicEncrypt } from "node:crypto";

/**
 * Encrypts a value (Aadhaar number, OTP, mobile) with the ABDM public key.
 * ABDM expects RSA/ECB/OAEPWithSHA-1AndMGF1Padding, base64 encoded.
 */
export function encryptWithAbdmKey(value: string, publicKey: string): string {
  const pem = toPem(publicKey);
  const encrypted = publicEncrypt(
    {
      key: pem,
      padding: constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: "sha1",
    },
    Buffer.from(value, "utf8"),
  );
  return encrypted.toString("base64");
}

function toPem(key: string): string {
  const trimmed = key.trim();
  if (trimmed.includes("BEGIN PUBLIC KEY")) return trimmed;
  const body = trimmed.replace(/\s+/g, "").match(/.{1,64}/g)?.join("\n") ?? trimmed;
  return `-----BEGIN PUBLIC KEY-----\n${body}\n-----END PUBLIC KEY-----`;
}
