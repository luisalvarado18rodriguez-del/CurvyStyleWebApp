# mobile

App móvil de CurvyStyle. **Aún no hay código ni tecnología elegida**; esta carpeta solo reserva el servicio.

## Estado

- Sin `package.json`: no forma parte de los workspaces de Bun ni de Turborepo.
- Cuando se elija la tecnología, añadir `apps/mobile` a `workspaces` en el `package.json` raíz y documentar aquí comandos, estructura y variables de entorno (cada servicio tiene su propio `.env` con su `.env.example`).

## Requisitos de partida

- Consumir la misma API (`apps/api`) con autenticación JWT; contrato en [../../docs/api/referencia.md](../../docs/api/referencia.md).
- Cubrir al menos el flujo del vendedor: login, POS (nueva venta con pagos), inventario y caja.

## Contexto

El repo ya pasó por dos intentos de cliente móvil, ambos retirados y disponibles en el historial de git:

- Una app Expo/React Native (`apps/mobile`, commit `ba4cd20`) con POS e impresión Bluetooth.
- Una app Flutter (`apps/app`, commit `9ff0e56`), eliminada al volver al frontend React.

Revisa esos commits antes de decidir la tecnología.
