# Clon de Drive

Aplicación de almacenamiento y compartición para el Taller 2 de Cloud Computing.
Usa React, NGINX, Fastify, PostgreSQL y LocalStack S3/SQS.

## Instalación desde cero

Se necesita Git, Docker con Compose v2 y el puerto local `8080` disponible.

```sh
git clone https://github.com/CloudLab-BBT/drive-clone.git
cd drive-clone
cp .env.docker.example .env
chmod 600 .env
```

En `.env`, sustituya `POSTGRES_PASSWORD` y `SESSION_SECRET` por valores
aleatorios distintos. Puede generar cada uno con `openssl rand -hex 32`.
Mantenga el archivo fuera de Git. Compose fija LocalStack Community 4.10.0
por digest. S3 y SQS se usan en la red de Docker sin un token personal.

```sh
docker compose -p drive-o16-entrega up --build -d --wait
docker compose -p drive-o16-entrega ps
curl -fsS http://127.0.0.1:8080/api/v1/health/live
curl -fsS http://127.0.0.1:8080/api/v1/health/ready
```

Abra `http://127.0.0.1:8080` y registre una cuenta. El puerto 3001 del worker
es interno.
`temp-init`, `migrate` y `bootstrap` preparan los recursos antes de servir
tráfico. Si cambia el puerto web, actualice también `CORS_ORIGIN`.

## Reinicio y respaldo

El ejemplo usa el proyecto Compose `drive-o16-entrega` para separar sus
volúmenes de instalaciones anteriores. Conserve ese nombre en los comandos
de la demo. Si ya hay una app en el puerto 8080, utilice un puerto libre
y ajuste `CORS_ORIGIN` para el nuevo origen.

PostgreSQL conserva los metadatos en el volumen `postgres_data`. LocalStack
Community mantiene S3 y SQS en memoria; por eso los scripts de
`infra/localstack/` recrean el bucket y las colas al arrancar, restauran los
objetos desde el volumen `s3_backup` y los respaldan cada 30 segundos y al
detener el servicio. `docker compose -p drive-o16-entrega restart` o `stop` y
`up` conservan los archivos sin pasos manuales. `down -v` borra todos los
datos. Los límites están en [operación](docs/operacion-o02.md#persistencia-de-objetos-en-localstack-community)
y el respaldo manual de una muestra, en
[validación O16](docs/validacion-o16.md#respaldo-y-restauración-de-una-muestra).

## Calidad y pruebas

Use Node.js `>=24.12.0 <25` y Docker para ejecutar las comprobaciones.

```sh
npm ci
npm run check
./scripts/test-integration-isolated.sh
./scripts/test-e2e-isolated.sh
npm run test:localstack
```

Ejecute la suite de navegador con el puerto 8080 libre.

## Documentación

- [Índice de documentación](docs/README.md)
- [Arquitectura](docs/arquitectura.md)
- [Validación técnica O16](docs/validacion-o16.md)
