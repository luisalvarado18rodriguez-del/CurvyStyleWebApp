# CurvyStyle - Brand Identity & Style Guide

Este documento define la identidad visual y los lineamientos de diseño para el ecosistema de CurvyStyle.

## 1. Paleta de Colores

Para mantener una estética premium, clara y elegante, se han definido los siguientes colores:

| Elemento | Hexadecimal | Vista Previa | Uso |
| :--- | :--- | :--- | :--- |
| **Texto Principal** | `#6C4947` | ![#6C4947](https://via.placeholder.com/15/6C4947/000000?text=+) | Títulos, párrafos, iconos y botones primarios. |
| **Fondo Base** | `#FFF8F5` | ![#FFF8F5](https://via.placeholder.com/15/FFF8F5/000000?text=+) | Color de fondo de la aplicación (Linen). |
| **Contenedores** | `#FFFFFF` | ![#FFFFFF](https://via.placeholder.com/15/FFFFFF/000000?text=+) | Tarjetas, modales y secciones sobre el fondo base. |
| **Acento/Hover** | `#8B5E5C` | ![#8B5E5C](https://via.placeholder.com/15/8B5E5C/000000?text=+) | Estados hover y elementos secundarios. |

## 2. Tipografía

Se utiliza la fuente **Outfit** para todo el sistema por su legibilidad y estilo moderno.

- **Fuente**: [Outfit (Google Fonts)](https://fonts.google.com/specimen/Outfit)
- **Pesos**: 300 (Light), 400 (Regular), 500 (Medium), 600 (Semi-Bold), 700 (Bold).

## 3. Elementos de Diseño

- **Glassmorphism**: Se aplican efectos de desenfoque (`backdrop-filter: blur(10px)`) y transparencias en tarjetas para dar profundidad.
- **Bordes Suaves**: Radio de borde (borderRadius) de **8px** a **12px** para una apariencia más amigable.
- **Micro-interacciones**: Transiciones suaves en botones y enlaces (0.3s).

## 4. Implementación Técnica (React + Ant Design)

El tema está centralizado en `apps/frontend/src/theme.ts` y los estilos base en `apps/frontend/src/index.css`.

```typescript
// Fragmento de la configuración
token: {
  colorPrimary: '#6C4947',
  colorBgLayout: '#FFF8F5',
  fontFamily: "'Outfit', sans-serif"
}
```
