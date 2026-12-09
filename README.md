# Clon de Drive

Aplicación web de almacenamiento y compartición de archivos multiusuario, desarrollada para el
Taller 2 de Cloud Computing. Los archivos se guardan en un bucket S3 y las cargas se procesan
mediante una cola SQS, ambos emulados con LocalStack. Todo el sistema se ejecuta en contenedores
con Docker Compose.

## Funcionalidades

- Registro e inicio de sesión de varios usuarios, cada uno con su propio espacio.
- Carga de varios archivos a la vez, arrastrando y soltando o con el selector, con cancelación
  durante la transferencia.
- Imágenes, audio, video y documentos, con validación del contenido real de cada archivo.
- Carpetas anidadas, renombrado, eliminación con confirmación y descarga de archivos individuales.
- Compartición interna por nombre de usuario con permiso de Lectura o Edición; al compartir una
  carpeta, el acceso se hereda a su contenido.

## Requisitos

- Git.
- Docker Desktop o Docker Engine con Compose v2, en ejecución.
- Puerto `8080` libre.
- Una terminal tipo Unix: macOS, Linux o WSL en Windows.

Las imágenes tienen variantes `amd64` y `arm64`. No se necesita una cuenta de AWS ni un token de
LocalStack. Node.js `>=24.12.0 <25` solo es necesario para ejecutar las pruebas.

## Instalación y ejecución

```sh
git clone https://github.com/CloudLab-BBT/drive-clone.git
cd drive-clone
cp .env.docker.example .env
chmod 600 .env
```

En `.env`, sustituya `POSTGRES_PASSWORD` y `SESSION_SECRET` por valores aleatorios distintos. Puede
generar cada uno con `openssl rand -hex 32`. Mantenga el archivo fuera de Git.

```sh
docker compose -p drive-o16-entrega up --build -d --wait
```

Construye las imágenes y levanta los servicios en segundo plano; `--wait` termina cuando todos están
sanos. La primera ejecución descarga y compila todo, por lo que demora varios minutos. Conserve el
nombre de proyecto `-p drive-o16-entrega` en todos los comandos.

Para comprobar el estado:

```sh
docker compose -p drive-o16-entrega ps
curl -fsS http://127.0.0.1:8080/api/v1/health/ready
```

`api`, `worker`, `postgres` y `localstack` deben aparecer como `healthy`, y la API debe responder
`{"status":"ok"}`. Luego abra `http://127.0.0.1:8080`. Si cambia el puerto web, actualice también
`CORS_ORIGIN` en `.env`.

### Detener y reanudar

| Comando                                       | Efecto                                                   |
| --------------------------------------------- | -------------------------------------------------------- |
| `docker compose -p drive-o16-entrega stop`    | Detiene los servicios y conserva los datos.              |
| `docker compose -p drive-o16-entrega start`   | Reanuda los servicios detenidos.                         |
| `docker compose -p drive-o16-entrega down -v` | Elimina contenedores y volúmenes: borra todos los datos. |

Los archivos se conservan entre reinicios: LocalStack los respalda en el volumen `s3_backup` y los
restaura al arrancar. El detalle está en
[operación](docs/operacion-o02.md#persistencia-de-objetos-en-localstack-community).

## Uso

1. Regístrese con «Regístrate aquí». El nombre de usuario tiene de 3 a 32 caracteres, comienza con
   una letra y usa solo letras, números, `_` o `-`. La contraseña tiene entre 15 y 128 caracteres.
2. Cree una carpeta y entre en ella.
3. Arrastre archivos sobre la lista o use «Subir archivos». La bandeja «Cargas» muestra el estado
   de cada archivo y permite cancelarlo mientras se transfiere.
4. Use «Compartir» sobre un archivo o carpeta para dar acceso a otro usuario. Para probarlo,
   registre un segundo usuario en una ventana de incógnito; verá el recurso en «Compartidos
   conmigo».

| Acción                 | Propietario | Edición | Lectura |
| ---------------------- | ----------- | ------- | ------- |
| Ver y descargar        | Sí          | Sí      | Sí      |
| Renombrar y eliminar   | Sí          | Sí      | No      |
| Crear carpetas y subir | Sí          | No      | No      |
| Compartir y revocar    | Sí          | No      | No      |

Límites: 100 MiB por archivo, 10 archivos por lote, 1 GiB por usuario y 10 niveles de carpetas. Se
admiten 26 formatos de imagen, audio, video y documentos; la lista está en
[políticas](docs/politicas.md).

## Pruebas

```sh
npm ci
npm run check
./scripts/test-integration-isolated.sh
./scripts/test-e2e-isolated.sh
npm run test:localstack
```

| Comando                                  | Qué comprueba                                                                      |
| ---------------------------------------- | ---------------------------------------------------------------------------------- |
| `npm run check`                          | Formato, lint, tipos, contratos, límite de líneas por archivo y pruebas de Vitest. |
| `./scripts/test-integration-isolated.sh` | Integración con PostgreSQL y LocalStack reales en contenedores temporales.         |
| `./scripts/test-e2e-isolated.sh`         | Pruebas de extremo a extremo en navegador con Playwright.                          |
| `npm run test:localstack`                | Persistencia de los objetos de S3 tras reinicios de LocalStack.                    |

Los scripts aislados crean y eliminan sus propios contenedores. La suite de navegador usa el puerto
`8080`: ejecútela con la aplicación detenida. GitHub Actions ejecuta estos controles, además de
un escaneo de dependencias e imágenes, en cada pull request.

## Arquitectura

| Servicio     | Tecnología                | Función                                                          |
| ------------ | ------------------------- | ---------------------------------------------------------------- |
| `web`        | NGINX y React 19 con Vite | Entrega la interfaz y reenvía las llamadas a la API.             |
| `api`        | Node.js 24, Fastify 5     | Atiende las solicitudes y recibe los archivos por streaming.     |
| `worker`     | Node.js 24                | Publica las cargas en SQS, las consume y sube los archivos a S3. |
| `postgres`   | PostgreSQL 17             | Usuarios, carpetas, archivos, permisos y estados de carga.       |
| `localstack` | LocalStack Community 4.10 | Emula S3 y SQS, con su cola de mensajes fallidos (DLQ).          |

Solo NGINX publica un puerto, en `127.0.0.1:8080`. Al arrancar, `temp-init`, `migrate` y
`bootstrap` preparan el volumen temporal, la base de datos, el bucket y las colas. El detalle está
en [arquitectura](docs/arquitectura.md).

| Ruta                 | Contenido                                                                |
| -------------------- | ------------------------------------------------------------------------ |
| `apps/web`           | Frontend en React y TypeScript.                                          |
| `apps/server`        | API y trabajador en Fastify y TypeScript, con migraciones de Prisma.     |
| `packages/contracts` | Esquemas compartidos entre web y API; generan la especificación OpenAPI. |
| `infra`              | Dockerfiles, configuración de NGINX y scripts de LocalStack.             |
| `scripts`, `e2e`     | Ejecutores de pruebas aisladas y pruebas de extremo a extremo.           |
| `docs`               | Documentación técnica.                                                   |

## Documentación

- [Índice de documentación](docs/README.md)
- [API](docs/api.md)
- [Seguridad y rendimiento](docs/seguridad-y-rendimiento.md)
- [Validación técnica O16](docs/validacion-o16.md)
