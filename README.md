# CurvyStyle POS — Monorepo

Sistema POS móvil para tienda de ropa, con arquitectura de monorepo **Turborepo + Bun**.

## 🚀 Stack Tecnológico

| Capa | Tecnología |
|------|-----------|
| **Monorepo** | [Turborepo](https://turbo.build/) + [Bun Workspaces](https://bun.sh/) |
| **Backend API** | [ElysiaJS](https://elysiajs.com/) (Bun runtime) |
| **App Móvil** | [Expo](https://expo.dev/) (React Native) — **Android** |
| **Base de Datos** | [PostgreSQL 16](https://www.postgresql.org/) (SQL puro, sin ORM) |
| **Contenedores** | [Docker Compose](https://docs.docker.com/compose/) |
| **Bluetooth** | `react-native-bluetooth-escpos-printer` (ESC/POS, SPP Classic) |

## 📦 Estructura del Proyecto

```text
curvystyle/
├── apps/
│   ├── backend/          # API REST con ElysiaJS (Puerto 3000)
│   │   └── src/
│   │       ├── modules/
│   │       │   ├── core/       # Auth, Users
│   │       │   ├── inventory/  # Productos y variantes
│   │       │   ├── sales/      # POS / Ventas
│   │       │   ├── finance/    # Turnos de caja / Arqueo ✅
│   │       │   └── history/    # Movimientos de stock
│   │       └── db/
│   └── mobile/           # App Expo (React Native) — Android
│       ├── app/
│       │   ├── (auth)/   # Login
│       │   └── (app)/    # POS, Inventario, Caja, Historial, Config
│       ├── services/
│       │   ├── api/      # Axios client + endpoints tipados
│       │   └── printer/  # ESC/POS builder para CX58D 57mm
│       ├── store/        # Zustand (auth, cart, bluetooth)
│       └── constants/    # Design tokens (paleta CurvyStyle)
├── docs/
│   ├── db/               # Schemas SQL y funciones PostgreSQL
│   └── context/          # TDR y brand identity
└── docker-compose.yml
```

## 🛠️ Comandos de Desarrollo

### Backend + Base de datos
```bash
# Levantar PostgreSQL
bun db:up

# Iniciar solo el backend (watch mode)
cd apps/backend && bun dev
```

### App Móvil
```bash
# Desarrollo (Expo Go en dispositivo físico)
cd apps/mobile && bun dev

# Android directo
cd apps/mobile && bun android
```

### Todo el monorepo
```bash
bun dev
```

## 📡 API Endpoints

| Módulo | Ruta | Descripción |
|--------|------|-------------|
| Auth | `POST /auth/login` | Login con JWT |
| Users | `GET /users` | Gestión de usuarios |
| Inventory | `GET /inventory` | Productos y variantes |
| Sales | `POST /sales` | Procesar venta |
| Finance | `POST /finance/sessions` | Abrir turno de caja |
| Finance | `GET /finance/sessions/active` | Sesión activa |
| Finance | `PATCH /finance/sessions/:id/close` | Cerrar turno |
| Finance | `POST /finance/sessions/:id/transactions` | Ingreso/Egreso |
| Finance | `POST /finance/reconciliations` | Arqueo diario |

## 🖨️ Impresora Bluetooth

- **Modelo**: JPSYSTEMS CX58D (57mm, ESC/POS)
- **Conexión**: Bluetooth Classic (SPP)
- **Ancho de impresión**: 48mm (~32 caracteres)
- **Configuración**: desde la pantalla **Configuración → Impresora Bluetooth** en la app

## 🔗 Puertos (Desarrollo)

| Servicio | Puerto |
|----------|--------|
| **Backend API** | `localhost:3000` |
| **Swagger UI** | `localhost:3000/swagger` |
| **PostgreSQL** | `localhost:5432` |
| **Expo Metro** | `localhost:8081` |

## 📖 Documentación

- `docs/context/` — TDR y Brand Identity de CurvyStyle
- `docs/db/` — Schemas SQL y estándares de arquitectura de datos
