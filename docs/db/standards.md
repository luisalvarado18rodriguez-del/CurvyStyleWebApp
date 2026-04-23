# Estándares de Arquitectura de Base de Datos - Curvystyle POS

Este documento define las reglas de oro para el desarrollo de la capa de datos de CurvyStyle, reflejando el diseño simplificado pero modular del sistema.

## 1. Estructura de la Base de Datos

### Arquitectura Unificada
- **Archivo Maestro**: Toda la definición de tablas, tipos e índices se centraliza en `docs/db/schema.sql`.
- **Multi-Esquema**: Aunque el archivo es único, la BD se organiza en 4 esquemas lógicos para escalabilidad:
    - `core`: Identidad, usuarios (`admin` y `seller`) y accesos.
    - `inventory`: Gestión de productos (Matrix-based), categorías y procedencia (AliExpress, Temu, etc.).
    - `sales`: Punto de venta (POS), transacciones y métodos de pago (Efectivo, Yape, Niubiz).
    - `finance`: Gestión de cajas (Shift management) y Arqueo (Reconciliación diaria).

### Reglas de Diseño
- **Restricción de Roles**: Solo existen dos roles estáticos: `admin` y `seller`. Las validaciones de permisos se manejan a nivel de aplicación (Backend).
- **Flexibilidad de Datos**: Se han minimizado los campos `UNIQUE` en tablas de negocio (SKU, Barcode, Nombres) para evitar bloqueos por errores de digitación; la integridad se valida preferentemente en el Backend/Frontend.
- **Sin Gestión de Clientes**: El sistema está diseñado para ventas directas rápidas sin requerir una tabla de clientes compleja.

## 2. Estándar de Operaciones (Backend-DB)

Todas las operaciones de negocio complejas deben implementarse como funciones de PostgreSQL para mantener el Backend como un simple despachador.

### Firma de la Función
```sql
CREATE OR REPLACE FUNCTION schema.nombre_operacion(req json)
RETURNS json
LANGUAGE plpgsql
AS $function$
DECLARE
    result json;
BEGIN
    -- Lógica aquí (extrayendo de req->>'propiedad')
    RETURN COALESCE(result, '{}'::json);
END
$function$;
```

### Reglas de la Firma
- **Parámetro Único**: Siempre recibe un solo parámetro llamado `req` de tipo `json`.
- **Retorno JSON**: Siempre retorna un tipo `json`.
- **Manejo de Nulos**: Usar `COALESCE` para asegurar que siempre retorne un JSON válido (aunque sea un objeto vacío `{}`).

## 3. Matriz de Inventario (CurvyMatrix)
El sistema debe soportar la matriz de productos (Talla/Color).
- Un producto base (`inventory.products`) puede tener múltiples variantes (`inventory.product_variants`).
- Todo ajuste de stock debe quedar registrado en `inventory.inventory_adjustments` con el `user_id` responsable.

## 4. Control Financiero (Arqueo)
- Cada venta debe estar vinculada a una sesión de caja abierta (`finance.cash_sessions`).
- Al cierre del día, es obligatorio generar una reconciliación (`finance.reconciliations`) comparando el saldo del sistema vs. el saldo físico.

## 5. Mantenimiento y Despliegue
- El archivo `schema.sql` debe ser autocontenido.
- Siempre debe incluir `SET search_path TO public, core, inventory, sales, finance;` al inicio para evitar errores de contexto de esquema.

## 6. Estándares de Validación y Límites
Para mantener el rendimiento y evitar la saturación de datos, se deben aplicar límites estrictos de caracteres en la capa de interfaz y persistencia.

### Límites de Campos de Identidad (core)
- **Nombre Completo**: Máximo 100 caracteres.
- **Correo Electrónico**: Máximo 100 caracteres.
- **Contraseña**: Máximo 50 caracteres (para entrada de usuario/contraseñas temporales).

### Reglas de Interfaz (Frontend)
- Todo campo con límite debe implementar la propiedad `showCount` de Ant Design para dar feedback visual al usuario.
- El Frontend debe usar el proxy `/api` para todas las comunicaciones con el backend, evitando URLs hardcodeadas.

### Gestión de Errores (Backend)
- Las operaciones con la base de datos deben capturarse con bloques try/catch que extraigan los detalles extendidos de Postgres (`message`, `detail`, `hint`) para agilizar la resolución de conflictos técnicos.
