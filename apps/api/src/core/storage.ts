import { randomUUID } from "node:crypto";
import { S3Client } from "bun";
import { configServer } from "../config";

export type ObjectData = string | Uint8Array | ArrayBuffer | Blob;
export interface StoredObject {
  body: ReadableStream<Uint8Array> | Uint8Array;
  contentType?: string;
}

export interface Storage {
  putObject(key: string, data: ObjectData, contentType: string): Promise<void>;
  getObject(key: string): Promise<StoredObject | null>;
  deleteObject(key: string): Promise<void>;
  presignGetUrl(key: string, expiresIn?: number): string;
}

export interface S3ObjectClient {
  write(
    key: string,
    data: ObjectData,
    options: { type: string },
  ): Promise<number>;
  file(key: string): {
    exists(): Promise<boolean>;
    stat(): Promise<{ type: string }>;
    stream(): ReadableStream<Uint8Array>;
  };
  delete(key: string): Promise<void>;
  presign(key: string, options: { method: "GET"; expiresIn: number }): string;
}

export function buildObjectKey(prefix: string, originalName: string): string {
  const segments = prefix
    .split(/[\\/]+/)
    .map((part) => part.replace(/[^a-zA-Z0-9_-]/g, "-").replace(/^-+|-+$/g, ""))
    .filter(Boolean);
  const basename = originalName.split(/[\\/]+/).pop() ?? "";
  const extension = basename.includes(".")
    ? basename.slice(basename.lastIndexOf(".") + 1)
    : "";
  const safeExtension = /^[a-z0-9]{1,10}$/i.test(extension)
    ? `.${extension.toLowerCase()}`
    : "";
  return [...segments, `${randomUUID()}${safeExtension}`].join("/");
}

export class R2Storage implements Storage {
  constructor(private readonly client: S3ObjectClient) {}

  async putObject(
    key: string,
    data: ObjectData,
    contentType: string,
  ): Promise<void> {
    await this.client.write(key, data, { type: contentType });
  }

  async getObject(key: string): Promise<StoredObject | null> {
    const file = this.client.file(key);
    if (!(await file.exists())) return null;
    const metadata = await file.stat();
    return { body: file.stream(), contentType: metadata.type || undefined };
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.delete(key);
  }

  presignGetUrl(key: string, expiresIn = configServer.r2.urlExpiresIn): string {
    return this.client.presign(key, { method: "GET", expiresIn });
  }
}

export function createStorage(client?: S3ObjectClient): Storage {
  if (client) return new R2Storage(client);
  const { endpoint, accessKeyId, secretAccessKey, bucket } = configServer.r2;
  if (!endpoint || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error("Almacenamiento R2 no configurado");
  }
  return new R2Storage(
    new S3Client({
      endpoint,
      accessKeyId,
      secretAccessKey,
      bucket,
      region: "auto",
    }),
  );
}

let liveStorage: Storage | undefined;
function activeStorage(): Storage {
  return (liveStorage ??= createStorage());
}
export const storage: Storage = {
  putObject: (key, data, contentType) =>
    activeStorage().putObject(key, data, contentType),
  getObject: (key) => activeStorage().getObject(key),
  deleteObject: (key) => activeStorage().deleteObject(key),
  presignGetUrl: (key, expiresIn) =>
    activeStorage().presignGetUrl(key, expiresIn),
};
