# Validación O16

Rama `feat/o16-entrega-ensayos`, creada sobre `main` (`ad33e67`, O15). Fecha de
las comprobaciones: 2026-12-08. Docker local con datos sintéticos.

## Decisión sobre LocalStack

El enunciado exige LocalStack para el bucket y colas para la carga, pero no una
edición con licencia. Compose usa LocalStack Community 4.10.0 fijado por digest,
sin cuenta ni token. Community mantiene S3 y SQS en memoria, por lo que O16
agrega los scripts de `infra/localstack/` descritos en
[operación](operacion-o02.md#persistencia-de-objetos-en-localstack-community).
La primera prueba de reinicio de esta tarea dejó el bucket vacío mientras
PostgreSQL conservaba los metadatos, y algunas cargas quedaron en
`PUBLISH_FAILED` hasta volver a ejecutar `bootstrap`; esos casos motivaron
los scripts.

## Instalación desde cero

| Paso          | Procedimiento y resultado                                                                                                                                        |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Copia limpia  | Árbol de la rama sin `node_modules`, `.env` ni volúmenes previos. Se siguió solo el README.                                                                      |
| Configuración | `cp .env.docker.example .env`, `chmod 600 .env` y dos valores de `openssl rand -hex 32`. Sin token ni credenciales de otro integrante.                           |
| Arranque      | `docker compose -p drive-o16-ensayo up --build -d --wait` terminó en 47 s. Los cinco servicios quedaron sanos y `migrate`, `bootstrap` y `temp-init` terminaron. |
| Salud         | `GET /api/v1/health/live` y `GET /api/v1/health/ready` respondieron `{"status":"ok"}`.                                                                           |
| Puertos       | Solo `web` publica `127.0.0.1:8080`.                                                                                                                             |

## Persistencia tras reinicio

`npm run test:localstack` aprobó sus cuatro comprobaciones en un proyecto
Compose propio: SHA-256 idéntico tras `restart`, tras recrear el contenedor y
tras un `kill` posterior al respaldo periódico; un objeto eliminado no
reaparece. El job `localstack-persistence` de CI ejecuta el mismo script.

En la pila completa de validación se descargaron tres archivos, se ejecutó
`docker compose -p drive-o16-ensayo restart` y la pila volvió a estar sana en
11 s. LocalStack registró `Objetos respaldados: 3` y `objetos restaurados: 3`.
Las tres descargas posteriores tuvieron el mismo SHA-256 que antes y que
`Resource.sha256`; la sesión del propietario siguió activa y una carga nueva
llegó a S3 sin ejecutar `bootstrap` a mano.

## Respaldo y restauración de una muestra

Realice el procedimiento sobre un entorno aislado y sin escrituras paralelas.
Ejecute `export COMPOSE_PROJECT_NAME=drive-o16-entrega` en la misma terminal.
Cree un directorio con `mktemp -d` y aplique `umask 077`. Registre el ID y
consulte en PostgreSQL la fila de `Resource`, su padre, su propietario,
`objectKey` y `sha256`. Defina `backup_dir` como el directorio y `key` como
la clave exacta del objeto en esa fila.

```sh
docker compose exec -T postgres pg_dump -U drive -d drive -Fc > "$backup_dir/metadatos.dump"
docker compose exec -T localstack awslocal s3 cp "s3://drive-files/$key" - > "$backup_dir/objeto"
docker compose exec -T postgres createdb -U drive -T template0 drive_restore_o16
docker compose exec -T postgres pg_restore -U drive -d drive_restore_o16 < "$backup_dir/metadatos.dump"
docker compose exec -T localstack awslocal s3 mb s3://drive-restore-o16
docker compose exec -T localstack awslocal s3 cp - "s3://drive-restore-o16/$key" < "$backup_dir/objeto"
docker compose exec -T localstack awslocal s3 cp "s3://drive-restore-o16/$key" - > "$backup_dir/objeto-restaurado"
shasum -a 256 "$backup_dir/objeto" "$backup_dir/objeto-restaurado"
```

Compare ambas huellas con `Resource.sha256` y repita la consulta relacional
en `drive_restore_o16`. En la validación se restauró el volcado en una base nueva
y se copió un WebP por su clave a otro bucket. Coincidieron ID, padre, dueño,
clave y SHA-256, y el origen se conservó. La prueba cubre una muestra; no
valida la recuperación de todo el entorno.

## Recorrido funcional en navegador

Recorrido de las funciones del enunciado sobre la instalación limpia, con un
propietario (`demo_propietario`), un receptor (`demo_receptor`) y un tercero
sin acceso (`demo_tercero`).

| Paso                      | Resultado observado                                                                                                                                    |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Registro y carpeta        | Registro por formulario y creación de `Ensayo O16`.                                                                                                    |
| Formato no admitido       | `no-admitido.exe` rechazado con «Formato no admitido».                                                                                                 |
| Carga múltiple y arrastre | PNG y JPG por selector, WebP y WAV por arrastre; los cuatro quedaron «disponible en S3».                                                               |
| Cancelación               | Un `.raw` de 90 MiB se canceló durante la carga: «Carga cancelada», estado `CANCELLED`, sin objeto en S3 ni entrada en la lista.                       |
| Descarga                  | Cuatro descargas con `attachment` y SHA-256 idéntico al original.                                                                                      |
| READ                      | El receptor solo ve «Descargar». Por API directa, renombrar, eliminar, crear carpeta y subir respondieron `403`.                                       |
| EDIT                      | El receptor renombró `foto-viaje.jpg` y eliminó `nota-voz.wav` desde la interfaz; crear carpeta y subir siguieron en `403`.                            |
| Revocación y tercero      | Tras revocar, «Compartidos conmigo» quedó vacío y la carpeta respondió `404`. El tercero recibió `404` al listar, descargar y renombrar.               |
| Borrado recursivo         | El diálogo mostró el contenido afectado; tras confirmar, «Eliminación completada · 6/6». S3 quedó sin objetos y PostgreSQL solo con las carpetas raíz. |

## Pruebas automatizadas

| Control                                     | Resultado                                                                   |
| ------------------------------------------- | --------------------------------------------------------------------------- |
| Formato, lint, tipos, contratos y líneas    | Aprobados en `node:24.21.0-bookworm-slim`, igual que el job `quality`.      |
| Unitarias con cobertura                     | 29 archivos y 100 pruebas aprobadas.                                        |
| Integración aislada (`RUN_O13_INTEGRATION`) | Cuatro fases: 25, 55, 45 y 6 pruebas aprobadas; las omitidas son de diseño. |
| Persistencia de LocalStack                  | 4 de 4 comprobaciones aprobadas.                                            |
| E2E doble (`npm run test:e2e:repeat`)       | Dos ejecuciones seguidas en pilas nuevas: 6 de 6 aprobadas en cada una.     |

## Hallazgos corregidos en O16

| Hallazgo                                                                                               | Tratamiento                                                                                    |
| ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| Con Community, un reinicio vaciaba el bucket mientras PostgreSQL seguía marcando archivos disponibles. | Scripts de restauración y respaldo, healthcheck que espera la restauración y prueba en CI.     |
| Tras reiniciar LocalStack había que ejecutar `bootstrap` a mano.                                       | El script de arranque recrea bucket, cola y DLQ con la misma configuración.                    |
| El diálogo de compartir aparecía en la esquina superior izquierda.                                     | El reinicio global de márgenes anulaba el centrado del `<dialog>`; se restauró `margin: auto`. |
| Un 400 o 404 de Fastify sin código propio respondía `INTERNAL_ERROR`.                                  | Ahora responde `INVALID_INPUT` o `RESOURCE_UNAVAILABLE`, con `error-handler.test.ts`.          |

## Límites

No se afirma despliegue continuo, alta disponibilidad ni revisión
independiente. El respaldo del bucket cubre reinicios y cierres abruptos
hasta el último respaldo periódico (30 s); no equivale a la durabilidad de S3.
Los mensajes SQS en vuelo no se respaldan y el Outbox los vuelve a publicar.
