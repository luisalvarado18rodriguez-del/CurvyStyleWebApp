import type { Server } from "bun";
import { configServer } from "../config";

// Behind Traefik every request comes from the proxy's address, so the real
// client is in X-Forwarded-For. That header is only trusted when the peer is
// one of TRUSTED_PROXIES; anyone else could write whatever IP they like.

type Range = { bytes: number[]; prefix: number };

function ipv4Bytes(ip: string): number[] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const bytes = parts.map((part) =>
    /^\d{1,3}$/.test(part) ? Number(part) : NaN,
  );
  return bytes.every((b) => b >= 0 && b <= 255) ? bytes : null;
}

function ipv6Bytes(ip: string): number[] | null {
  if (!ip.includes(":")) return null;
  const [head, tail = ""] = ip.split("::");
  if (ip.split("::").length > 2) return null;
  const words = (text: string) => (text ? text.split(":") : []);
  const left = words(head);
  const right = words(tail);
  const missing = 8 - left.length - right.length;
  if (missing < 0 || (!ip.includes("::") && missing !== 0)) return null;
  const all = [...left, ...Array(missing).fill("0"), ...right];
  const bytes: number[] = [];
  for (const word of all) {
    if (!/^[0-9a-f]{1,4}$/i.test(word)) return null;
    const value = parseInt(word, 16);
    bytes.push(value >> 8, value & 0xff);
  }
  return bytes;
}

// IPv4-mapped IPv6 (::ffff:10.0.0.1) is treated as the IPv4 address.
export function normalizeIp(ip: string): string {
  const trimmed = ip.trim().toLowerCase();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(trimmed);
  return mapped ? mapped[1] : trimmed;
}

function toBytes(ip: string): number[] | null {
  const normalized = normalizeIp(ip);
  return ipv4Bytes(normalized) ?? ipv6Bytes(normalized);
}

export function parseRanges(list: string): Range[] {
  return list
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .flatMap((entry) => {
      const [address, prefixText] = entry.split("/");
      const bytes = toBytes(address);
      if (!bytes) return [];
      const prefix =
        prefixText === undefined ? bytes.length * 8 : Number(prefixText);
      return Number.isInteger(prefix) &&
        prefix >= 0 &&
        prefix <= bytes.length * 8
        ? [{ bytes, prefix }]
        : [];
    });
}

export function inRanges(ip: string, ranges: Range[]): boolean {
  const bytes = toBytes(ip);
  if (!bytes) return false;
  return ranges.some((range) => {
    if (range.bytes.length !== bytes.length) return false;
    for (let bit = 0; bit < range.prefix; bit++) {
      const index = bit >> 3;
      const mask = 0x80 >> (bit & 7);
      if ((range.bytes[index] & mask) !== (bytes[index] & mask)) return false;
    }
    return true;
  });
}

// Walks X-Forwarded-For from the right, skipping trusted proxies; the first
// untrusted address is the client.
export function resolveClientIp(
  peer: string | null,
  forwardedFor: string | null,
  trusted: Range[],
): string | null {
  if (!peer) return null;
  if (!trusted.length || !inRanges(peer, trusted) || !forwardedFor)
    return normalizeIp(peer);
  const hops = forwardedFor
    .split(",")
    .map((hop) => hop.trim())
    .filter((hop) => toBytes(hop));
  for (let i = hops.length - 1; i >= 0; i--)
    if (!inRanges(hops[i], trusted)) return normalizeIp(hops[i]);
  return normalizeIp(hops[0] ?? peer);
}

export function clientIp(
  request: Request,
  server: Server<unknown> | null | undefined,
  trusted: Range[],
): string | null {
  return resolveClientIp(
    server?.requestIP(request)?.address ?? null,
    request.headers.get("x-forwarded-for"),
    trusted,
  );
}

let configuredRanges: Range[] | undefined;
// The resolver used by the running server, built from TRUSTED_PROXIES.
export function defaultClientIp(
  request: Request,
  server: Server<unknown> | null | undefined,
): string | null {
  configuredRanges ??= parseRanges(configServer.server.trustedProxies);
  return clientIp(request, server, configuredRanges);
}
