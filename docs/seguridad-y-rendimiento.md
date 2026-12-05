# O15 — Seguridad y rendimiento básico

## Alcance de la comprobación

Rama `test/o15-security-performance` sobre `6ed4929`. Las operaciones se
verificaron con cuentas y archivos sintéticos en PostgreSQL y LocalStack
aislados. El recorrido de navegador utiliza la suite O14. Los límites HTTP
están en la memoria de una sola instancia.

| Control                                             | Evidencia y resultado                                                                                                                                                                                                                                         |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Acceso a archivos, carpetas, compartidos y borrados | Pruebas de `files`, `sharing` y `deletions`. Se comprueba acceso del propietario/receptor y rechazo para terceros.                                                                                                                                            |
| Consulta de cargas activas                          | `upload-limits.integration.test.ts` y `e2e/uploads.spec.ts`. Aislamiento por usuario, filtro de estados y frecuencia de consulta.                                                                                                                             |
| Identidad y sesiones                                | Suites de `identity` en `npm run check`. Username ASCII de 3–32 caracteres, contraseña de 15–128, Argon2id, regeneración, logout, expiración de 8 h e inactividad de 30 min.                                                                                  |
| Cookies y origen                                    | Prueba de cabeceras y solicitud HTTPS real a un proxy de prueba con certificado local. HTTP 200 con Secure, HttpOnly, SameSite=Lax y HSTS. Las pruebas de identidad verifican CSRF y origen de mutaciones.                                                    |
| Límites HTTP                                        | `request-limits.integration.test.ts`. Login 10/min/IP, registro 5/h/IP y rutas protegidas 120/min/usuario.                                                                                                                                                    |
| Carga                                               | `upload-limits.integration.test.ts`, `zip-rejection.integration.test.ts` y reglas comunes de nombres. Se comprobaron límite de bytes, número de reservas y cuota concurrente. Se verificó la cancelación por timeout de recepción y la limpieza del temporal. |
| Puertos y privilegios                               | Compose publica solo NGINX en `127.0.0.1:8080`. El escenario de rendimiento no publica puertos. API y web declaran usuarios sin privilegios en sus Dockerfiles. `temp-init` usa root para preparar el volumen y termina.                                      |

## Hallazgos y tratamiento

| Hallazgo                                                 | Comprobación e impacto                                                                                                                                                                 | Tratamiento                                                                                                                                                                                                                     |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Faltaba un contador común en rutas autenticadas          | La configuración anterior limitaba registro, login y el sondeo de cargas. Una cuenta podía seguir enviando solicitudes al resto de la API sin el presupuesto acordado.                 | Se añadió el límite por identidad después de comprobar la sesión, con una prueba de dos rutas y dos cuentas.                                                                                                                    |
| El proxy reenviaba la cadena de IP recibida              | La dirección usada para limitar registro y login debe proceder del proxy de entrada.                                                                                                   | NGINX fija la dirección del cliente y el protocolo que recibe. La API confía en un salto y queda en la red del servicio. La terminación TLS externa debe preservar esta frontera mediante una configuración de proxy explícita. |
| Faltaban las cabeceras de protección acordadas en la API | Las cabeceras de sesión y transporte se revisaron a través de HTTPS local.                                                                                                             | Se habilitó Helmet y se comprueban HSTS en modo seguro y `nosniff`.                                                                                                                                                             |
| `npm audit` registró tres entradas altas y una baja      | Las tres altas pertenecen a la misma dependencia transitiva `effect` de la herramienta Prisma de configuración/migración. La baja afecta a `minimatch` usado por el análisis estático. | Se fijó minimatch 11.0.10. Prisma 7.10.1 sigue fijando effect 3.20.0 y el cambio automático de npm propone otra versión mayor. Se documentó el riesgo residual de la herramienta de migración.                                  |

La validación de archivos comprueba tamaño y formatos. No realiza análisis
antimalware. El modo TLS se comprobó en un proxy local de prueba. La
configuración de terminación TLS del entorno final se verifica al desplegar.

## Rendimiento reproducible

```sh
E2E_PERFORMANCE=1 ./scripts/test-e2e-isolated.sh
```

El escenario prepara los archivos mediante la API, la cola, el trabajador y S3.
La exploración dura 15 segundos. La aceptación dura dos minutos con cinco
usuarios virtuales, un listado y una descarga de 4096 bytes por iteración y
una pausa de 1,35 segundos. Los objetivos son p95 inferior a un segundo y
cero errores inesperados.

### Resultado k6

Docker Desktop 29.5.3 sobre macOS y ARM64, seis CPU asignadas y 7,75 GiB de
memoria en la máquina Docker. Se usaron PostgreSQL 17.7, LocalStack Community
4.10 con S3/SQS, NGINX 1.29.4 y k6 1.4.0 en una red efímera. El informe no se
extrapola a transferencias grandes, cargas de escritura sostenida ni a varias
instancias de API. La medición se realizó antes de actualizar los paquetes
de las imágenes finales. Después de actualizar se repitieron las pruebas
E2E y el escaneo de imágenes.

| Fase              | Solicitudes medidas | p95 HTTP | p95 listado | p95 descarga | Errores inesperados  |
| ----------------- | ------------------- | -------- | ----------- | ------------ | -------------------- |
| Exploración, 15 s | 110                 | 37,00 ms | —           | —            | 0                    |
| Aceptación, 2 min | 880                 | 22,02 ms | 19,69 ms    | 26,48 ms     | 0 de 440 iteraciones |

