---
sidebar_position: 5
title: Guía para la app móvil
---

# Guía para la app móvil

La app móvil (`apps/mobile`, React Native + Expo) todavía no existe. Esta guía reúne lo que necesita de la API, para empezarla sin adivinar. El diseño de referencia son las 13 pantallas de Claude Design (login, inicio, vender, talla, cobro, éxito, inventario, producto, caja, historial, más, ajustar stock y reportar diferencia).

## Sesión

1. `POST /auth/login` con `{ email, password }`. **No** se envía el header `X-Session-Transport`, porque ese header es del web. La respuesta trae `token` (access, 15 min), `refreshToken` (7 días) y `user`.
2. El `refreshToken` se guarda en `expo-secure-store`, nunca en AsyncStorage. El `token` puede vivir en memoria.
3. Cada petición lleva `Authorization: Bearer <token>`.
4. Si una petición responde `401`, se llama **una sola vez** a `POST /auth/refresh` con `{ refreshToken }`, se guardan los dos tokens nuevos y se repite la petición. Hay que serializar los refresh: si dos pantallas refrescan a la vez con el mismo token, la API lo toma como robo y cierra la sesión.
5. Si `/auth/refresh` responde `401` o `403`, se borra el secure store y se vuelve al login.
6. Al abrir la app con un refresh guardado, se llama a `/auth/refresh` y después a `POST /auth/verify-token`, que solo confirma el usuario y no da tokens nuevos.
7. Para cerrar sesión: `POST /auth/logout` y se borra el secure store.

El rol (`admin` o `seller`) viene en `user.role` y decide qué pantallas se muestran. Si a alguien le cambian el rol, la API cierra sus sesiones y la app vuelve al login.

## Pantallas y endpoints

| Pantalla | Endpoints |
|---|---|
| Inicio | `GET /sales/summary` (ventas de hoy, por método, recientes, stock bajo, caja abierta) |
| Vender / Talla | `GET /inventory` (productos con `variants` activas y `stock`) |
| Cobro | `GET /sales/payment-methods` (con `kind` y `requiresReference`) y `POST /sales` |
| Éxito | La respuesta de `POST /sales`: `{ orderId, total, subtotal, discount, cashSessionId }` |
| Caja | `GET /finance/sessions/active` (404 si no hay caja), `POST /finance/sessions`, `GET /finance/sessions/:id`, `POST /finance/sessions/:id/transactions`, `POST /finance/reconciliations`, `PATCH /finance/sessions/:id/close` |
| Historial | `GET /history/movements` y `GET /finance/sessions` |
| Inventario / Producto | `GET /inventory` |
| Ajustar stock (solo admin) | `POST /inventory/adjust-stock` `{ variantId, quantityChange, reason }` |
| Reportar diferencia (vendedora) | `POST /inventory/reports` `{ variantId, countedStock, reason, note? }` y `GET /inventory/reports` (las suyas) |
| Revisar reportes (admin) | `GET /inventory/reports?status=pending` y `PATCH /inventory/reports/:id` `{ action: "approve" \| "reject" }` |
| Más / perfil | `PUT /users/me/password` `{ currentPassword, newPassword }` |

## Reglas que la app debe respetar

- **Vender exige caja abierta.** Antes de la pantalla de cobro hay que consultar `GET /finance/sessions/active`. Si no hay caja, se ofrece abrirla. Sin caja, `POST /sales` responde `409`.
- **La venta solo envía ids y cantidades.** El body es `{ items: [{ variantId, quantity }], payments: [{ methodId, amount, reference? }] }`. El precio y el total los calcula la API, así que los precios que muestre la app son solo informativos.
- **Los pagos deben sumar exactamente el total**, al céntimo. Conviene sumar en céntimos (enteros) para evitar errores de redondeo. Yape/Plin y POS exigen `reference`.
- **El stock nunca queda negativo.** Si otra vendedora vendió la última prenda, la API responde `409` con el nombre del producto. La app debe mostrarlo y recargar el inventario.
- **Las vendedoras no ajustan stock: lo reportan.** El stock no cambia hasta que un admin aprueba el reporte.

## Imágenes

`imageUrl` puede ser:
- una clave (`products/<uuid>.png`): la imagen está en `<API>/files/<clave>`;
- un `data:image/...` en productos antiguos: se usa tal cual.

Para subir una imagen, el admin envía `POST /inventory/upload-image` como `multipart/form-data` con el campo `file`. Se aceptan JPG, PNG o WEBP de hasta 2 MB, y la respuesta trae la clave.

## Errores

Todas las respuestas de error traen `{ message }` en español, listo para mostrar. Los códigos que la app debe manejar:

- `400`: datos inválidos.
- `401`: hay que refrescar la sesión.
- `403`: no tiene permiso.
- `404`: no existe o no es suyo.
- `409`: conflicto (stock, caja).
- `413`: archivo grande.
- `429`: demasiados intentos; trae el header `Retry-After`.
- `500`: error del servidor; trae `errorId` para buscar el error en el log.
