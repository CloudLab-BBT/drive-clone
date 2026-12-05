# Rendimiento de listado y descarga

`list-download.js` prepara cinco cuentas sintéticas, una carpeta raíz por
cuenta y un archivo de 4096 bytes por usuario. Usa el registro normal, CSRF,
multipart y el flujo SQS → trabajador → S3. Cada cuenta conserva su propia
sesión durante el escenario. Las comprobaciones requieren que el listado
contenga el archivo esperado y que la descarga devuelva los mismos bytes.

Desde la raíz del repositorio:

```sh
E2E_PERFORMANCE=1 ./scripts/test-e2e-isolated.sh
```

El ejecutor instala dependencias y compila en el directorio indicado. Para
conservar las dependencias locales de macOS, ejecutar en una copia de trabajo
sin `node_modules`. El escenario usa la red Docker aislada y el destino fijo
`http://web:8080`, sin publicar puertos. Hace una exploración de 15 segundos y
luego una aceptación de dos minutos, ambas con cinco usuarios virtuales.
Cada iteración lista y descarga una vez y espera 1,35 segundos.

k6 informa las latencias y el porcentaje de errores. La aceptación exige p95
inferior a un segundo para listado y descarga, y cero errores inesperados.
El JSON queda en `reports/o15.*/resumen.json`. Los contenedores, la red y el
volumen se retiran al finalizar. El reporte conserva métricas, sin cookies ni
contraseñas.
