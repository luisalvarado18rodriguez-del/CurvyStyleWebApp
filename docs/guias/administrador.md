---
sidebar_position: 2
title: Guía del administrador
---

# Guía del administrador

Además de todo lo de la [guía del vendedor](vendedor.md), el administrador gestiona el personal y mantiene el catálogo. Solo el administrador ve el menú **Usuarios**.

## Gestionar usuarios

En **Usuarios** aparece la lista de personal, con buscador.

**Crear un empleado**

1. Pulsa **Nuevo Empleado**.
2. Completa nombre completo, correo electrónico y **rol** (Administrador o Vendedor).
3. Define la contraseña temporal. Puedes usar **Generar** para crear una fácil de dictar.
4. Confirma. Comunica la contraseña al empleado.

**Editar, desactivar o reactivar**

- Desde la lista se edita el nombre, el correo, el rol y el acceso al sistema.
- **Desactivar** a alguien le impide entrar y **cierra todas sus sesiones** de inmediato.
- Para devolver el acceso, reactiva al usuario.
- Cambiar la contraseña de una persona cierra sus otras sesiones abiertas.

**El primer administrador** no se crea desde la web: lo crea quien despliega el sistema (ver [Operación](../operacion/despliegue.md)).

## Mantener el catálogo

En **Inventario**:

1. **Crear producto:** nombre (por ejemplo, *Vestido Gala Velvet*), descripción, categoría, procedencia e imagen (máximo **2 MB**).
2. **Variantes:** por cada talla y color, indica SKU interno, código de barras (EAN-13, el que escanea el POS), precio, costo y stock inicial.
3. **Editar** un producto o sus variantes cuando cambie algo.
4. **Eliminar** un producto lo **desactiva**: deja de aparecer para vender, pero su historial se conserva.

## Ajustar stock

Cuando el stock del sistema no coincide con el real:

1. En el producto, elige la variante y pulsa el ajuste.
2. Escribe la **cantidad**: positiva para sumar, negativa para restar (por ejemplo, `5` o `-2`).
3. Selecciona el **motivo** y confirma.

Queda registrado quién lo hizo y por qué; aparece en el **Historial**.

## Revisar la actividad

- **Historial:** todos los movimientos de stock, con usuario y notas.
- **Caja:** las sesiones y sus diferencias se consultan por la API; la pantalla de **Arqueo de Caja** está en construcción.
- **Dashboard:** hoy muestra datos de ejemplo; pasará a datos reales.

## Con sedes

Cuando se implementen, el administrador podrá además asignar personal a una o a las dos sedes, ver el stock y la caja de cada una y hacer **traslados** entre ellas. Los requisitos están en [Sedes](../negocio/sedes.md).
