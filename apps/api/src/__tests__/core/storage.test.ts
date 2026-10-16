import { describe, expect, it } from "bun:test";
import {
  buildObjectKey,
  createStorage,
  type S3ObjectClient,
} from "../../core/storage";

function fakeS3() {
  const calls: unknown[][] = [];
  let exists = true;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array([1, 2]));
      controller.close();
    },
  });
  const client: S3ObjectClient = {
    write: async (...args) => {
      calls.push(["write", ...args]);
      return 2;
    },
    file: (key) => ({
      exists: async () => {
        calls.push(["exists", key]);
        return exists;
      },
      stat: async () => {
        calls.push(["stat", key]);
        return { type: "image/png" };
      },
      stream: () => {
        calls.push(["stream", key]);
        return stream;
      },
    }),
    delete: async (key) => {
      calls.push(["delete", key]);
    },
    presign: (key, options) => {
      calls.push(["presign", key, options]);
      return `signed:${key}`;
    },
  };
  return {
    client,
    calls,
    setExists: (value: boolean) => {
      exists = value;
    },
    stream,
  };
}

describe("buildObjectKey", () => {
  it("removes traversal and unsafe extensions while keeping unique keys", () => {
    const key = buildObjectKey("../products\\../../images", "..\\photo.JPG");
    expect(key).toMatch(/^products\/images\/[0-9a-f-]{36}\.jpg$/);
    expect(key).not.toContain("..");
    expect(buildObjectKey("products", "photo.jpg")).not.toBe(
      buildObjectKey("products", "photo.jpg"),
    );
    expect(buildObjectKey("", "file.<script>")).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("R2 storage", () => {
  it("passes the key and content type to S3 and returns object metadata", async () => {
    const fake = fakeS3();
    const storage = createStorage(fake.client);
    const bytes = new Uint8Array([1, 2]);
    await storage.putObject("products/photo.png", bytes, "image/png");
    const object = await storage.getObject("products/photo.png");
    expect(object).toEqual({ body: fake.stream, contentType: "image/png" });
    expect(fake.calls.slice(0, 4)).toEqual([
      ["write", "products/photo.png", bytes, { type: "image/png" }],
      ["exists", "products/photo.png"],
      ["stat", "products/photo.png"],
      ["stream", "products/photo.png"],
    ]);
  });

  it("returns null for a missing key, and forwards delete and signing", async () => {
    const fake = fakeS3();
    fake.setExists(false);
    const storage = createStorage(fake.client);
    expect(await storage.getObject("missing")).toBeNull();
    await storage.deleteObject("old");
    expect(storage.presignGetUrl("photo", 90)).toBe("signed:photo");
    expect(fake.calls).toEqual([
      ["exists", "missing"],
      ["delete", "old"],
      ["presign", "photo", { method: "GET", expiresIn: 90 }],
    ]);
  });
});
