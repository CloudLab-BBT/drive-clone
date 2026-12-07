# Guion de demostración O16

Preparación: registre las tres cuentas sintéticas y abra una sesión de
navegador limpia. Duración objetivo: 10–12 minutos.

## Cuentas

| Cuenta             | Uso en la demostración                                            |
| ------------------ | ----------------------------------------------------------------- |
| `demo_propietario` | Crea carpetas, carga, comparte y revoca.                          |
| `demo_receptor`    | Valida permisos READ y EDIT sobre recursos ajenos.                |
| `demo_tercero`     | Confirma que un recurso ajeno no listado queda protegido con 404. |

## Secuencia

1. **Login y carpeta (1 min).** Inicie sesión como `demo_propietario` y cree
   una carpeta visible, por ejemplo `Ensayo O16`.
2. **Formatos y carga (2 min).** Abra la carpeta. Pruebe un formato no válido
   y confirme que se rechace. Seleccione varios archivos válidos con formatos
   distintos. Use drag & drop, observe el progreso agrupado y espere estados
   disponibles. Inicie una carga adicional y pulse cancelar; confirme su estado
   cancelado y que no aparezca como archivo disponible.
3. **Descarga completa (1 min).** Elija un archivo disponible, descargue el
   contenido íntegro y compare su nombre y SHA-256 con el original.
4. **Permiso READ (2 min).** Compartir el archivo o carpeta con
   `demo_receptor` usando permiso `READ`. Abra sesión como receptor y confirme
   lectura y descarga; confirme que renombrar, eliminar y crear entradas están
   bloqueados.
5. **Permiso EDIT (2 min).** Como propietario, cambie la concesión a `EDIT`.
   Como receptor, renombre y elimine un archivo propio del contenido compartido
   si la interfaz lo permite; confirme que no puede subir archivos ni crear
   carpetas dentro de la carpeta ajena.
6. **Revocación y tercero (2 min).** Como propietario, revoque el acceso.
   Abra como receptor y muestre que el recurso compartido ya no aparece.
   Entre con `demo_tercero`, liste recursos ajenos e intente abrir el recurso
   por URL o acción disponible; confirme rechazo `404`.
7. **Cierre (1 min).** Regrese a `demo_propietario`. Abra la carpeta creada,
   confirme el diálogo de borrado recursivo, acepte y verifique que carpeta y
   contenido desaparecen.

## Reparto real del equipo

- **Tomás Guerra (`fearfulword`):** O03 para CI y controles de calidad; O04
  para registro, sesiones PostgreSQL, Argon2id, CSRF y raíz protegida; O09 para
  carga múltiple, validación de 26 formatos, drag & drop y polling; O14 para
  pruebas E2E con Playwright; y O16 para consolidación de entrega.
- **Bastián Salinas (`ksmkk`):** O02 para Docker Compose, migraciones,
  bootstrap S3/SQS/DLQ y health checks; O06 para primera carga por cola y
  worker; O10 para cancelación; y O13 para recuperación, DLQ y duplicados.
- **Cuello (`Cuello`):** O01 para contratos TypeBox/OpenAPI v1 y políticas;
  O05 para autorización común READ/EDIT y herencia; O08 para creación y
  navegación de carpetas; O11 para compartición y revocación por username;
  O12 para renombrado y borrado recursivo; y O15 para seguridad HTTP y k6.

Las áreas se conectan en el orden contratos y autorización, identidad y
árbol, cargas y cola, compartición y edición, recuperación, calidad y ensayo.

## Evidencia de apoyo

Cualquier captura o grabación previa debe llevar rotulado:
_«Evidencia previa de ensayo — No sustituye ejecución en vivo»_. Mantenga
evidencias previas separadas de los registros actuales y no las presente como
una prueba independiente.
