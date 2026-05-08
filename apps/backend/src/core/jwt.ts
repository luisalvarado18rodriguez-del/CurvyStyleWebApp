import { SignJWT, jwtVerify, type JWTPayload } from 'jose'

export const generateToken = async (payload: Record<string, unknown>, secret: string): Promise<string> => {
  const key = new TextEncoder().encode(secret)
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime('1d')
    .setIssuedAt()
    .sign(key)
}

export const verifyToken = async (token: string, secret: string): Promise<JWTPayload | null> => {
  try {
    const key = new TextEncoder().encode(secret)
    const { payload } = await jwtVerify(token, key)
    return payload
  } catch {
    return null
  }
}

export const validateToken = async (
  authHeader: string | undefined,
  secret: string
): Promise<JWTPayload | { error: string; status: number }> => {
  if (!authHeader?.startsWith('Bearer ')) return { error: 'No se ha enviado el token', status: 401 }
  const token = authHeader.split(' ')[1]
  const decoded = await verifyToken(token, secret)
  if (!decoded) return { error: 'Token inválido', status: 401 }
  return decoded
}
