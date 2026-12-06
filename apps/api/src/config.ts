function numberEnv(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return value && Number.isFinite(parsed) ? parsed : fallback;
}

function booleanEnv(value: string | undefined, fallback: boolean): boolean {
  return value === undefined ? fallback : value.toLowerCase() === "true";
}

const env = process.env;

// Secure by default: only an explicit development or test run may fall back
// to local defaults. An unset NODE_ENV is treated like production.
const isLocalRun = env.NODE_ENV === "development" || env.NODE_ENV === "test";
const DEV_JWT_SECRET = "curvystyle-development-only-secret";
const PLACEHOLDER_JWT_SECRETS = new Set([
  DEV_JWT_SECRET,
  "replace-with-a-long-random-secret",
]);
const MIN_JWT_SECRET_LENGTH = 32;

if (!isLocalRun) {
  for (const name of ["DB_HOST", "DB_NAME", "DB_USER", "DB_PASSWORD"] as const)
    if (!env[name]) throw new Error(`Falta ${name}`);
  const secret = env.JWT_SECRET ?? "";
  if (
    secret.length < MIN_JWT_SECRET_LENGTH ||
    PLACEHOLDER_JWT_SECRETS.has(secret)
  )
    throw new Error(
      `JWT_SECRET inválido: usa un valor aleatorio de al menos ${MIN_JWT_SECRET_LENGTH} caracteres (openssl rand -hex 32)`,
    );
}

const timezone = env.TZ || "America/Lima";
env.TZ = timezone;

export const configServer = {
  server: {
    isProduction: env.NODE_ENV === "production",
    isDevelopment: env.NODE_ENV === "development",
    port: numberEnv(env.PORT, 3000),
    teamName: env.TEAM_NAME || "CurvyStyle",
    timezone,
    domainFrontend: env.DOMAIN_FRONTEND || "http://localhost:5003",
    maxBodyBytes: numberEnv(env.MAX_BODY_BYTES, 5 * 1024 * 1024),
    // Comma-separated IPs/CIDRs of the reverse proxy (Traefik). Only requests
    // coming from them may set the client IP through X-Forwarded-For.
    trustedProxies: env.TRUSTED_PROXIES || "",
    rateLimitPerMinute: numberEnv(env.RATE_LIMIT_PER_MINUTE, 300),
  },
  auth: {
    jwtSecret: env.JWT_SECRET || DEV_JWT_SECRET,
    accessExpireIn: numberEnv(env.JWT_ACCESS_EXPIRE_IN, 900),
    refreshExpireIn: numberEnv(env.JWT_REFRESH_EXPIRE_IN, 604800),
    // The web keeps its refresh token in this HttpOnly cookie. Use "None"
    // only if the web and the API live on different sites.
    refreshCookieSameSite:
      (["Strict", "Lax", "None"] as const).find(
        (value) => value === env.REFRESH_COOKIE_SAMESITE,
      ) ?? "Strict",
  },
  session: { retentionDays: numberEnv(env.SESSION_RETENTION_DAYS, 30) },
  db: {
    host: env.DB_HOST || "",
    port: numberEnv(env.DB_PORT, 5432),
    name: env.DB_NAME || "",
    user: env.DB_USER || "",
    password: env.DB_PASSWORD || "",
    maxPoolSize: numberEnv(env.DB_MAX_POOL_SIZE, 10),
    // Turn on when the database is reached outside the Docker/Tailscale network.
    ssl: booleanEnv(env.DB_SSL, false),
  },
  email: {
    host: env.EMAIL_HOST || "",
    port: numberEnv(env.EMAIL_PORT, 587),
    secure: booleanEnv(env.EMAIL_SECURE, false),
    user: env.EMAIL_USER || "",
    password: env.EMAIL_PASSWORD || "",
  },
  r2: {
    endpoint: env.R2_ENDPOINT || "",
    accessKeyId: env.R2_ACCESS_KEY_ID || "",
    secretAccessKey: env.R2_SECRET_ACCESS_KEY || "",
    bucket: env.R2_BUCKET || "",
    urlExpiresIn: numberEnv(env.R2_URL_EXPIRES_IN, 3600),
    // When set (an R2 public bucket domain), /files/* redirects there so
    // images do not travel through the API server.
    publicUrl: (env.R2_PUBLIC_URL || "").replace(/\/+$/, ""),
  },
  redis: { url: env.REDIS_URL || "" },
} as const;
