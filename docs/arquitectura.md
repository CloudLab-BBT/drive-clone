# Alcance y arquitectura

## Alcance

Guardar y descargar archivos, múltiples usuarios, carpetas, carga múltiple con drag & drop, cancelación, compartición interna por username y permisos READ/EDIT. EDIT significa renombrar/eliminar; no modifica contenido ni permite subir en carpetas ajenas.

No incluye despliegue continuo (CD), alta disponibilidad (HA), vista previa
de archivos en navegador ni certificación externa. Tampoco incluye movimientos,
enlaces públicos, edición colaborativa, conversión, descarga de carpetas,
antivirus ni organizaciones.

## Componentes reales

```mermaid
flowchart LR
    Browser[Navegador] --> Web[web / NGINX]
    Web --> API[API]
    API --> Postgres[PostgreSQL 17.7]
    API --> Temp[/temp_data/]
    Postgres -->|Outbox| Worker[worker]
    Worker -->|Publica y consume| SQS[SQS y DLQ]
    Worker --> S3[S3]
    API -->|Descarga| S3
    Worker -->|Actualiza estados| Postgres
    Worker --> Temp
    Init[temp-init] -.-> Temp
    Migrate[migrate] --> Postgres
    Bootstrap[bootstrap] --> LocalStack
    LocalStack[LocalStack Community 4.10.0] --> S3
    LocalStack --> SQS
    S3 <-.->|Respaldo y restauración| Backup[/s3_backup/]
```

La pila tiene cinco servicios permanentes: `web`, `api`, `worker`, `postgres`
y `localstack`. `api` y `worker` usan la misma imagen con comandos distintos.
Los contenedores `temp-init`, `migrate` y `bootstrap` realizan inicialización y
terminan. Solo `web` publica `127.0.0.1:8080`.

## Estructura acordada

| Ruta                  | Responsabilidad y dependencias                            |
| --------------------- | --------------------------------------------------------- |
| `apps/web/`           | React por funcionalidades; consume contratos y `/api/v1`. |
| `apps/server/`        | API, identidad, recursos, compartición, cargas y worker.  |
| `packages/contracts/` | Esquemas HTTP, DTO derivados, OpenAPI y mensajes v1.      |
| `infra/`              | Dockerfiles, proxy y provisión idempotente.               |
| `e2e/`                | Navegador, datos sintéticos y regresiones Playwright.     |
| `scripts/`            | Ejecución aislada, formato y comprobaciones operativas.   |
| `docs/`               | Decisiones, operación y evidencia.                        |

## Separación de responsabilidades

Transporte valida esquemas y transforma HTTP; casos de uso ejecutan reglas sin request/reply; repositorios específicos realizan consultas/transacciones; adaptadores encapsulan S3/SQS. Fábricas y parámetros componen dependencias. La política común devuelve visibilidad, permiso efectivo y acciones permitidas. El frontend muestra esos resultados y el servidor reevalúa cada operación.

No se agregan microservicios, Redis, JWT, GraphQL, CQRS, event sourcing, Kubernetes ni un framework de inyección.

## Dependencias de implementación

El entorno y la persistencia son necesarios para implementar identidad y autorización. Las cargas y las carpetas dependen de esos componentes; la compartición y la edición requieren, además, consulta y navegación de recursos.

## Limitaciones operativas

1. **Límite de host único:** `api` y `worker` comparten el volumen local
   `temp_data:/app/temp`. Esto impide escalar ambos en nodos separados sin
   reemplazar ese almacenamiento temporal por una solución compartida real.
2. **Emulación local vs. AWS real:** LocalStack emula S3 y SQS/DLQ en desarrollo
   y CI, pero no permite medir latencia de red real, cuotas gestionadas,
   políticas IAM granulares ni garantías de disponibilidad de AWS.
