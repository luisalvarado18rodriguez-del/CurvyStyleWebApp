import jwt, { JwtPayload } from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'curvystyle-secret-key-change-me-in-production';
const EXPIRES_IN = '1d';

export const generateToken = (payload: any) => {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: EXPIRES_IN });
};

export const verifyToken = (token: string) => {
    try {
        return jwt.verify(token, JWT_SECRET) as JwtPayload;
    } catch (error) {
        return null;
    }
};

export const extractToken = (headers: any): string | null => {
    const authorization = headers?.authorization as string | undefined;
    if (!authorization || !authorization.startsWith('Bearer ')) {
        return null;
    }
    return authorization.split(' ')[1];
};

export const validateToken = async (headers: any) => {
    const token = extractToken(headers);
    if (!token) {
        return { error: 'No se ha enviado el token', status: 401 };
    }
    try {
        const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
        return decoded;
    } catch (error) {
        return { error: 'Token inválido', status: 401 };
    }
};
