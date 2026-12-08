# Controles de calidad (O03)

## Entorno local

Se requiere Docker y Docker Compose v2; las herramientas Node se ejecutan con
`node:24.21.0-bookworm-slim`. No hace falta Node instalado en el anfitrión.
`npm ci` instala las dependencias fijadas por `package-lock.json`. Los valores
locales de `.env.docker.example` son marcadores, no secretos: use valores
aleatorios solo para entornos persistentes. Las pruebas aisladas usan una clave
efímera y no requieren `.env`, LocalStack ni servicios de desarrollo.

La rama O03 integra O06 desde `main`; `package.json` y `package-lock.json`
incluyen sus dependencias, incluida `@fastify/multipart`. Se validó `npm ci`
desde una instalación limpia en el contenedor Node 24: instaló 451 paquetes
sin errores. npm informó 3 vulnerabilidades altas en la auditoría informativa
de dependencias.

Para instalar y ejecutar los controles de código en el contenedor Node:

```sh
docker run --rm -v "$PWD:/app" -w /app node:24.21.0-bookworm-slim sh -c 'apt-get update -qq && apt-get install -y -qq git && git config --global --add safe.directory /app && npm ci && npm run format:check && npm run lint && npm run typecheck && npm run contracts:check && npm run check:file-lines'
```

`format:check` siempre comprueba los archivos de configuración y documentación
propios de O03, además de los archivos agregados o modificados respecto del
merge-base con `origin/main` (o `BASE_REF`/`HEAD` si no existe esa referencia).
Así no toma como cambios de la PR los archivos de O07 que ya están en `main`.
Valida con `sh -n` todos los scripts de `scripts/` y con Prettier los archivos
compatibles, incluido TOML mediante `prettier-plugin-toml`. Excluye
`package-lock.json` y artefactos generados; cualquier archivo nuevo o modificado
respecto de la base se vuelve a incluir.

| Controles locales                                                                                                                                                                                                                                                                       | GitHub Actions                                                                            |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `format:check`, `lint`, `typecheck`, `contracts:check` y `check:file-lines`, en el contenedor Node 24.                                                                                                                                                                                  | Mismos controles en el job `quality`, sin secretos.                                       |
| `npm run test:coverage` ejecuta pruebas unitarias y escribe cobertura.                                                                                                                                                                                                                  | Job `unit`, sube `reports/` como artefacto.                                               |
| `./scripts/test-integration-isolated.sh` hace `npm ci`, migra PostgreSQL efímero, ejecuta `npm run check` y genera JUnit de integración. El PostgreSQL usa `--tmpfs /var/lib/postgresql/data`; el `trap EXIT` hace `docker rm -fv` y elimina solo su contenedor/red `drive-clone-ci-*`. | Job `integration` ejecuta el mismo flujo aislado y publica sus reportes.                  |
| `npm run build` genera Prisma y construye el frontend; `docker compose build` construye imágenes localmente, sin publicarlas.                                                                                                                                                           | Job `build-and-scan` compila y construye las imágenes, sin publicar ni desplegar.         |
| `npm run audit:dependencies` guarda el resultado JSON de `npm audit`.                                                                                                                                                                                                                   | Job `build-and-scan` audita dependencias, filesystem, imágenes y secretos; sube reportes. |

Para compilación e imágenes locales, exporte placeholders antes de Compose:

```sh
docker run --rm -v "$PWD:/app" -w /app node:24.21.0-bookworm-slim sh -c 'npm ci && npm run build'
export POSTGRES_PASSWORD=local-placeholder-password SESSION_SECRET=local-placeholder-session-secret-at-least-32-chars
docker compose build
```

`docker compose build` solo construye imágenes; no inicia servicios, crea
volúmenes ni publica imágenes. Para ejecutar el aislamiento, el anfitrión sí necesita
Docker, porque el script crea y elimina sus propios recursos nombrados
`drive-clone-ci-*` mediante `trap`.

## Cobertura y seguridad

Vitest usa `@vitest/coverage-v8` y `all: true`, con inclusión explícita de
`apps/server/src`, `apps/web/src` y `packages/contracts/src`; se excluyen pruebas
y código Prisma generado. Los archivos fuente no ejecutados aparecen en el
reporte como no cubiertos. `npm run test:coverage` escribe texto en consola y
formatos HTML, JSON detallado/resumen y LCOV en `reports/coverage/`.

La siguiente línea base se midió con `npm run test:coverage` después de integrar
O06. Vitest tiene `all: true`, así que incluye módulos fuente sin pruebas y
refleja el estado real de cobertura, no solo el código ejecutado.

| Métrica   | Línea base O03 + O06 | Meta de referencia |    Diferencia para alcanzar meta |
| --------- | -------------------: | -----------------: | -------------------------------: |
| Líneas    |               34,47% |                85% | Faltan 50,53 puntos porcentuales |
| Funciones |               39,80% |                85% | Faltan 45,20 puntos porcentuales |
| Ramas     |               29,41% |                80% | Faltan 50,59 puntos porcentuales |

Las tres metas todavía no se alcanzan. Son objetivos de referencia ajustables
si el docente establece una exigencia superior, no umbrales impuestos sobre
módulos futuros aún sin implementar. Las pruebas deben cubrir especialmente
decisiones críticas de permisos, raíz protegida, autenticación y estados
terminales.

