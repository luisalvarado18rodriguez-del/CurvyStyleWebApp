function numberEnv(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return value && Number.isFinite(parsed) ? parsed : fallback;
}

function booleanEnv(value: string | undefined, fallback: boolean): boolean {
  return value === undefined ? fallback : value.toLowerCase() === "true";
}

const env = process.env;
for (const name of [
  "JWT_SECRET",
  "DB_HOST",
  "DB_NAME",
  "DB_USER",
  "DB_PASSWORD",
] as const) {
  if (env.NODE_ENV === "production" && !env[name])
    throw new Error(`Falta ${name}`);
}

const timezone = env.TZ || "America/Lima";
env.TZ = timezone;

export const configServer = {
  server: {
    isProduction: env.NODE_ENV === "production",
    port: numberEnv(env.PORT, 3000),
    teamName: env.TEAM_NAME || "CurvyStyle",
    timezone,
    domainFrontend: env.DOMAIN_FRONTEND || "http://localhost:5003",
  },
  auth: {
    jwtSecret: env.JWT_SECRET || "curvystyle-development-only-secret",
    accessExpireIn: numberEnv(env.JWT_ACCESS_EXPIRE_IN, 900),
    refreshExpireIn: numberEnv(env.JWT_REFRESH_EXPIRE_IN, 604800),
  },
  session: { retentionDays: numberEnv(env.SESSION_RETENTION_DAYS, 30) },
  db: {
    host: env.DB_HOST || "",
    port: numberEnv(env.DB_PORT, 5432),
    name: env.DB_NAME || "",
    user: env.DB_USER || "",
    password: env.DB_PASSWORD || "",
    maxPoolSize: numberEnv(env.DB_MAX_POOL_SIZE, 10),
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
  },
  redis: { url: env.REDIS_URL || "" },
} as const;
