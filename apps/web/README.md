# Web O02

`src/main.tsx` monta una pantalla inicial React. No ofrece todavía autenticación ni carga de archivos. Vite compila los archivos estáticos para NGINX; `infra/nginx.conf` reenvía `/api/` al servicio interno.

## Creación y navegación de carpetas

- `DashboardPage` arma la cabecera, la barra lateral y las pestañas Mis archivos,
  Compartidos conmigo y Cuenta. Mantiene la cola de cargas y la envía a la carpeta
  abierta en Mis archivos.
- `FileList({ rootId, title, manageFolders, reload, onLocation, onDropFiles })`
  mantiene la ruta visitada a partir de los resultados autorizados y ofrece retorno
  a la raíz. En la unidad propia muestra la creación de carpetas, informa la
  ubicación actual y recibe archivos arrastrados sobre la tabla.
- `useFilePage(endpoint)` consulta y pagina la ubicación. Devuelve los datos y
  acciones de actualización y paginación, y descarta respuestas de vistas anteriores.
- `FolderForm({ parentId, onCreated })` envía el nombre a la API con sesión y CSRF.
  Notifica el éxito para refrescar el listado y muestra el mensaje de error de la API.
- `UploadButton` y `DropZone` entregan la selección o el arrastre de archivos.
  `UploadTray` muestra el estado de cada carga, su progreso y la cancelación.
  El progreso se mantiene al cambiar de carpeta o de pestaña.
- `download(file)` recibe el identificador y nombre de un archivo y solicita la
  descarga con la sesión vigente.
- `folder-navigation.test.tsx` y `DashboardPage.test.tsx` comprueban navegación,
  creación, pestañas y destino de la carga con respuestas simuladas.
  `UploadControls.test.tsx` cubre el selector, el arrastre y la bandeja.

## Compartición de recursos

- `ShareAction({ resource })` abre el diálogo de concesiones para el recurso
  propio identificado por su ID y nombre. Usa el foco y cierre del diálogo
  nativo y devuelve el foco al botón al cerrar.
- `useShares(resourceId)` obtiene las concesiones directas y devuelve los
  estados del panel y las acciones de guardar, revocar y paginar. Usa el
  cliente HTTP con sesión y CSRF. Informa si queda un permiso heredado.
- `ShareAction.test.tsx` verifica la apertura por teclado, el cambio de
  permiso y el aviso al revocar una concesión con acceso heredado.

## Edición y eliminación

- `ResourceRow` muestra un recurso del listado y conecta sus acciones de
  navegación, descarga, compartición y edición.
- `ResourceEditActions` recibe el recurso y callbacks para actualizar el
  listado y seguir el borrado. Presenta las acciones con permiso OWNER o EDIT.
- `EditDialog` valida el flujo de confirmación, informa del impacto visible
  y envía el renombrado o borrado a la API. Muestra errores del servidor.
- `DeletionNotice` recibe el trabajo aceptado y el nombre visible del recurso.
  Consulta el progreso hasta confirmar la limpieza o detectar un fallo.
- `ResourceEditActions.test.tsx` comprueba el aviso al editor y que la solicitud
  de eliminación solo se envía tras confirmar.
