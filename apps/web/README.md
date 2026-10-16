# cs-web

Frontend web de CurvyStyle: React 18 + Vite 5 + Ant Design 6 + TypeScript (modo estricto). La interfaz está en español.

## Desarrollo

Desde la raíz del monorepo (o `cd apps/web`):

```bash
bun run dev      # solo el front; para API + Web usa `bun run dev` en la raíz
bun run build    # tsc && vite build (noUnusedLocals activo)
```

Vite sirve en `http://localhost:5003` y redirige `/api/*` a `http://localhost:3000` quitando el prefijo `/api`.

## Variables de entorno

`apps/web/.env` (ignorado por git; copia `.env.example`):

| Variable | Uso |
|---|---|
| `VITE_API_URL` | URL base de la API (por defecto `http://localhost:3000`) |

## Estructura

```text
src/
├── App.tsx           # Rutas: /login sin sesión; resto dentro de MainLayout
├── context/          # AuthContext (login, verify-token, logout)
├── layouts/          # MainLayout: sider fijo en escritorio, Drawer en pantallas chicas
├── lib/auth.ts       # TOKEN_KEY y getAuthHeaders() compartidos
├── modules/          # auth · dashboard · inventory · sales · history · cash · users
│   └── <modulo>/     #   pages/ · components/ · services/ (fetch a /api/...)
├── styles/           # theme.ts (tokens de antd) e index.css
└── types/
```

## Convenciones

- El JWT se guarda en `localStorage` bajo `TOKEN_KEY`; los servicios usan `getAuthHeaders()` en vez de leerlo directamente.
- Usa `App.useApp()` para `message`/`modal`, no el `message` estático de antd (`AuthProvider` ya está dentro de `<App>`).
- Ant Design es la v6: `variant="borderless"`, `styles.content` / `styles.container`, `Divider titlePlacement`, `pagination.placement` como array.
- `/users` solo es accesible para el rol `admin`.

## Estado

- **Caja** (`modules/cash`) es solo interfaz; aún no consume `/finance/*`.
- `modules/pos/pages/POSPage.tsx` no se usa; el POS real es `modules/sales/pages/SalesPage.tsx`.
- Las páginas internas todavía no son responsive en móvil (solo el layout principal).
