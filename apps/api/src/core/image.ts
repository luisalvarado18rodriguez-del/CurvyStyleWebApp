// Uploaded images are identified by their first bytes, never by the name or
// the Content-Type the client claims.
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

const signatures: {
  type: string;
  extension: string;
  matches: (b: Uint8Array) => boolean;
}[] = [
  {
    type: "image/jpeg",
    extension: "jpg",
    matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  {
    type: "image/png",
    extension: "png",
    matches: (b) =>
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every(
        (v, i) => b[i] === v,
      ),
  },
  {
    type: "image/webp",
    extension: "webp",
    matches: (b) =>
      String.fromCharCode(...b.subarray(0, 4)) === "RIFF" &&
      String.fromCharCode(...b.subarray(8, 12)) === "WEBP",
  },
];

export const ALLOWED_IMAGE_TYPES = new Set(signatures.map((s) => s.type));

export function detectImage(bytes: Uint8Array) {
  return signatures.find((s) => s.matches(bytes)) ?? null;
}
