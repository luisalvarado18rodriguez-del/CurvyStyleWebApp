import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { configServer } from "../config";

export type AccessTokenClaims = {
  id: number;
  email: string;
  fullName: string;
  role: "admin" | "seller";
  sid: string;
};

const encodeKey = (secret: string) => new TextEncoder().encode(secret);

export const generateToken = async (
  payload: Record<string, unknown>,
  secret: string,
  expiresInSeconds: number = configServer.auth.accessExpireIn,
): Promise<string> => {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + expiresInSeconds)
    .sign(encodeKey(secret));
};

export const generateAccessToken = (claims: AccessTokenClaims) =>
  generateToken(claims, configServer.auth.jwtSecret);

export const verifyToken = async (
  token: string,
  secret: string,
): Promise<JWTPayload | null> => {
  try {
    const { payload } = await jwtVerify(token, encodeKey(secret), {
      algorithms: ["HS256"],
    });
    return payload;
  } catch {
    return null;
  }
};

export const validateToken = async (
  authHeader: string | undefined,
  secret: string,
): Promise<JWTPayload | { error: string; status: number }> => {
  if (!authHeader?.startsWith("Bearer "))
    return { error: "No se ha enviado el token", status: 401 };
  const token = authHeader.split(" ")[1];
  const decoded = await verifyToken(token, secret);
  if (!decoded) return { error: "Token inválido", status: 401 };
  return decoded;
};
