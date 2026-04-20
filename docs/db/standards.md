# Estándares de Arquitectura de Base de Datos - Curvystyle

Este documento define las reglas de oro para el desarrollo de la capa de datos y la integración con el backend.

## 1. Estructura de la Base de Datos
- **Multi-Esquema**: La BD se organiza en esquemas lógicos.
    - `core`: Capa de identidad, usuarios y roles.
    - `inventory`: Gestión de productos, variantes y stock.
    - `sales`: Punto de venta (POS) y transacciones.
    - `finance`: Cajas, sesiones y reportes financieros.
- **Organización de Archivos**: Cada esquema tiene su propia carpeta en `docs/db/`.
    - `tables.sql`: Definición de tablas, llaves foráneas y tipos básicos.
    - `indexes.sql`: Índices de rendimiento.
    - `enums.sql`: Tipos enumerados.
    - Archivos individuales por cada operación lógica (consultas/transacciones).

## 2. Estándar de Funciones (Backend-DB)
Todas las operaciones de negocio deben implementarse como funciones de PostgreSQL siguiendo este contrato:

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
    RETURN result;
END
$function$;
```

### Reglas de la Firma
- **Parámetro Único**: Siempre recibe un solo parámetro llamado `req` de tipo `json`.
- **Retorno JSON**: Siempre retorna un tipo `json` (un objeto o un array empaquetado con `json_agg`).
- **Delimitador**: Usar `$function$` para el cuerpo de la función.
- **Manejo de Nulos**: Usar `COALESCE(result, '[]'::json)` para asegurar que siempre retorne un JSON válido.

## 3. Integración con el Backend (TypeScript)
El backend actúa únicamente como un despachador. No debe contener lógica de negocio compleja ni consultas SQL multi-línea.

### Ejemplo de Llamada
```typescript
const [res] = await sql`SELECT schema.funcion_nombre(${JSON.stringify(data)}::json) as result`;
return res.result;
```

## 4. Pruebas Manuales
Los archivos `.sql` deben ser autocontenidos y "copy-pasteables" en cualquier cliente SQL (DBeaver, pgAdmin) para facilitar el debug y la aplicación manual de cambios.
