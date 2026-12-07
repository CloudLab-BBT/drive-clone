# Validación consolidada O16

## Evidencia técnica comprobada

Registro correspondiente al commit `ad33e67`. Las comprobaciones fueron
ejecutadas previamente en la ejecución limpia indicada para esta entrega.

| Elemento              | Resultado verificable                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------- |
| Servicios permanentes | `web` respondió en `127.0.0.1:8080`; `api`, `worker`, `postgres` y `localstack` alcanzaron salud. |
| API live/ready        | `/api/v1/health/live` y `/api/v1/health/ready` respondieron correctamente.                        |
| Worker ready          | `http://localhost:3001/health/ready` respondió correctamente.                                     |
| Formato `.env`        | El archivo `.env` local fue corregido a fin de línea LF.                                          |
| Reinicio normal       | `docker compose restart` conservó datos; no se usó `-v`.                                          |

## Persistencia tras reinicio

La comprobación posterior a `docker compose restart` encontró:

- `56` usuarios en PostgreSQL.
- `58` recursos en PostgreSQL.
- Un objeto S3 disponible en `drive-files`.
- Tamaño comprobado del objeto: `11.148` bytes.

## Respaldo y restauración acotados

El respaldo y la restauración se hicieron exclusivamente dentro de `/tmp`.
Se creó una base PostgreSQL aislada, se ejecutó `pg_dump`, y se limpió el
bucket `drive-files` antes de sincronizar el respaldo con
`awslocal s3 sync`.

Se verificó identidad bit a bit mediante SHA-256:
`b8f9252eeb3c2d0857f94ce28725521e00252569655239a2870edca50def996d`.
La comparación con `diff` produjo salida vacía.

## Ensayo 1

| Campo                | Registro  |
| -------------------- | --------- |
| Responsables reales  |           |
| Fecha y hora         |           |
| Commit de referencia | `ad33e67` |
| Estado del entorno   |           |
| Resultado            |           |
| Observaciones        |           |

Registrar para este ensayo: acceso, carpeta, formatos, carga múltiple, drag &
drop, cancelación, descarga íntegra y lectura frente a edición.

## Ensayo 2

| Campo                | Registro  |
| -------------------- | --------- |
| Responsables reales  |           |
| Fecha y hora         |           |
| Commit de referencia | `ad33e67` |
| Estado del entorno   |           |
| Resultado            |           |
| Observaciones        |           |

Registrar para este ensayo: READ, EDIT, revocación, rechazo `404` por
`demo_tercero` y borrado recursivo confirmado por `demo_propietario`.

## Alcance de registro

Los campos deben completarse con responsables del equipo que ejecuten el
guion. No atribuya revisión independiente externa ni presente evidencia previa
como ensayo en vivo.
