---
sidebar_position: 3
title: "0003 · Sesiones de servidor con refresh tokens"
---

# ADR 0003 — Sesiones de servidor con access y refresh tokens

**Estado:** aceptada (octubre de 2026)

## Contexto

La primera versión emitía un único JWT de un día de vida, imposible de revocar: si se desactivaba a un empleado o se le cambiaba la contraseña, su token seguía valiendo hasta expirar. Además la API no exigía autenticación en la mayoría de rutas.

## Decisión

- **Access token corto** (15 minutos) con el identificador de sesión (`sid`).
- **Refresh token opaco** de 7 días, **rotativo**, del que solo se guarda el **hash** en `core_sessions`.
- **Revocación inmediata:** cerrar sesión, desactivar o eliminar a un usuario y cambiar su contraseña revocan sesiones; el guard comprueba que la sesión siga activa.
- **Redis como caché**, nunca como fuente de verdad: guarda por poco tiempo el veredicto «sesión activa»; si no responde, se consulta PostgreSQL.
- **Detección de reutilización:** presentar un refresh token ya rotado revoca toda la sesión.
- **Límite de intentos** en login y refresh, que falla abierto si Redis no está disponible.
- **Políticas de acceso declaradas por ruta**, con rutas administrativas restringidas al rol `admin`.

## Consecuencias

- **A favor:** un empleado desactivado pierde acceso en segundos; un refresh token robado se detecta; cada sesión muestra dispositivo e IP.
- **En contra:** más piezas que mantener (tabla de sesiones, purga diaria, caché) y una petición extra a la base de datos cuando el caché falla.
- **Efecto conocido:** dos pestañas que renuevan a la vez con el mismo token pueden cerrar la sesión. El cliente web serializa los refresh dentro de una pestaña, pero no entre pestañas.
- **Pendiente:** detrás de un proxy la API ve la IP del proxy; confiar en `X-Forwarded-For` es una mejora futura.

Detalle del funcionamiento: [Autenticación y sesiones](../autenticacion-y-sesiones.md).
