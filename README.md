# Curvystyle - Monorepo

Sistema moderno desarrollado con una arquitectura de monorepo utilizando **Turborepo** y **Bun**.

## 🚀 Stack Tecnológico

- **Monorepo**: [Turborepo](https://turbo.build/) + [Bun Workspaces](https://bun.sh/)
- **Backend**: [ElysiaJS](https://elysiajs.com/) (Bun runtime)
- **Frontend**: [React](https://react.dev/) + [Ant Design](https://ant.design/) (Vite)
- **Base de Datos**: [PostgreSQL](https://www.postgresql.org/) (Sin ORM, SQL puro)
- **Contenedores**: [Docker Compose](https://docs.docker.com/compose/) para infraestructura.

## 📦 Estructura del Proyecto

```text
curvystyle/
├── apps/
│   ├── backend/       # API con ElysiaJS (Puerto 3000)
│   └── frontend/      # App con React + AntDesign (Puerto 5003)
├── docs/
│   ├── db/           # Esquemas y seeds de la base de datos
│   └── context/      # TDR y documentación del proyecto
├── packages/         # Librerías compartidas (futuro)
└── docker-compose.yml
```

## 🛠️ Comandos Rápidos

### Desarrollo
Para iniciar todo el entorno (Backend + Frontend) con la interfaz interactiva de Turbo:
```bash
bun dev
```

### Base de Datos (Docker)
Levantar Postgres con la configuración del proyecto:
```bash
bun db:up
```
Detener la base de datos:
```bash
bun db:down
```

## 🔗 Puertos
- **Frontend**: [http://localhost:5003](http://localhost:5003)
- **Backend**: [http://localhost:3000](http://localhost:3000)
- **Postgres**: `localhost:5432`

## 📖 Documentación
Consulta la carpeta `docs/` para detalles sobre el TDR y el diseño de la base de datos.
