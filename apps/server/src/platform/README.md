# Controles HTTP de plataforma

`registerRequestLimits(app, identity, enabled)`, en `request-limits.ts`,
registra el limitador que usan las rutas de identidad y decora
`requireAuth`. El decorador valida la sesión, obtiene el identificador del
usuario y aplica 120 solicitudes por minuto al conjunto de rutas protegidas.
El contador vive en la instancia de la API. La opción `enabled` permite
desactivar el límite en pruebas focalizadas que así lo requieran.

`request-limits.integration.test.ts` usa sesiones PostgreSQL para probar
límite, separación de usuarios y límites de identidad.
`secure-cookie.test.ts` verifica atributos de cookie y cabeceras cuando
la API recibe el protocolo HTTPS del proxy.