Los reportes de auditoría de dependencias, Trivy filesystem e imágenes y
Gitleaks se almacenan bajo `reports/` y se ignoran en Git. `npm run audit:dependencies` conserva todas las severidades en su JSON y falla
ante vulnerabilidades críticas; los hallazgos de otras severidades también
quedan visibles para remediación. Trivy se ejecuta en contenedor, por
ejemplo:

```sh
mkdir -p reports
docker run --rm -v "$PWD:/repo" aquasec/trivy:0.59.1 fs --skip-dirs /repo/reports --format json --output /repo/reports/trivy-filesystem.json /repo
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock -v "$PWD/reports:/reports" aquasec/trivy:0.59.1 image --format json --output /reports/trivy-drive-clone-dev-api.json drive-clone-dev-api
docker run --rm -v "$PWD:/repo" ghcr.io/gitleaks/gitleaks:v8.24.2 detect --config=/repo/.gitleaks.toml --source=/repo --report-format=json --report-path=/repo/reports/gitleaks-history.json --redact
docker run --rm -v "$PWD:/repo" ghcr.io/gitleaks/gitleaks:v8.24.2 detect --source=/repo --no-git --config=/repo/.gitleaks.toml --report-format=json --report-path=/repo/reports/gitleaks-working-tree.json --redact
```

La detección Gitleaks separa historial Git y árbol de trabajo. Su checkout usa
`fetch-depth: 0` para analizar el historial completo; los reportes de ambos
escaneos usan `--redact`. El pipeline fija las acciones externas por SHA
completo de 40 caracteres, limita permisos a `contents: read` y no entrega
secretos a los jobs que ejecutan código de PR.
La allowlist global excluye `.env` local, `reports/`, `node_modules/` y `.git/`.
Las fixtures históricas `generic-api-key` se permiten mediante combinaciones
AND de ruta y commit concretos; para el árbol de trabajo, reglas sin `commits`
acotan las fixtures de archivos, cargas y registro por ruta y estructura del
call site. No se almacenan valores de credenciales ni tokens en `.gitleaks.toml`.

Las excepciones cubren fixtures sintéticas, acotadas por regla y ruta (y por
commit en el historial). La validación redactada en Docker recorrió 28 commits;
ambos escaneos terminaron con cero hallazgos.

## LocalStack en GitHub Actions

El job `localstack-persistence` ejecuta `scripts/test-localstack-persistence.sh`
con la imagen fijada en `compose.yaml`
(`localstack/localstack:4.10.0`, Community, sin token ni secretos). Comprueba
que existan el bucket, la cola y la DLQ, y que un objeto conserve su SHA-256
tras reiniciar LocalStack, recrear el contenedor y cerrarlo de forma abrupta
después del respaldo periódico. También verifica que un objeto eliminado no
reaparezca. Usa un proyecto Compose propio y lo elimina al terminar.

Hasta O15 este job usaba LocalStack Pro 2026.3.0 con el secreto
`LOCALSTACK_AUTH_TOKEN`; la corrida
[45264679049](https://github.com/CloudLab-BBT/drive-clone/actions/runs/45264679049)
registra esa etapa. En O16 se pasó a Community porque el taller exige
LocalStack, no una edición con licencia, y así nadie depende de un token personal.

La limpieza del aislamiento se comprobó localmente en éxito y fallo controlado.
En ambos casos Docker quedó igual: **0 contenedores, 3 redes y 14 volúmenes**
antes y después; no quedaron recursos `drive-clone-ci-*`. El `--tmpfs` evita
crear el volumen anónimo declarado por la imagen PostgreSQL y `docker rm -fv`
elimina cualquier volumen anónimo asociado al contenedor, sin tocar los
recursos `drive-clone-dev_*` ni los de otros proyectos. La corrida exitosa
aplicó las 4 migraciones; el chequeo ejecutó 89 pruebas aprobadas y 7 omitidas,
y la integración 26 aprobadas y 7 omitidas. La prueba de fallo controlado
retornó código 1 y también terminó sin residuos.

## Incorporar nuevas suites

1. Añada pruebas unitarias `*.test.ts` o `*.test.tsx` junto al módulo. Use Vitest
   y dependencias simuladas; la suite unitaria no debe requerir PostgreSQL.
2. Para casos que necesiten PostgreSQL, cree `*.integration.test.ts`. El comando
   `npm run test:integration` los selecciona; el script aislado aplica primero
   migraciones en PostgreSQL temporal y exporta JUnit a `reports/integration/`.
   No conecte estas pruebas a los contenedores o volúmenes de desarrollo.
3. Para contratos, añada pruebas en `packages/contracts/testing/` usando los
   esquemas fuente de `packages/contracts/src`; regenere artefactos con
   `npm run contracts:generate` y valide deriva con `npm run contracts:check`.
4. Mantenga los escenarios críticos de permisos y transiciones/estados, añada
   cualquier fuente nueva al `include` de `vitest.config.ts` y compruebe el
   reporte de cobertura, incluyendo archivos aún no ejecutados.
5. Ejecute formato, lint, tipos, suite pertinente y `npm run check:file-lines`.
   Reportes y fixtures con secretos reales no deben incorporarse al repositorio.
