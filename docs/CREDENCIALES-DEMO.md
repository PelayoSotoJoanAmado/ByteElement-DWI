# Credenciales de Demostración — StockGuard MYPE

> [!WARNING]
> **Uso estrictamente académico / de demostración.**  
> Estas credenciales corresponden únicamente al entorno de pruebas y evaluación universitaria del proyecto. **No deben reutilizarse en producción ni en bases de datos reales.**  
> En una instalación nueva desde cero (`application-local.properties`), el backend exige configurar contraseñas privadas distintas por rol y obliga a cambiar la clave temporal en el primer inicio de sesión.

## Acceso al sistema

- **URL local:** `http://localhost:4200/login`
- Ingresar el **Nombre de Usuario** en el campo `Usuario` y la **Contraseña** correspondiente.
- Cada usuario puede cambiar su contraseña desde **Mi cuenta** (`/admin/mi-cuenta` o `/almacen/mi-cuenta`).

## Cuentas por rol (Demostración y Evaluación)

| Rol | Usuario | Correo | Contraseña | Alcance en el sistema |
| :--- | :--- | :--- | :--- | :--- |
| **ADMINISTRADOR** | `demo-administrador` | `admin@byteelement.pe` | `DemoPassword123!` | Gestión de catálogo, almacenes, usuarios, auditoría y reportes. |
| **ALMACEN** | `demo-almacen` | `almacen@byteelement.pe` | `DemoPassword123!` | Entradas, salidas, transferencias inter-almacén, recepciones y conteos físicos. |
| **COMPRAS** | `demo-compras` | `compras@byteelement.pe` | `DemoPassword123!` | Alertas de reposición, solicitudes de compra (con idempotencia) y órdenes de compra. |
| **SUPERVISOR** | `demo-supervisor` | `supervisor@byteelement.pe` | `DemoPassword123!` | Aprobación/rechazo de solicitudes, políticas mín/máx, ajustes de inventario e indicadores (I05–I10). |
| **CONSULTA_COMERCIAL** | `demo-consulta_comercial` | `consulta@byteelement.pe` | `DemoPassword123!` | Consulta de solo lectura de catálogo, existencias y kardex de movimientos. |

## Cuentas nominales (Base operativa de pruebas)

| Rol | Usuario | Correo | Contraseña | Cargo simulado |
| :--- | :--- | :--- | :--- | :--- |
| **ADMINISTRADOR** | `arojas_admin` | `arojas@byteelement.pe` | `DemoPassword123!` | Alberto Rojas — Administrador de Sistemas |
| **ALMACEN** | `jquispe_almacen` | `jquispe@byteelement.pe` | `DemoPassword123!` | Juan Quispe — Jefe de Almacén |
| **COMPRAS** | `mflores_compras` | `mflores@byteelement.pe` | `DemoPassword123!` | María Flores — Analista de Compras |
| **SUPERVISOR** | `cramirez_supervisor` | `cramirez@byteelement.pe` | `DemoPassword123!` | Carlos Ramírez — Supervisor de Operaciones |
| **CONSULTA_COMERCIAL** | `lsoto_consulta` | `lsoto@byteelement.pe` | `DemoPassword123!` | Luis Soto — Asesor de Ventas |
