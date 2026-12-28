import { createHmac } from "node:crypto";

// Makes an email-verification token like Better Auth does (an HS256 JWT with
// the email), so tests can build a link that is valid, expired or forged
// without reading the server log. Used by the Vitest and Playwright tests.

const b64 = (value: string | Buffer) => Buffer.from(value).toString("base64url");

export function verificationToken(
  email: string,
  secret: string,
  expiresInSeconds = 3600,
): string {
  const now = Math.floor(Date.now() / 1000);
  const head = b64(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64(
    JSON.stringify({ email: email.toLowerCase(), iat: now, exp: now + expiresInSeconds }),
  );
  const signature = createHmac("sha256", secret).update(`${head}.${body}`).digest();
  return `${head}.${body}.${b64(signature)}`;
}
