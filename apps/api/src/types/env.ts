// Legacy controller bindings until the Elysia routes replace Hono in step B.
export interface Bindings {
  DB: unknown;
  R2: {
    get(key: string): Promise<{
      body: unknown;
      httpMetadata?: { contentType?: string };
    } | null>;
  };
  JWT_SECRET: string;
}