La primera medición falló con 80,18 % de iteraciones inesperadas en aceptación.
Una repetición diagnóstica confirmó HTTP 401. Las cuentas de preparación
compartían el almacén de cookies al regenerarse las sesiones. Se asignó un
almacén separado a cada cuenta y se repitió el escenario completo. Los umbrales
se cumplieron en la repetición y quedaron cero recursos Docker del escenario.

## Evidencia y límites de la validación

- `npm run check` pasó con 133 pruebas aprobadas y 57 omitidas según sus
  condiciones de integración. El build pasó con advertencias de dependencias.
- Las cinco pruebas nuevas pasaron. La pasada focalizada con
  `RUN_FILES_INTEGRATION=true RUN_UPLOAD_INTEGRATION=true RUN_DELETION_INTEGRATION=true`
  incluyó 15 pruebas de archivos, compartición, borrado, cancelación, límites y
  rechazo de formatos. Las seis pruebas de O14 pasaron sin omisiones.
- Gitleaks 8.24.2 registró cero hallazgos en historial, árbol de trabajo y
  la copia de logs y reportes de la ejecución. Playwright aprobó sin generar
  trazas de fallo. Los temporales de autenticación quedan en el contenedor de
  pruebas. Una traza de fallo puede contener datos de las sesiones sintéticas
  y debe tratarse como evidencia de acceso restringido.
- La prueba HTTPS comprueba la emisión y cabeceras de sesión.
  `receive-timeout.test.ts` avanza el reloj hasta 599.999 y 600.000 ms.
  Verifica que el flujo sigue abierto justo antes del límite, se interrumpe
  al alcanzarlo y elimina el temporal real. El TLS de entrega queda fuera
  del entorno local.
- Tras fijar `minimatch` en 11.0.10, `npm audit --audit-level=critical --json`
  registró cero entradas críticas, tres altas y cero bajas. Las tres altas
  corresponden al mismo aviso de `effect` en la dependencia de configuración
  de Prisma. [Aviso de Effect](https://github.com/advisories/GHSA-7589-6fvf-x4pw)
  [Aviso corregido de minimatch](https://github.com/advisories/GHSA-3924-r96c-gp9w)

### Imágenes

Trivy 0.59.1, con base de vulnerabilidades descargada para esta revisión.
Se construyeron las imágenes de API y web desde sus Dockerfiles y se
confirmaron los usuarios `node` y `nginx` respectivamente en Linux ARM64.

| Imagen                    | Críticas / altas | Aplicabilidad y tratamiento                                                                                                                                                                                                                                                                                    |
| ------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API y trabajador          | 1 / 49           | Después de actualizar Perl y zlib dentro de Debian 12, bajó de 4 a 1 críticas. El aviso restante de MiniZip no corresponde a un binario instalado en esta imagen. Se comprobó con dpkg y con el rastreador Debian.                                                                                             |
| Web                       | 0 / 68           | La actualización de Brotli y OpenSSL dentro de Alpine quitó las tres entradas críticas registradas antes. El contenedor parcheado pasó nginx -t.                                                                                                                                                               |
| PostgreSQL 17.7           | 20 / 166         | La imagen tiene dependencias de TLS, librerías de sistema y herramientas auxiliares entre sus hallazgos. PostgreSQL queda en la red interna; se mantiene pendiente validar sustitutos compatibles y reevaluar TLS y extensiones de la imagen.                                                                  |
| LocalStack Community 4.10 | 28 / 477         | Incluye bibliotecas del sistema y componentes Java/Python de diagnóstico y emulación. En pruebas se habilitaron S3 y SQS en una red aislada. Los resultados se refieren a Community.                                                                                                                           |
| LocalStack Pro 2026.3.0   | 32 / 696         | Se escaneó el digest de Compose. Las entradas críticas incluyen bibliotecas del sistema, componentes Java/Python y herramientas auxiliares. El servicio permanece interno. Queda pendiente reevaluar los componentes que carga el perfil S3/SQS y validar una imagen parcheada. El escenario k6 usó Community. |

Para repetir el escaneo de una imagen local, ejecutar
`trivy image --scanners vuln --format json --output informe.json <imagen>`.
Los conteos son entradas por paquete y componente. Se mantuvieron los
digests acordados y se aplicaron parches compatibles a las imágenes que
construye el repositorio. La imagen API contiene `perl-base`
`5.36.0-7+deb12u4` y `zlib1g` `1:1.2.13.dfsg-1+deb12u1`. No contiene
`libminizip1` ni `minizip`. Los seis recorridos O14 volvieron a pasar en
Docker después del ajuste de dependencias. [Rastreador Debian de MiniZip](https://security-tracker.debian.org/tracker/CVE-2023-45853)

Los avisos de PostgreSQL y LocalStack se mantienen como riesgo residual de
las imágenes de terceros. Se conservaron dentro de la red interna, con
acceso de aplicación acotado a S3, SQS y PostgreSQL. Los informes identifican
paquetes y versiones corregidas para una reevaluación al actualizar los
digests. No se ejercitaron módulos de emulación ajenos a S3 y SQS.
