<div align="center">

# StockGuard MYPE

**Sistema integral de gestión de inventarios, reposición automatizada, compras y trazabilidad operativa para MYPEs.**

Desarrollado por **ByteElement** — *Desarrollo Web Integrado (UTP)*.

[![Java](https://img.shields.io/badge/Java-21-ED8B00?style=flat-square&logo=openjdk&logoColor=white)](https://openjdk.org/projects/jdk/21/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.1-6DB33F?style=flat-square&logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![Angular](https://img.shields.io/badge/Angular-22-DD0031?style=flat-square&logo=angular&logoColor=white)](https://angular.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%2B-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Flyway](https://img.shields.io/badge/Flyway-Migrations-CC0200?style=flat-square&logo=flyway&logoColor=white)](https://flywaydb.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)](https://www.docker.com/)
[![GitHub Actions](https://img.shields.io/badge/CI%2FCD-GitHub%20Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white)](.github/workflows/stockguard-deploy.yml)

[Descripción](#acerca-del-proyecto) · [Características](#características-principales) · [Arquitectura](#arquitectura) · [Inicio Rápido](#inicio-rápido) · [Pruebas](#pruebas-y-calidad) · [Documentación](#documentación)

</div>

---

## Acerca del proyecto

**StockGuard MYPE** es una aplicación web full-stack orientada a micro y pequeñas empresas que necesitan controlar su inventario en múltiples almacenes con trazabilidad completa. El sistema centraliza el catálogo de productos, registra cada movimiento de stock (kardex), calcula sugerencias de reposición según políticas mín/máx y consumo histórico, gestiona el ciclo completo de compras con aprobaciones y genera indicadores operativos de control (`I05`–`I10`).

---

## Características principales

- **Control de acceso basado en roles (RBAC):** Autenticación stateless con **JWT**, cambio obligatorio de contraseña en primer acceso, revocación de sesiones e historial de auditoría de cuentas.
- **Gestión de inventario multialmacén:** Catálogo paginado de productos (SKU, marca, modelo, categoría, criticidad), consulta de existencias por almacén, entradas, salidas y transferencias inter-almacén con movimientos enlazados.
- **Conteos físicos y ajustes controlados:** Registro de conteo físico en almacén y flujo de revisión/confirmación de ajustes por supervisión.
- **Reposición y ciclo de compras:** Políticas mín/máx por producto y almacén, cálculo automático de punto de reposición, solicitudes de compra con clave de idempotencia y detección de duplicidades, aprobaciones con justificación por monto, emisión de órdenes y recepciones parciales o totales.
- **Analítica y trazabilidad (`I05`–`I10`):** Generación de cortes de stock en lote, reportes de rotación y stock crítico, e indicadores operativos con desglose de cálculo.

### Matriz de roles

| Rol | Responsabilidad principal |
| :--- | :--- |
| **ADMINISTRADOR** | Gestión de usuarios, catálogo de productos, almacenes, evidencias técnicas y estado del sistema. |
| **ALMACEN** | Registro de entradas, salidas, transferencias inter-almacén, recepciones de compras y conteos físicos. |
| **COMPRAS** | Consulta de alertas de reposición, emisión de solicitudes de compra y generación de órdenes de compra. |
| **SUPERVISOR** | Políticas mín/máx, aprobación/rechazo de solicitudes, confirmación de ajustes, cortes de stock e indicadores (`I05`–`I10`). |
| **CONSULTA_COMERCIAL** | Acceso de solo lectura al catálogo, existencias por almacén, kardex de movimientos y reportes. |

---

## Arquitectura

```mermaid
flowchart LR
    subgraph Client["Frontend (Angular 22 + SCSS)"]
        UI["SPA Standalone + Guards RBAC"]
    end

    subgraph API["Backend (Spring Boot 4.1 / Java 21)"]
        SEC["Spring Security + JWT"]
        SVC["Servicios de Dominio\n(Inventario, Compras, Indicadores)"]
        JPA["Spring Data JPA / Hibernate"]
        FLY["Flyway (Migraciones V1–V8)"]
    end

    subgraph DB["Persistencia"]
        PG[("PostgreSQL 16+")]
    end

    UI -- "HTTPS / REST (/api/v1/**)" --> SEC
    SEC --> SVC
    SVC --> JPA
    JPA --> PG
    FLY -. "Control de esquema" .-> PG
```

### Flujo operativo del negocio

```mermaid
flowchart TD
    A["Administrador\nCatálogo y Almacenes"] --> B["Supervisor\nPolíticas mín/máx"]
    B --> C["Almacén\nEntradas, salidas y transferencias"]
    C --> D["Compras\nAlertas de reposición y Solicitud"]
    D --> E["Supervisor\nAprobación / Rechazo"]
    E -->|Aprobada| F["Compras\nEmisión de Orden"]
    F --> G["Almacén\nRecepción parcial o total"]
    C --> H["Almacén\nConteo físico"]
    H --> I["Supervisor\nConfirmación de ajuste"]
    G --> J["Supervisor / Admin\nCortes de stock e Indicadores I05–I10"]
    I --> J
```

---

## Stack tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Backend** | Java 21, Spring Boot 4.1.1, Spring Security (OAuth2 Resource Server / JWT), Spring Data JPA, Hibernate, Bean Validation, Flyway |
| **Frontend** | Angular 22 (componentes standalone), TypeScript 6.0, RxJS 7.8, SCSS |
| **Base de datos** | PostgreSQL 16+ (local con Docker Compose o cloud), H2 en memoria para pruebas automatizadas |
| **Pruebas y CI/CD** | JUnit 5, Spring Security Test, Vitest 5, GitHub Actions |

---

## Estructura del proyecto

```text
ByteElement-DWI/
├── .github/workflows/    # Pipeline CI/CD (compilación, pruebas y despliegue)
├── backend/              # API REST en Java 21 + Spring Boot + Flyway
│   ├── docs/             # Documentación técnica, contratos API y colección Postman
│   └── src/              # Código fuente y pruebas de integración/unitarias
├── frontend/             # SPA en Angular 22 + SCSS + Vitest
│   ├── docs/             # Matriz de roles y documentación de interfaz
│   └── src/              # Módulos públicos y paneles por rol
├── docs/                 # Guías de instalación, uso, indicadores y credenciales demo
└── compose.yaml          # Servicio PostgreSQL 16 para desarrollo local
```

---

## Inicio rápido

### 1. Requisitos previos

- **JDK 21** (no solo JRE)
- **Node.js** `^22.22.3`, `^24.15.0` o `>=26.0.0` (incluye `npm`)
- **PostgreSQL 16+** local o **Docker** (para usar `compose.yaml`)

> No se requiere instalar Maven ni Angular CLI de forma global; el repositorio incluye Maven Wrapper (`mvnw` / `mvnw.cmd`) y dependencias fijadas en `frontend/package-lock.json`.

### 2. Clonar el repositorio

```bash
git clone https://github.com/PelayoSotoJoanAmado/ByteElement-DWI.git
cd ByteElement-DWI
```

### 3. Levantar PostgreSQL (opcional con Docker)

```bash
# Definir una contraseña local para PostgreSQL y levantar el contenedor
export DB_PASSWORD="tu_password_local"
docker compose up -d
```

### 4. Configurar el backend

Copia la plantilla de configuración local (el archivo resultante está ignorado por Git):

```bash
cp backend/application-local.properties.example backend/application-local.properties
```

Edita `backend/application-local.properties` completando:
- Credenciales de tu base PostgreSQL (`spring.datasource.url`, `username`, `password`).
- Una clave aleatoria de al menos 32 bytes para `stockguard.jwt.secret`.
- Las 5 contraseñas iniciales distintas por rol (solo se usan en el primer arranque sobre una base vacía).

> **Entorno de demostración:** Si estás evaluando el proyecto con la base de datos académica precargada, consulta [docs/CREDENCIALES-DEMO.md](docs/CREDENCIALES-DEMO.md).

### 5. Ejecutar Backend y Frontend

En una primera terminal (API en `http://localhost:8080`):

```bash
cd backend
./mvnw spring-boot:run        # En Windows PowerShell: .\mvnw.cmd spring-boot:run
```

En una segunda terminal (SPA en `http://localhost:4200`, con proxy automático hacia `/api/**`):

```bash
cd frontend
npm ci
npm start
```

Abre `http://localhost:4200` en tu navegador. Flyway aplicará automáticamente las migraciones `V1`–`V8` al iniciar el backend.

---

## Pruebas y calidad

**Backend (JUnit + H2):**
```bash
cd backend
./mvnw test                   # En Windows PowerShell: .\mvnw.cmd test
```

**Frontend (Vitest + Build de producción):**
```bash
cd frontend
npm test -- --watch=false
npm run build
```

---

## Documentación

| Documento | Descripción |
| :--- | :--- |
| [Guía de inicio detallado](docs/GUIA-INICIO.md) | Requisitos, configuración de PostgreSQL, resolución de problemas y primer acceso. |
| [Guía de uso del sistema](docs/GUIA-USO-SISTEMA.md) | Recorrido completo por cada módulo y flujo operativo por rol. |
| [Indicadores y trazabilidad](docs/GUIA-INDICADORES-Y-TRAZABILIDAD.md) | Fórmulas, condiciones de medición y trazabilidad de los indicadores `I05`–`I10`. |
| [Credenciales de demostración](docs/CREDENCIALES-DEMO.md) | Cuentas precargadas exclusivamente para evaluación y entorno demo. |
| [Contrato API para Angular](backend/docs/APF3/API-ANGULAR.md) | Endpoints REST, payloads y códigos de respuesta del backend. |
| [Colección Postman](backend/docs/APF3/StockGuard-APF3.postman_collection.json) | Colección importable para probar los endpoints de la API. |
| [Documentación del Frontend](frontend/README.md) | Detalles técnicos de Angular, pruebas y estructura de vistas. |
