import { Elysia, t } from 'elysia';
import { coreService } from './core.service';
import { generateToken, validateToken } from '../../core/jwt';
import { generarContrasenaFacilDeDecir } from '../../core/segurity/password';

export const authController = new Elysia({ prefix: '/auth' })
    .post('/login', async ({ body, set }) => {
        const { email, password } = body;

        const credentials = await coreService.getUserCredentials(email);
        
        if (!credentials) {
            console.log('Login failed: User not found in DB', { email });
            set.status = 401;
            return { message: 'Credenciales inválidas (Usuario no encontrado)' };
        }

        if (!credentials.passwordHash) {
            console.log('Login failed: Password hash is missing for user', { email });
            set.status = 401;
            return { message: 'Credenciales inválidas (Error de configuración)' };
        }

        if (credentials.enable === false) {
            set.status = 403;
            return { message: 'Cuenta inactiva. Contacte al administrador.' };
        }

        const isPasswordValid = await Bun.password.verify(password, credentials.passwordHash);

        if (!isPasswordValid) {
            console.log('Login failed: Password mismatch', { email });
            set.status = 401;
            return { message: 'Credenciales inválidas (Contraseña incorrecta)' };
        }

        const user = await coreService.getUserLoginData(credentials.id);
        
        const token = generateToken({
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            role: user.role
        });

        return { 
            user, 
            token,
            expiresIn: '1d'
        };
    }, {
        body: t.Object({
            email: t.String(),
            password: t.String()
        })
    })

    .post('/verify-token', async ({ headers, set }) => {
        const decoded = await validateToken(headers);
        
        if ('error' in decoded) {
            set.status = decoded.status as number;
            return { message: decoded.error };
        }

        const user = await coreService.getUserLoginData(decoded.id);
        
        const token = generateToken({
            id: user.id,
            email: user.email,
            full_name: user.full_name,
            role: user.role
        });

        return { user, token };
    })

    .get('/generate-password', () => {
        const password = generarContrasenaFacilDeDecir(10);
        console.log('Generated temporary password');
        return { password };
    })
    
    .post('/register', async ({ body, set }) => {
        const { email, password, full_name, role } = body as any;
        
        console.log('Registering user:', { email, full_name, role });

        if (!email) {
            set.status = 400;
            return { message: 'El correo electrónico es requerido en el body' };
        }
        
        // Check if user already exists
        const existing = await coreService.getUserCredentials(email);
        if (existing) {
            set.status = 400;
            return { message: 'El correo electrónico ya está registrado' };
        }

        const password_hash = await Bun.password.hash(password);
        
        const result = await coreService.saveUser({
            email,
            password_hash,
            full_name,
            role
        });

        return { message: 'Usuario creado correctamente', user: result };
    }, {
        body: t.Object({
            email: t.String(),
            password: t.String(),
            full_name: t.String(),
            role: t.Optional(t.String())
        })
    });
