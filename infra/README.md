# Infraestructura O02

`server.Dockerfile` crea la imagen compartida de API, trabajador y trabajos de inicialización. `web.Dockerfile` compila React y sirve el resultado con NGINX; `nginx.conf` define el proxy y límites de recepción. `localstack/` contiene el entrypoint y los scripts de arranque que recrean bucket y colas y conservan los objetos de LocalStack Community en el volumen `s3_backup`. `compose.yaml` en la raíz une cinco servicios permanentes y tres trabajos puntuales. Las imágenes base están fijadas por versión y digest. Consulte `docs/operacion-o02.md` para arranque y diagnóstico.
