# Clon de Drive

Aplicación de almacenamiento y compartición de archivos para el Taller 2 de
Cloud Computing. Usa React, NGINX, Fastify, PostgreSQL y LocalStack S3/SQS.

## Requisitos

- Node.js 24 LTS, exactamente dentro de `>=24.12.0 <25`; se recomienda
  `24.21.0-bookworm-slim` para reproducibilidad.
- Docker Engine con Docker Compose v2.
- Una licencia activa de LocalStack Pro fuera del repositorio.
- Puertos libres `8080` para el navegador y `3001` para la salud del worker.
- Las herramientas locales `npm`, `git`, `pg_dump`, `sha256sum` y `awslocal`.

## Instalación desde cero

```sh
git clone https://github.com/CloudLab-BBT/drive-clone.git
cd drive-clone
node --version
docker compose version
cp .env.docker.example .env
npm ci
```

Edite `.env` sin confirmar secretos. Configure como mínimo
`POSTGRES_PASSWORD`, `SESSION_SECRET` con al menos 32 caracteres y
`LOCALSTACK_AUTH_TOKEN` con un token vigente obtenido fuera del repositorio.
Mantenga `.env` con fin de línea LF. La imagen
`localstack/localstack-pro:2026.3.0` aparece con digest fijado en
`compose.yaml`; requiere licencia activa y habilita S3, SQS y persistencia.

## Arranque y comprobación

```sh
docker compose up --build -d
docker compose ps
curl -fsS http://127.0.0.1:8080/ >/dev/null
curl -fsS http://127.0.0.1:8080/api/v1/health/live
curl -fsS http://127.0.0.1:8080/api/v1/health/ready
docker compose exec -T worker node -e \
  "fetch('http://localhost:3001/health/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
```

La pila permanente contiene cinco servicios: `web` en
`http://127.0.0.1:8080`, `api`, `worker`, `postgres` y `localstack`.
`temp-init`, `migrate` y `bootstrap` son contenedores de inicialización que
terminan antes de dejar listos los servicios permanentes.

## Persistencia y reinicio

Los volúmenes nombrados conservan PostgreSQL y LocalStack. Reinicie sin borrar
datos:

```sh
docker compose restart
docker compose ps
```

No agregue `-v` a `docker compose down` ni use borrado de volúmenes salvo que
pretenda destruir explícitamente los datos locales.

## Respaldo y restauración acotados

Ejecute el respaldo y la restauración solo en `/tmp`, sin mezclar datos de
producción ni secretos en nombres o contenido de archivos:

```sh
docker compose exec -T postgres pg_dump -U drive -d drive \
  --format=custom > /tmp/drive-postgres.dump
docker compose exec -T localstack awslocal s3 sync s3://drive-files /tmp/drive-s3
sha256sum /tmp/drive-postgres.dump $(find /tmp/drive-s3 -type f)
```

Para restaurar una base aislada, primero cree una base nueva y no restaure
sobre el volumen vigente sin una copia previa:

```sh
docker compose exec -T postgres createdb -U drive -T template0 drive_restore
docker compose exec -T postgres pg_restore -U drive -d drive_restore \
  --clean --if-exists < /tmp/drive-postgres.dump
docker compose exec -T localstack awslocal s3 rb s3://drive-files --force
docker compose exec -T localstack awslocal s3 mb s3://drive-files
docker compose exec -T localstack awslocal s3 sync /tmp/drive-s3 s3://drive-files
find /tmp/drive-s3 -type f -exec sha256sum {} +
```

## Calidad y pruebas

```sh
npm run check
./scripts/test-integration-isolated.sh
./scripts/test-e2e-isolated.sh
```

## Documentación

- [Índice de documentación](docs/README.md)
- [Arquitectura](docs/arquitectura.md)
- [Guion de demostración O16](docs/guion-demo-o16.md)
- [Validación técnica O16](docs/validacion-o16.md)
