import { timingSafeEqual } from "node:crypto";

// PBKDF2-SHA256 via Web Crypto, no external dependency. OWASP (2023) asks for
// 600k iterations. The count is stored in the hash, so it can rise later and
// old hashes keep working until the user's next login rehashes them.
export const PASSWORD_ITERATIONS = 600_000;
const LEGACY_ITERATIONS = 100_000;
const KEY_LEN = 256;
const PREFIX = "pbkdf2_sha256";

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function derive(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    key,
    KEY_LEN,
  );
  return new Uint8Array(bits);
}

type ParsedHash = {
  iterations: number;
  salt: Uint8Array<ArrayBuffer>;
  hash: Uint8Array;
};

// "pbkdf2_sha256$<iterations>$<salt>$<hash>", or the legacy "<salt>:<hash>".
function parse(stored: string): ParsedHash | null {
  try {
    const parts = stored.split("$");
    if (parts.length === 4 && parts[0] === PREFIX) {
      const iterations = Number(parts[1]);
      if (!Number.isInteger(iterations) || iterations < 1) return null;
      return {
        iterations,
        salt: fromBase64(parts[2]),
        hash: fromBase64(parts[3]),
      };
    }
    const [salt, hash] = stored.split(":");
    if (!salt || !hash) return null;
    return {
      iterations: LEGACY_ITERATIONS,
      salt: fromBase64(salt),
      hash: fromBase64(hash),
    };
  } catch {
    return null;
  }
}

export async function hashPassword(
  password: string,
  iterations = PASSWORD_ITERATIONS,
): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(password, salt, iterations);
  return `${PREFIX}$${iterations}$${toBase64(salt)}$${toBase64(hash)}`;
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const parsed = parse(stored);
  if (!parsed) return false;
  const actual = await derive(password, parsed.salt, parsed.iterations);
  return (
    parsed.hash.length === actual.length && timingSafeEqual(parsed.hash, actual)
  );
}

// True for legacy or weaker hashes; the login rehashes them.
export function needsRehash(stored: string): boolean {
  const parsed = parse(stored);
  return !parsed || parsed.iterations < PASSWORD_ITERATIONS;
}
