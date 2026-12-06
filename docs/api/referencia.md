---
sidebar_position: 1
title: Referencia de la API
---

# Curvystyle API — Documentación

## Índice

- [Visión General](#visión-general)
- [Autenticación y Sesiones](#autenticación-y-sesiones)
- [Formato de Errores](#formato-de-errores)
- [Módulos](#módulos)
  - [Health Check](#health-check)
  - [Archivos (R2)](#archivos-r2)
  - [Auth — Autenticación](#auth--autenticación)
  - [Users — Gestión de Usuarios](#users--gestión-de-usuarios)
  - [Inventory — Inventario](#inventory--inventario)
  - [Sales — Ventas](#sales--ventas)
  - [Finance — Caja y Finanzas](#finance--caja-y-finanzas)
  - [History — Historial](#history--historial)
- [Modelos de Datos](#modelos-de-datos)

---

## Visión General

| Campo | Valor |
|---|---|
| Runtime | Bun |
| Framework | Elysia |
| Base de datos | PostgreSQL |
| Almacenamiento | Cloudflare R2 (vía S3 API) |
| Autenticación | JWT (HS256) + Sesiones de servidor |
| Content-Type | `application/json` (excepto upload de imágenes) |

**Base URL (producción):** Se especifica en variables de entorno

**Base URL (desarrollo local):**
```
http://localhost:3000
```

---

## Autenticación y Sesiones

Los endpoints protegidos requieren un token JWT válido en el header `Authorization`:

```
Authorization: Bearer <token>
```

### Ciclo de vida de tokens y sesiones

- **Access token**: Dura `JWT_ACCESS_EXPIRE_IN` segundos (defecto: 900s = 15 min). Se envía en cada respuesta de login/refresh.
- **Refresh token**: Dura `JWT_REFRESH_EXPIRE_IN` segundos (defecto: 604800s = 7 días). Se rota en cada refresh; el anterior cesa de funcionar inmediatamente.
- **Sesión del servidor**: Almacenada en PostgreSQL; vive `JWT_REFRESH_EXPIRE_IN` segundos (se prolonga cada refresh). Las sesiones expiradas/revocadas se purgan cada 24 horas (la cron se ejecuta automáticamente en `src/server.ts`).
- **Rate limit**: 10 intentos de login/refresh por 15 minutos por IP + email (login) o por ID de sesión (refresh). Se skippea con un log si Redis no está disponible. Respuestas 429 incluyen header `Retry-After` (segundos).

**Logout:** `POST /auth/logout` revoca la sesión actual.

---

## Formato de Errores

Todas las respuestas de error siguen esta estructura:

```json
{
  "message": "Descripción del error"
}
```

Los `500` nunca incluyen detalles internos (tablas, constraints, SQL). Solo devuelven un id para buscar el error en el log:

```json
{
  "message": "Error interno del servidor",
  "errorId": "5b1c0d0e-…"
}
```

| Código | Significado |
|---|---|
| `400` | Datos inválidos o faltantes (los cuerpos se validan con esquema) |
| `401` | No autenticado / credenciales inválidas |
| `403` | Cuenta inactiva o sin permiso (p. ej. vendedor en una ruta de admin) |
| `404` | Recurso no encontrado (también una caja ajena, para no revelar que existe) |
| `409` | Conflicto: stock insuficiente, caja no abierta o ya cerrada, registro duplicado |
| `413` | Petición o imagen demasiado grande |
| `429` | Demasiados intentos (incluye `Retry-After`) |
| `500` | Error interno del servidor |

La autenticación se comprueba antes que el cuerpo: sin token se recibe `401` y un vendedor en una ruta de admin recibe `403`, aunque el cuerpo sea inválido.

---

## Cambios de diciembre de 2026 (issues #4–#19)

Resumen de lo que cambió para los clientes (web y móvil):

- **Ventas** (`POST /sales`): cada ítem lleva solo `variantId` y `quantity`. El servidor toma el precio de la base de datos y calcula `subtotal` y `total`. Los pagos deben sumar exactamente el total, y los métodos con `requiresReference` exigen `reference`. La venta necesita **una caja abierta del vendedor** (si no la hay, `409`). Los pagos en efectivo suben el saldo esperado de esa caja. Respuesta: `{ success, orderId, cashSessionId, subtotal, discount, total }`.
- **Métodos de pago**: ahora incluyen `kind` (`cash`, `yape`, `card`, `other`). El arqueo agrupa por `kind`, no por nombre.
- **Caja**:
  - `GET /finance/sessions/:id` devuelve la sesión, sus movimientos, los totales de ventas por `kind` y el último arqueo.
  - Una sola caja abierta por usuario.
  - No se puede cerrar dos veces.
  - No se puede registrar un egreso mayor al efectivo de la caja.
  - El arqueo compara el efectivo contado con el saldo esperado de la caja.
- **Inventario**:
  - Crear, editar, borrar, `adjust-stock` y `upload-image` son solo de admin.
  - Al editar un producto (`PUT /inventory/:id`), `variants` actualiza las que traen `id`, crea las nuevas y desactiva las que faltan. El stock no se toca: se cambia con `adjust-stock`.
  - Los ajustes y el stock inicial aparecen en `/history/movements` (tipos `ADJUSTMENT` e `INITIAL`).
- **Reportes de diferencia**:
  - `POST /inventory/reports` `{ variantId, countedStock, reason, note? }` (cualquier usuario).
  - `GET /inventory/reports?status=` (el vendedor ve solo los suyos).
  - `PATCH /inventory/reports/:id` `{ action: "approve" | "reject", note? }` (admin). Al aprobar se aplica la diferencia reportada.
- **Imágenes**: solo JPG, PNG o WEBP reales (se revisan los primeros bytes) de hasta 2 MB. `/files/*` envía `nosniff` y descarga lo que no sea imagen.
- **Usuarios**:
  - `PUT /users/:id` acepta solo `email`, `fullName`, `password`, `role` y `enable`. El id sale de la URL.
  - `DELETE /users/:id` desactiva, no borra.
  - Cambiar el rol cierra las sesiones del usuario.
  - Un admin no puede desactivarse ni quitarse el rol a sí mismo.
  - Contraseñas de 8 caracteres o más.
- **Cambiar la contraseña propia**: `PUT /users/me/password` `{ currentPassword, newPassword }` (cualquier usuario). Cierra las demás sesiones.
- **Auth**:
  - `verify-token` ya no devuelve `token`.
  - Si el cliente envía `X-Session-Transport: cookie` (el web), el refresh token va en una cookie `HttpOnly` (`cs_refresh`, `Path=/auth`) y no en el cuerpo. `POST /auth/refresh` lo lee de la cookie. La app móvil sigue recibiéndolo en el cuerpo.
  - Las contraseñas usan PBKDF2 con 600 000 iteraciones. Los hashes viejos se actualizan en el siguiente login.
- **Auditoría**: `GET /audit?limit&offset&action&actorId` (admin) lista logins (también los fallidos), cambios de usuarios, productos, ajustes, reportes y movimientos de caja.

---

## Módulos

---

### Health Check

#### `GET /`

Verifica que la API esté en línea.

**Autenticación:** No requerida

**Respuesta `200`:**
```
Curvystyle API - Online
```

---

### Archivos (R2)

#### `GET /files/:key`

Sirve un archivo almacenado en el bucket R2. Se usa principalmente para obtener imágenes de productos.

**Autenticación:** No requerida

**Parámetros de ruta:**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `key` | `string` | Clave del archivo en R2 (e.g. `products/1234567890-abc123.jpg`) |

**Respuesta `200`:**
```
[binary content]
```
Headers: `Content-Type: image/jpeg`, `Cache-Control: public, max-age=31536000`

**Respuesta `404`:**
```
Not found
```

---

### Auth — Autenticación

Base path: `/auth`

---

#### `POST /auth/login`

Inicia sesión con email y contraseña. Devuelve el usuario y un token JWT.

**Autenticación:** No requerida

**Body:**
```json
{
  "email": "admin@curvystyle.com",
  "password": "miContraseña123"
}
```

| Campo | Tipo | Requerido | Descripción |
|---|---|---|---|
| `email` | `string` | Sí | Email del usuario |
| `password` | `string` | Sí | Contraseña en texto plano |

**Respuesta `200`:**
```json
{
  "user": {
    "id": 1,
    "email": "admin@curvystyle.com",
    "fullName": "Administrador",
    "role": "admin"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "session_id.token_hash",
  "expiresIn": 900
}
```

**Respuesta `401` — Credenciales inválidas:**
```json
{ "message": "Credenciales inválidas" }
```
(Mismo mensaje para email no encontrado o password incorrecto, sin revelar cuál fallo.)

**Respuesta `403` — Cuenta inactiva:**
```json
{ "message": "Cuenta inactiva. Contacte al administrador." }
```

**Respuesta `429` — Demasiados intentos:**
```json
{ "message": "Demasiados intentos. Intente nuevamente más tarde." }
```
Header: `Retry-After: <segundos>`

---

#### `POST /auth/refresh`

Renueva el access token con el refresh token. El refresh token se rota: devuelve uno nuevo, el anterior queda inválido inmediatamente. Reuso de un refresh token ya rotado revoca toda la sesión.

**Autenticación:** No requerida

**Body:**
```json
{
  "refreshToken": "session_id.token_hash"
}
```

**Respuesta `200`:**
```json
{
  "user": {
    "id": 1,
    "email": "admin@curvystyle.com",
    "fullName": "Administrador",
    "role": "admin"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "session_id.new_token_hash",
  "expiresIn": 900
}
```

**Respuesta `401` — Sesión inválida o expirada:**
```json
{ "message": "Sesión inválida o expirada" }
```

**Respuesta `403` — Cuenta inactiva:**
```json
{ "message": "Cuenta inactiva. Contacte al administrador." }
```

**Respuesta `429` — Demasiados intentos:**
```json
{ "message": "Demasiados intentos. Intente nuevamente más tarde." }
```
Header: `Retry-After: <segundos>`

---

#### `POST /auth/logout`

Revoca la sesión actual del usuario.

**Autenticación:** Requerida (Bearer token en header)

**Body:** Vacío

**Respuesta `200`:**
```json
{ "message": "Sesión cerrada correctamente" }
```

**Respuesta `401` — Token inválido:**
```json
{ "message": "Token inválido" }
```

---

#### `POST /auth/verify-token`

Verifica que un access token sea válido. Devuelve los datos actuales del usuario. Útil para confirmar autenticación en el cliente.

**Autenticación:** Requerida (Bearer token en header)

**Body:** Vacío

**Respuesta `200`:**
```json
{
  "user": {
    "id": 1,
    "email": "admin@curvystyle.com",
    "fullName": "Administrador",
    "role": "admin"
  }
}
```

No emite un token nuevo: renovar es solo con `POST /auth/refresh` y el refresh token.

**Respuesta `401` — Token inválido/expirado o sesión revocada:**
```json
{ "message": "Token inválido" }
```

---

#### `GET /auth/generate-password`

Genera una contraseña aleatoria de 10 caracteres fácil de pronunciar/recordar.

**Autenticación:** No requerida

**Respuesta `200`:**
```json
{
  "password": "barimotufa"
}
```

---

#### `POST /auth/register`

Registra un nuevo usuario en el sistema.

**Autenticación:** No requerida (se recomienda proteger con middleware de admin en producción)

**Body:**
```json
{
  "email": "vendedor@curvystyle.com",
  "password": "miContraseña123",
  "full_name": "María García",
  "role": "seller"
}
```

| Campo | Tipo | Requerido | Descripción |
|---|---|---|---|
| `email` | `string` | Sí | Email único del usuario |
| `password` | `string` | Sí | Contraseña en texto plano (se hashea con PBKDF2) |
| `full_name` | `string` | Sí | Nombre completo |
| `role` | `string` | No | `"admin"` o `"seller"` (default: `"seller"`) |

**Respuesta `200`:**
```json
{
  "message": "Usuario creado correctamente",
  "user": {
    "id": 2,
    "email": "vendedor@curvystyle.com",
    "passwordHash": "[hash]",
    "fullName": "María García",
    "role": "seller",
    "enable": true,
    "createdAt": "2026-05-08T14:30:00.000Z",
    "updatedAt": "2026-05-08T14:30:00.000Z"
  }
}
```

**Respuesta `400` — Email ya registrado:**
```json
{ "message": "El correo electrónico ya está registrado" }
```

**Respuesta `400` — Email faltante:**
```json
{ "message": "El correo electrónico es requerido" }
```

---

### Users — Gestión de Usuarios

Base path: `/users`

---

#### `GET /users`

Lista todos los usuarios registrados en el sistema.

**Autenticación:** Recomendada

**Respuesta `200`:**
```json
[
  {
    "id": 1,
    "email": "admin@curvystyle.com",
    "fullName": "Administrador",
    "role": "admin",
    "enable": true,
    "createdAt": "2026-01-01T00:00:00.000Z"
  },
  {
    "id": 2,
    "email": "vendedor@curvystyle.com",
    "fullName": "María García",
    "role": "seller",
    "enable": true,
    "createdAt": "2026-05-08T14:30:00.000Z"
  }
]
```

---

#### `POST /users`

Crea un nuevo usuario. La contraseña se hashea automáticamente con PBKDF2.

**Autenticación:** Recomendada (solo admin)

**Body:**
```json
{
  "email": "nuevo@curvystyle.com",
  "password": "contraseña123",
  "fullName": "Juan Pérez",
  "role": "seller"
}
```

| Campo | Tipo | Requerido | Descripción |
|---|---|---|---|
| `email` | `string` | Sí | Email único |
| `password` | `string` | Sí | Contraseña en texto plano |
| `fullName` | `string` | Sí | Nombre completo |
| `role` | `string` | No | `"admin"` o `"seller"` (default: `"seller"`) |

**Respuesta `200`:**
```json
{
  "id": 3,
  "email": "nuevo@curvystyle.com",
  "passwordHash": "[hash interno]",
  "fullName": "Juan Pérez",
  "role": "seller",
  "enable": true,
  "createdAt": "2026-05-08T15:00:00.000Z",
  "updatedAt": "2026-05-08T15:00:00.000Z"
}
```

**Respuesta `400`:**
```json
{ "message": "UNIQUE constraint failed: core_users.email" }
```

---

#### `PUT /users/:id`

Actualiza los datos de un usuario. Solo se actualizan los campos enviados. Si se envía `password`, se hashea y actualiza.

**Autenticación:** Recomendada (solo admin)

**Parámetros de ruta:**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | `number` | ID del usuario |

**Body (todos los campos son opcionales):**
```json
{
  "fullName": "Juan Pérez Actualizado",
  "email": "juan.nuevo@curvystyle.com",
  "role": "admin",
  "enable": false,
  "password": "nuevaContraseña456"
}
```

| Campo | Tipo | Requerido | Descripción |
|---|---|---|---|
| `email` | `string` | No | Nuevo email |
| `password` | `string` | No | Nueva contraseña (se hashea) |
| `fullName` | `string` | No | Nuevo nombre |
| `role` | `string` | No | `"admin"` o `"seller"` |
| `enable` | `boolean` | No | Activar/desactivar cuenta |

**Respuesta `200`:**
```json
{
  "id": 3,
  "email": "juan.nuevo@curvystyle.com",
  "passwordHash": "[hash actualizado]",
  "fullName": "Juan Pérez Actualizado",
  "role": "admin",
  "enable": false,
  "createdAt": "2026-05-08T15:00:00.000Z",
  "updatedAt": "2026-05-08T16:00:00.000Z"
}
```

---

#### `DELETE /users/:id`

Elimina permanentemente un usuario del sistema.

**Autenticación:** Recomendada (solo admin)

**Parámetros de ruta:**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | `number` | ID del usuario |

**Respuesta `200`:**
```json
{
  "success": true,
  "id": 3
}
```

---

### Inventory — Inventario

Base path: `/inventory`

---

#### `GET /inventory`

Lista todos los productos activos (no eliminados) con sus variantes y stock total.

**Autenticación:** Recomendada

**Respuesta `200`:**
```json
[
  {
    "id": 1,
    "name": "Blusa Floral",
    "description": "Blusa con estampado floral de temporada",
    "originId": 2,
    "originName": "China",
    "category": "Blusas",
    "imageUrl": "products/1715000000000-abc123.jpg",
    "createdAt": "2026-05-01T10:00:00.000Z",
    "totalStock": 45,
    "variants": [
      {
        "id": 1,
        "productId": 1,
        "sku": "BLU-FL-S",
        "barcode": "7501234567890",
        "size": "S",
        "color": "Rosa",
        "price": 45.00,
        "cost": 18.00,
        "stock": 15,
        "createdAt": "2026-05-01T10:00:00.000Z",
        "updatedAt": "2026-05-08T09:00:00.000Z"
      },
      {
        "id": 2,
        "productId": 1,
        "sku": "BLU-FL-M",
        "barcode": "7501234567891",
        "size": "M",
        "color": "Rosa",
        "price": 45.00,
        "cost": 18.00,
        "stock": 30,
        "createdAt": "2026-05-01T10:00:00.000Z",
        "updatedAt": "2026-05-08T09:00:00.000Z"
      }
    ]
  }
]
```

---

#### `GET /inventory/origins`

Lista los orígenes disponibles para asignar a productos (usado en selectores/dropdowns).

**Autenticación:** Recomendada

**Respuesta `200`:**
```json
[
  { "id": 1, "name": "Perú" },
  { "id": 2, "name": "China" },
  { "id": 3, "name": "Brasil" }
]
```

---

#### `POST /inventory/upload-image`

Sube una imagen de producto al bucket R2. Retorna la clave del archivo para usar como `imageUrl` al crear/actualizar el producto.

**Autenticación:** Recomendada

**Content-Type:** `multipart/form-data`

**Form fields:**

| Campo | Tipo | Requerido | Descripción |
|---|---|---|---|
| `file` | `File` | Sí | Imagen del producto (JPG, PNG, WEBP, etc.) |

**Respuesta `200`:**
```json
{
  "imageUrl": "products/1715123456789-x7k9m2.jpg"
}
```

> La clave devuelta (`imageUrl`) se usa directamente en `POST /inventory` o `PUT /inventory/:id`. Para obtener la imagen, se accede a `GET /files/<imageUrl>`.

**Respuesta `500`:**
```json
{ "error": "Descripción del error" }
```

---

#### `POST /inventory`

Crea un nuevo producto con sus variantes opcionales.

**Autenticación:** Recomendada

**Body:**
```json
{
  "name": "Blusa Floral",
  "description": "Blusa con estampado floral de temporada",
  "originId": 2,
  "category": "Blusas",
  "imageUrl": "products/1715123456789-x7k9m2.jpg",
  "variants": [
    {
      "sku": "BLU-FL-S",
      "barcode": "7501234567890",
      "size": "S",
      "color": "Rosa",
      "price": 45.00,
      "cost": 18.00,
      "stock": 15
    },
    {
      "sku": "BLU-FL-M",
      "barcode": "7501234567891",
      "size": "M",
      "color": "Rosa",
      "price": 45.00,
      "cost": 18.00,
      "stock": 30
    }
  ]
}
```

| Campo | Tipo | Requerido | Descripción |
|---|---|---|---|
| `name` | `string` | Sí | Nombre del producto |
| `description` | `string` | No | Descripción |
| `originId` | `number` | No | ID del origen |
| `category` | `string` | No | Categoría (texto libre) |
| `imageUrl` | `string` | No | Clave R2 de la imagen |
| `variants` | `array` | No | Lista de variantes |
| `variants[].barcode` | `string` | Sí | Código de barras único |
| `variants[].size` | `string` | Sí | Talla (`S`, `M`, `L`, `XL`, `38`, etc.) |
| `variants[].sku` | `string` | No | SKU interno |
| `variants[].color` | `string` | No | Color |
| `variants[].price` | `number` | Sí | Precio de venta (soles) |
| `variants[].cost` | `number` | No | Precio de costo (default: `0`) |
| `variants[].stock` | `number` | No | Stock inicial (default: `0`) |

**Respuesta `200`:**
```json
{
  "success": true,
  "productId": 5
}
```

---

#### `PUT /inventory/:id`

Actualiza los datos de un producto existente. Solo se actualizan los campos enviados.

**Autenticación:** Recomendada

**Parámetros de ruta:**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | `number` | ID del producto |

**Body (todos los campos son opcionales):**
```json
{
  "name": "Blusa Floral Premium",
  "description": "Nueva descripción actualizada",
  "originId": 1,
  "category": "Blusas Premium",
  "imageUrl": "products/nueva-imagen.jpg"
}
```

**Respuesta `200`:**
```json
{
  "id": 5,
  "name": "Blusa Floral Premium",
  "description": "Nueva descripción actualizada",
  "originId": 1,
  "categoryId": null,
  "category": "Blusas Premium",
  "imageUrl": "products/nueva-imagen.jpg",
  "deletedAt": null,
  "createdAt": "2026-05-01T10:00:00.000Z",
  "updatedAt": "2026-05-08T16:00:00.000Z"
}
```

---

#### `DELETE /inventory/:id`

Realiza un **soft delete** del producto (lo marca como eliminado sin borrar el registro de la base de datos).

**Autenticación:** Recomendada

**Parámetros de ruta:**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | `number` | ID del producto |

**Respuesta `200`:**
```json
{
  "id": 5
}
```

---

#### `POST /inventory/adjust-stock`

Ajusta manualmente el stock de una variante específica. El ajuste puede ser positivo (entrada) o negativo (salida). Registra el movimiento en el historial de ajustes.

**Autenticación:** Recomendada

**Body:**
```json
{
  "variantId": 2,
  "quantityChange": -5,
  "reason": "Productos dañados en almacén",
  "userId": 1
}
```

| Campo | Tipo | Requerido | Descripción |
|---|---|---|---|
| `variantId` | `number` | Sí | ID de la variante a ajustar |
| `quantityChange` | `number` | Sí | Cantidad a sumar (positivo) o restar (negativo) |
| `reason` | `string` | No | Motivo del ajuste |
| `userId` | `number` | No | ID del usuario que realiza el ajuste |

**Respuesta `200`:**
```json
{
  "success": true,
  "newStock": 25
}
```

**Respuesta `400/500` — Variante no encontrada:**
```json
{ "error": "Variante no encontrada" }
```

---

### Sales — Ventas

Base path: `/sales`

---

#### `GET /sales/payment-methods`

Lista los métodos de pago activos disponibles para procesar ventas.

**Autenticación:** Recomendada

**Respuesta `200`:**
```json
[
  {
    "id": 1,
    "name": "Efectivo",
    "requiresReference": false
  },
  {
    "id": 2,
    "name": "Yape/Plin",
    "requiresReference": false
  },
  {
    "id": 3,
    "name": "POS Niubiz",
    "requiresReference": true
  }
]
```

> `requiresReference: true` indica que se debe enviar un número de referencia/voucher al procesar el pago.

---

#### `POST /sales`

Procesa una venta completa. Crea la orden, registra los ítems, descuenta el stock de cada variante, registra movimientos de inventario y guarda los pagos.

**Autenticación:** Recomendada

**Body:**
```json
{
  "userId": 1,
  "subtotal": 90.00,
  "discount": 0,
  "total": 90.00,
  "notes": "Cliente solicita bolsa",
  "items": [
    {
      "variantId": 1,
      "quantity": 2,
      "unitPrice": 45.00,
      "totalPrice": 90.00
    }
  ],
  "payments": [
    {
      "methodId": 1,
      "amount": 90.00,
      "reference": null
    }
  ]
}
```

| Campo | Tipo | Requerido | Descripción |
|---|---|---|---|
| `userId` | `number` | Sí | ID del vendedor que realiza la venta |
| `subtotal` | `number` | Sí | Subtotal antes de descuento |
| `discount` | `number` | No | Descuento aplicado (default: `0`) |
| `total` | `number` | Sí | Total a cobrar |
| `notes` | `string` | No | Notas de la orden |
| `items` | `array` | Sí | Líneas de producto |
| `items[].variantId` | `number` | Sí | ID de la variante vendida |
| `items[].quantity` | `number` | Sí | Cantidad vendida |
| `items[].unitPrice` | `number` | Sí | Precio unitario al momento de la venta |
| `items[].totalPrice` | `number` | Sí | Precio total de la línea (`unitPrice × quantity`) |
| `payments` | `array` | Sí | Pagos recibidos (puede ser más de uno para pagos mixtos) |
| `payments[].methodId` | `number` | Sí | ID del método de pago |
| `payments[].amount` | `number` | Sí | Monto pagado con este método |
| `payments[].reference` | `string` | No | Número de referencia/voucher (requerido si `requiresReference: true`) |

**Respuesta `200`:**
```json
{
  "success": true,
  "orderId": 42
}
```

**Respuesta `500` — Error al procesar:**
```json
{
  "success": false,
  "error": "Descripción del error"
}
```

> **Lógica de negocio:**
> 1. Crea el registro de orden con estado `COMPLETED`
> 2. Por cada ítem: inserta el `order_item`, decrementa el `stock` de la variante y crea un registro en `inventory_stock_movements` de tipo `SALE`
> 3. Por cada pago: inserta el registro en `sales_payments`

---

### Finance — Caja y Finanzas

Base path: `/finance`

---

#### `GET /finance/sessions`

Lista todas las sesiones de caja con información del usuario asociado, ordenadas de más reciente a más antigua.

**Autenticación:** Recomendada

**Respuesta `200`:**
```json
[
  {
    "id": 1,
    "userId": 1,
    "userName": "María García",
    "openedAt": "2026-05-08T08:00:00.000Z",
    "closedAt": "2026-05-08T18:00:00.000Z",
    "openingBalance": 200.00,
    "expectedBalance": 1450.00,
    "actualBalance": 1445.00,
    "difference": -5.00,
    "status": "closed",
    "notes": "Faltaron 5 soles en efectivo"
  },
  {
    "id": 2,
    "userId": 2,
    "userName": "Juan Pérez",
    "openedAt": "2026-05-08T09:00:00.000Z",
    "closedAt": null,
    "openingBalance": 150.00,
    "expectedBalance": 750.00,
    "actualBalance": null,
    "difference": null,
    "status": "open",
    "notes": null
  }
]
```

---

#### `POST /finance/sessions`

Abre una nueva sesión de caja para un usuario. Solo puede existir **una sesión abierta por usuario** a la vez.

**Autenticación:** Recomendada

**Body:**
```json
{
  "userId": 2,
  "openingBalance": 150.00
}
```

| Campo | Tipo | Requerido | Descripción |
|---|---|---|---|
| `userId` | `number` | Sí | ID del usuario que abre la caja |
| `openingBalance` | `number` | Sí | Efectivo inicial en caja (fondo de apertura) |

**Respuesta `200`:**
```json
{
  "success": true,
  "sessionId": 2,
  "openedAt": "2026-05-08T09:00:00.000Z",
  "openingBalance": 150.00,
  "status": "open"
}
```

**Respuesta `400` — Sesión ya abierta:**
```json
{ "error": "El usuario ya tiene una sesión de caja abierta" }
```

---

#### `GET /finance/sessions/active?userId=:userId`

Obtiene la sesión de caja actualmente abierta para un usuario específico.

**Autenticación:** Recomendada

**Query params:**

| Parámetro | Tipo | Requerido | Descripción |
|---|---|---|---|
| `userId` | `number` | Sí | ID del usuario |

**Ejemplo:** `GET /finance/sessions/active?userId=2`

**Respuesta `200` — Sesión encontrada:**
```json
{
  "session": {
    "id": 2,
    "userId": 2,
    "openedAt": "2026-05-08T09:00:00.000Z",
    "closedAt": null,
    "openingBalance": 150.00,
    "expectedBalance": 750.00,
    "actualBalance": null,
    "difference": null,
    "status": "open",
    "notes": null
  }
}
```

**Respuesta `404` — Sin sesión activa:**
```json
{ "session": null }
```

**Respuesta `400` — userId no enviado:**
```json
{ "error": "userId query param is required" }
```

---

#### `PATCH /finance/sessions/:id/close`

Cierra una sesión de caja. Registra el balance real contado y calcula la diferencia respecto al balance esperado.

**Autenticación:** Recomendada

**Parámetros de ruta:**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | `number` | ID de la sesión a cerrar |

**Body:**
```json
{
  "actualBalance": 1445.00,
  "notes": "Faltaron 5 soles en efectivo"
}
```

| Campo | Tipo | Requerido | Descripción |
|---|---|---|---|
| `actualBalance` | `number` | Sí | Monto de efectivo contado físicamente al cierre |
| `notes` | `string` | No | Observaciones sobre el cierre |

**Respuesta `200`:**
```json
{
  "id": 1,
  "userId": 1,
  "openedAt": "2026-05-08T08:00:00.000Z",
  "closedAt": "2026-05-08T18:00:00.000Z",
  "openingBalance": 200.00,
  "expectedBalance": 1450.00,
  "actualBalance": 1445.00,
  "difference": -5.00,
  "status": "closed",
  "notes": "Faltaron 5 soles en efectivo"
}
```

> `difference = actualBalance - expectedBalance`. Negativo indica faltante, positivo indica sobrante.

**Respuesta `400`:**
```json
{ "error": "Sesión no encontrada" }
```

---

#### `POST /finance/sessions/:id/transactions`

Registra un ingreso o egreso de efectivo en una sesión de caja abierta. Actualiza automáticamente el `expectedBalance` de la sesión.

**Autenticación:** Recomendada

**Parámetros de ruta:**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | `number` | ID de la sesión activa |

**Body:**
```json
{
  "type": "egreso",
  "amount": 50.00,
  "reason": "Compra de útiles de oficina"
}
```

| Campo | Tipo | Requerido | Descripción |
|---|---|---|---|
| `type` | `string` | Sí | `"ingreso"` o `"egreso"` |
| `amount` | `number` | Sí | Monto de la transacción (siempre positivo) |
| `reason` | `string` | Sí | Motivo o descripción de la transacción |

**Respuesta `200`:**
```json
{
  "success": true,
  "transactionId": 7,
  "type": "egreso",
  "amount": 50.00,
  "reason": "Compra de útiles de oficina"
}
```

> - `ingreso`: suma al `expectedBalance`
> - `egreso`: resta del `expectedBalance`

**Respuesta `400` — Sesión no abierta:**
```json
{ "error": "La sesión de caja con ID 1 no está abierta" }
```

---

#### `POST /finance/reconciliations`

Crea un arqueo de caja comparando los montos físicamente contados contra los registrados en el sistema para la sesión dada.

**Autenticación:** Recomendada

**Body:**
```json
{
  "sessionId": 1,
  "countedCash": 1200.00,
  "countedYape": 340.00,
  "countedCard": 500.00,
  "observation": "Todo cuadra correctamente"
}
```

| Campo | Tipo | Requerido | Descripción |
|---|---|---|---|
| `sessionId` | `number` | Sí | ID de la sesión a conciliar |
| `countedCash` | `number` | Sí | Efectivo contado físicamente |
| `countedYape` | `number` | Sí | Total Yape/Plin contado |
| `countedCard` | `number` | Sí | Total POS Niubiz contado |
| `observation` | `string` | No | Observaciones del arqueo |

**Respuesta `200`:**
```json
{
  "success": true,
  "reconciliationId": 3,
  "counted": {
    "cash": 1200.00,
    "yape": 340.00,
    "card": 500.00
  },
  "system": {
    "cash": 1205.00,
    "yape": 340.00,
    "card": 500.00
  },
  "difference": {
    "cash": -5.00,
    "yape": 0.00,
    "card": 0.00
  }
}
```

> Los valores del sistema (`system`) se calculan sumando todos los pagos registrados para órdenes creadas a partir del momento de apertura de la sesión.

**Respuesta `400`:**
```json
{ "error": "Sesión 99 no encontrada" }
```

---

### History — Historial

Base path: `/history`

---

#### `GET /history/movements`

Retorna los últimos 500 movimientos de stock del inventario (ventas, ajustes, compras, etc.).

**Autenticación:** Recomendada

**Respuesta `200`:**
```json
[
  {
    "id": 101,
    "variantId": 2,
    "userId": 1,
    "type": "SALE",
    "quantity": -2,
    "unitPrice": 45.00,
    "referenceId": 42,
    "notes": "Venta realizada",
    "createdAt": "2026-05-08T14:30:00.000Z"
  },
  {
    "id": 100,
    "variantId": 3,
    "userId": 1,
    "type": "ADJUSTMENT",
    "quantity": -5,
    "unitPrice": null,
    "referenceId": null,
    "notes": "Productos dañados",
    "createdAt": "2026-05-08T11:00:00.000Z"
  }
]
```

| Campo `type` | Descripción |
|---|---|
| `SALE` | Salida por venta |
| `PURCHASE` | Entrada por compra |
| `ADJUSTMENT` | Ajuste manual |

---

## Modelos de Datos

### Usuario (`core_users`)

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `integer` | Clave primaria autoincremental |
| `email` | `text` | Email único del usuario |
| `password_hash` | `text` | Hash PBKDF2 de la contraseña |
| `full_name` | `text` | Nombre completo |
| `role` | `text` | `"admin"` o `"seller"` |
| `enable` | `boolean` | Si la cuenta está activa |
| `created_at` | `datetime` | Fecha de creación |
| `updated_at` | `datetime` | Última actualización |

### Producto (`inventory_products`)

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `integer` | Clave primaria |
| `name` | `text` | Nombre del producto |
| `description` | `text\|null` | Descripción |
| `origin_id` | `integer\|null` | FK a `inventory_origins` |
| `category_id` | `integer\|null` | FK a `inventory_categories` |
| `category` | `text\|null` | Categoría (texto libre) |
| `image_url` | `text\|null` | Clave R2 de la imagen |
| `deleted_at` | `datetime\|null` | Fecha de soft delete (null = activo) |
| `created_at` | `datetime` | Fecha de creación |
| `updated_at` | `datetime` | Última actualización |

### Variante de Producto (`inventory_product_variants`)

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `integer` | Clave primaria |
| `product_id` | `integer` | FK a `inventory_products` (cascade delete) |
| `sku` | `text\|null` | SKU interno |
| `barcode` | `text` | Código de barras |
| `size` | `text` | Talla o medida |
| `color` | `text\|null` | Color |
| `price` | `real` | Precio de venta |
| `cost` | `real` | Precio de costo |
| `stock` | `integer` | Unidades disponibles |
| `created_at` | `datetime` | Fecha de creación |
| `updated_at` | `datetime` | Última actualización |

### Orden de Venta (`sales_orders`)

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `integer` | Clave primaria |
| `user_id` | `integer\|null` | FK a `core_users` |
| `status` | `text` | Estado de la orden (siempre `COMPLETED`) |
| `subtotal` | `real` | Subtotal antes de descuento |
| `discount` | `real` | Descuento aplicado |
| `total` | `real` | Total cobrado |
| `notes` | `text\|null` | Notas de la orden |
| `created_at` | `datetime` | Fecha de la venta |

### Sesión de Caja (`finance_cash_sessions`)

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `integer` | Clave primaria |
| `user_id` | `integer\|null` | FK a `core_users` |
| `opened_at` | `datetime` | Fecha/hora de apertura |
| `closed_at` | `datetime\|null` | Fecha/hora de cierre |
| `opening_balance` | `real` | Fondo inicial en caja |
| `expected_balance` | `real` | Balance esperado (calculado) |
| `actual_balance` | `real\|null` | Balance contado al cierre |
| `difference` | `real\|null` | Diferencia (actual - esperado) |
| `status` | `text` | `"open"` o `"closed"` |
| `notes` | `text\|null` | Notas del cierre |

---

## Seguridad

- **Hashing de contraseñas:** PBKDF2 con 100,000 iteraciones, SHA-256, salt aleatorio de 16 bytes almacenado en base64.
- **JWT:** Algoritmo HS256, payload con `id`, `email`, `fullName` y `role`. Expiración de 24 horas.
- **CORS:** Habilitado globalmente para todos los orígenes (`*`). Restringir en producción según sea necesario.
- **Imágenes R2:** Sin autenticación para lectura (cacheable por CDN). El upload sí requiere autenticación del servidor.
