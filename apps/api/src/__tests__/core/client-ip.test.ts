import { describe, expect, it } from "bun:test";
import { inRanges, parseRanges, resolveClientIp } from "../../core/client-ip";

const traefik = parseRanges("172.16.0.0/12, 10.0.0.0/8, fd00::/8");

describe("parseRanges / inRanges", () => {
  it("matches IPv4 and IPv6 CIDRs, including IPv4-mapped IPv6", () => {
    expect(inRanges("172.18.0.5", traefik)).toBe(true);
    expect(inRanges("::ffff:10.1.2.3", traefik)).toBe(true);
    expect(inRanges("fd12::1", traefik)).toBe(true);
    expect(inRanges("192.168.1.1", traefik)).toBe(false);
    expect(inRanges("8.8.8.8", traefik)).toBe(false);
  });

  it("ignores malformed entries", () => {
    expect(parseRanges("nope, 300.1.1.1/8, 10.0.0.0/99, 1.2.3.4")).toHaveLength(
      1,
    );
  });
});

describe("resolveClientIp", () => {
  it("uses the peer when no proxy is trusted", () => {
    expect(resolveClientIp("203.0.113.1", "1.1.1.1", [])).toBe("203.0.113.1");
  });

  it("ignores X-Forwarded-For from an untrusted peer", () => {
    expect(resolveClientIp("203.0.113.1", "1.1.1.1", traefik)).toBe(
      "203.0.113.1",
    );
  });

  it("takes the right-most untrusted hop behind Traefik", () => {
    // A client may prepend a fake address; only what Traefik appended counts.
    expect(
      resolveClientIp("172.18.0.2", "6.6.6.6, 198.51.100.4", traefik),
    ).toBe("198.51.100.4");
    expect(
      resolveClientIp("172.18.0.2", "198.51.100.4, 10.0.0.3", traefik),
    ).toBe("198.51.100.4");
  });

  it("falls back to the peer when the header is missing", () => {
    expect(resolveClientIp("172.18.0.2", null, traefik)).toBe("172.18.0.2");
    expect(resolveClientIp(null, "1.1.1.1", traefik)).toBeNull();
  });
});
