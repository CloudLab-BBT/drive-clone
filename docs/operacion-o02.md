# Operación del entorno O02

Fecha: 2026-11-18. Alcance: base reproducible, migración, recursos S3/SQS y diagnósticos. La API de archivos, sesiones y procesamiento de trabajos pertenecen a tareas posteriores. El proceso `worker` de O02 expone salud; todavía no consume mensajes.

> Actualizado en O16: LocalStack Community 4.10.0 reemplaza a la edición Pro y ya no requiere token. La persistencia de objetos se describe más abajo.

## Requisitos y configuración

- Docker Engine con Compose y acceso a las imágenes fijadas en `compose.yaml`.
- Copiar `.env.docker.example` a `.env` y reemplazar la contraseña de PostgreSQL y el secreto de sesión. No usar el ejemplo como credencial real. El archivo `.env` está ignorado por Git.
- Se usa Node 24.21.0, PostgreSQL 17.7, NGINX 1.29.4 y LocalStack Community 4.10.0 con digest fijado. Las dependencias npm se fijan en `package-lock.json`. LocalStack no necesita cuenta ni token.

## Arranque

```sh
docker compose up --build -d
docker compose ps
curl http://127.0.0.1:8080/api/v1/health/live
curl http://127.0.0.1:8080/api/v1/health/ready
```

`migrate`, `bootstrap` y `temp-init` son trabajos de inicialización. `migrate` aplica las migraciones SQL con Prisma 7; `bootstrap` crea o verifica el bucket, la cola y DLQ; `temp-init` prepara el volumen temporal para UID 1000. Después arrancan API, trabajador y web. Las cinco aplicaciones persistentes son web, API, trabajador, PostgreSQL y LocalStack.

El navegador usa `http://127.0.0.1:8080`. Solo ese puerto se publica en loopback. Para acceso desde otra red se requiere un terminador HTTPS y configuración explícita; este Compose no publica servicios internos.

## Servicios y datos

| Servicio     | Función                                                             | Persistencia                                   |
| ------------ | ------------------------------------------------------------------- | ---------------------------------------------- |
| `web`        | NGINX y React compilado; proxy `/api/` sin buffering de solicitudes | Imagen                                         |
| `api`        | HTTP y liveness/readiness                                           | Volumen `temp_data`                            |
| `worker`     | Proceso separado; salud de dependencias en O02                      | Volumen `temp_data`                            |
| `postgres`   | Esquema relacional                                                  | Volumen `postgres_data`                        |
| `localstack` | S3, SQS y DLQ                                                       | Volumen `s3_backup` con los objetos del bucket |

Los volúmenes llevan el prefijo del proyecto Compose `drive-clone-dev`; no ejecutar `down -v` para reinicios normales. El volumen temporal es compartido por API y trabajador en un único host. No se afirma tolerancia a fallo de host.

## Diagnóstico

- `/api/v1/health/live` responde si el proceso API atiende HTTP, incluso con dependencias caídas.
- `/api/v1/health/ready` devuelve solo `{ "status": "ok" }` (200) o `{ "status": "unavailable" }` (503). Cada comprobación tiene límite de dos segundos. El detalle por dependencia queda en `/internal/health/diagnostics`, fuera del proxy público.
- El trabajador ofrece `/health/live` y `/health/ready` en su red interna, puerto 3001. Su healthcheck Compose consulta readiness. No implica que procese cargas.
- `docker compose ps`, `docker compose logs api worker migrate bootstrap` y `docker compose run --rm migrate` ayudan a aislar fallos. El último comando reaplica migraciones pendientes de forma idempotente.
- Para comprobar permisos del temporal: `docker compose exec api node -e "require('fs').writeFileSync('/app/temp/check','ok')"` y `docker compose exec worker node -e "console.log(require('fs').readFileSync('/app/temp/check','utf8'))"`. Retirar el archivo con `docker compose exec api rm /app/temp/check`.

## Persistencia de objetos en LocalStack Community

Community guarda S3 y SQS en memoria. Los scripts de `infra/localstack/` cubren esa diferencia sin modificar la aplicación:

| Script                            | Momento          | Acción                                                                                                             |
| --------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------ |
| `ready.d/10-restore-resources.sh` | LocalStack listo | Crea bucket, cola y DLQ con la misma configuración que `bootstrap` y restaura los objetos del volumen `s3_backup`. |
| `ready.d/20-start-backup-loop.sh` | LocalStack listo | Sincroniza el bucket con el volumen cada 30 segundos.                                                              |
| `entrypoint.sh`                   | Apagado ordenado | Sincroniza el bucket antes de detener LocalStack, mientras S3 todavía responde.                                    |
| `backup-objects.sh`               | Ambos respaldos  | Copia el bucket con `--delete`; omite el respaldo si la restauración inicial no terminó.                           |

El healthcheck espera que terminen los scripts de arranque, así que `bootstrap`, API y trabajador encuentran el bucket ya restaurado. Tras `docker compose restart localstack` no hace falta ejecutar `bootstrap` a mano.

Límites: los mensajes SQS en vuelo no se respaldan; el Outbox y la reconciliación del trabajador vuelven a publicar las cargas pendientes. Ante un cierre abrupto (`kill`, corte de energía) se pierden los objetos escritos después del último respaldo periódico. `docker compose down -v` elimina también este volumen.

`npm run test:localstack` comprueba reinicio, recreación del contenedor, cierre abrupto y que un objeto eliminado no reaparezca. El job `localstack-persistence` de CI ejecuta el mismo script.

## Validación

En O02 el arranque, las migraciones, `bootstrap`, la persistencia y el acceso cruzado al temporal se validaron con LocalStack Pro y plan Student; `validacion-o02.md` conserva ese registro. La validación con Community está en `validacion-o16.md`.
