# Registro y sesiones (O04)

Fecha: 2026-11-19. Alcance: identidad, autenticación y sesiones en `apps/server/src/modules/identity/` y `apps/web/`. Contratos: OpenAPI 3.1.0 y `@drive-clone/contracts` 1.0.0 (O01).

## Endpoints

| Método | Ruta                    | Acceso  | CSRF y Origin | Comportamiento                                                                                                                                                                                                               |
| ------ | ----------------------- | ------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/api/v1/auth/csrf`     | Público | No            | Crea o renueva la sesión previa y devuelve `{ "csrfToken": "<token>" }`. Responde con `Cache-Control: private, no-store`.                                                                                                    |
| `POST` | `/api/v1/auth/register` | Público | Sí            | Crea el usuario y su carpeta raíz en una transacción y regenera la sesión. Devuelve `201` con `{ "user": { "id", "username", "rootId" } }`. Un nombre repetido devuelve `409` (`USERNAME_TAKEN`). Límite: 5 por hora por IP. |
| `POST` | `/api/v1/auth/login`    | Público | Sí            | Verifica la contraseña con Argon2id y regenera la sesión. Devuelve `200` con el usuario. Usuario inexistente y contraseña incorrecta responden igual: `401` (`UNAUTHENTICATED`). Límite: 10 por minuto por IP.               |
| `POST` | `/api/v1/auth/logout`   | Sesión  | Sí            | Destruye la sesión en PostgreSQL y limpia la cookie `drive_session`. Devuelve `204`.                                                                                                                                         |
| `GET`  | `/api/v1/auth/me`       | Sesión  | No            | Devuelve el usuario activo y su raíz. Si la sesión expiró o fue revocada responde `401` (`UNAUTHENTICATED`). Usa `Cache-Control: private, no-store`.                                                                         |

## Nombre de usuario

- Entre 3 y 32 caracteres ASCII, comienza con letra y admite letras, dígitos, `-` y `_`: `^[a-zA-Z][a-zA-Z0-9_-]{2,31}$`.
- Se normaliza con `trim()` y `toLowerCase()` antes de validar unicidad y guardar.
- El índice único `User_username_key` resuelve registros simultáneos. El error `23505` de PostgreSQL se traduce a `409` (`USERNAME_TAKEN`).

## Contraseñas

- Entre 15 y 128 caracteres, medidos sin recortar. Se aceptan espacios y UTF-8; no se exigen símbolos ni mayúsculas.
- Argon2id según RFC 9106: `memoryCost` 19456 KiB, `timeCost` 2 y `parallelism` 1.
- Si el usuario no existe, el login verifica contra un hash fijo para que el tiempo de respuesta no revele qué usuarios existen.

## Sesiones y cookie

- `PgSessionStore` implementa el store de `@fastify/session` v11 sobre la tabla `Session`, con `get`, `set`, `compareAndSet` y `destroy`. `cleanExpired()` elimina sesiones vencidas.
- Expiración absoluta de 8 horas desde `authCreatedAt`; `requireAuth` destruye la sesión vencida y responde `401`.
- Expiración por inactividad de 30 minutos (`sessionIdleTimeout`) con renovación en cada petición (`rolling: true`).
- Registro y login llaman a `request.session.regenerate()` para evitar fijación de sesión.
- Cookie `drive_session`: `HttpOnly`, `SameSite=Lax`, `Path=/api/v1` y `Secure` cuando `COOKIE_SECURE=true`.

## Controles de seguridad

- CSRF: `@fastify/csrf-protection` ligado a la sesión. Toda mutación (`POST`, `PUT`, `PATCH`, `DELETE`) exige `x-csrf-token` válido y un `Origin` incluido en `CORS_ORIGIN`; si no, responde `403` (`CSRF_INVALID`).
- Límite de tasa con `@fastify/rate-limit` en login y registro; al excederlo responde `429` con `Retry-After`.
- Raíz protegida: el registro inserta la carpeta raíz (`isRoot = true`, `parentId = NULL`, `kind = 'FOLDER'`, `status = 'ACTIVE'`). Los triggers `guard_resource_write` y `guard_root_delete`, junto con el servicio, impiden renombrar, eliminar o compartir la raíz (`403`).
- Los logs ocultan `req.headers.cookie`, `req.headers.authorization`, `req.headers["x-csrf-token"]` y `req.body.password` mediante `redact`.

## Frontend

- Formularios navegables con teclado, con `<label htmlFor>` en cada campo.
- Los errores de campo usan `aria-invalid="true"` y `aria-describedby` hacia un mensaje con `role="alert"`; las alertas globales usan `aria-live="polite"`.
- El cliente obtiene el token con `GET /api/v1/auth/csrf`, envía las mutaciones con `x-csrf-token` y `credentials: 'include'`, y renueva el token después de regenerar la sesión.
- `ProtectedRoute` consulta `/api/v1/auth/me`, muestra un indicador con `role="status"` y redirige a `/login` conservando la ruta original.

## Variables de entorno

| Variable         | Uso                                                            | Ejemplo                                                      |
| ---------------- | -------------------------------------------------------------- | ------------------------------------------------------------ |
| `DATABASE_URL`   | Conexión a PostgreSQL 17                                       | `postgres://drive:password@postgres:5432/drive`              |
| `SESSION_SECRET` | Firma de la cookie de sesión, mínimo 32 caracteres             | `replace-with-a-random-secret-string-at-least-32-chars-long` |
| `COOKIE_SECURE`  | `true` con HTTPS; `false` en desarrollo local por HTTP         | `false`                                                      |
| `CORS_ORIGIN`    | Orígenes permitidos para CORS y para la validación de `Origin` | `http://127.0.0.1:8080`                                      |
| `PORT`           | Puerto de la API                                               | `3000`                                                       |
| `LOG_LEVEL`      | Nivel de logs                                                  | `info`                                                       |

## Validación

Los comandos se ejecutan en contenedores del proyecto:

```bash
docker run --rm -v $(pwd):/app -w /app node:24.21.0-bookworm-slim npm run typecheck
docker run --rm -v $(pwd):/app -w /app node:24.21.0-bookworm-slim npm run contracts:check
docker run --rm -v $(pwd):/app -w /app node:24.21.0-bookworm-slim npm run build -w @drive-clone/web

docker run --rm --network drive-clone-dev_internal -v $(pwd):/app -w /app \
  -e DATABASE_URL=postgres://drive:change-this-local-password@postgres:5432/drive \
  -e SESSION_SECRET=dev-session-secret-replace-in-production-min32chars \
  -e CORS_ORIGIN=http://127.0.0.1:8080 \
  node:24.21.0-bookworm-slim npm run check
```

`npm run check` ejecuta formato, lint, tipos, contratos, límite de líneas y la suite de pruebas.
