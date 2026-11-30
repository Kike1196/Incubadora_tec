# Documentos y anexos privados

## Uso

En el detalle de un proyecto, **Documentos del proyecto** permite subir PDF,
DOC y DOCX de hasta 5 MB. El propietario, los integrantes y coordinación
pueden subir y descargar documentos del proyecto. Otras cuentas y usuarios
sin sesión no tienen acceso. Los anexos personales del registro mantienen
su acceso restringido al solicitante y coordinación, no a los integrantes.

Cada documento nuevo queda **Pendiente**. Solo coordinación puede aprobarlo
o solicitar correcciones. Solicitar correcciones requiere observaciones.
Al enviar una corrección se crea un documento pendiente; la versión anterior
sigue descargable y conserva su revisión. El historial registra fecha,
responsable, resultado y observaciones.

## Almacenamiento local

Los archivos se guardan en PostgreSQL junto con sus metadatos. No se requieren
cuentas externas ni variables de almacenamiento especiales. Los registros
antiguos que solo conservan metadatos se pueden consultar, pero no descargan un
archivo que no tengan guardado.

Al cambiar modelos, aplicar las migraciones desde la raíz del proyecto con:

```powershell
docker compose exec -T backend alembic upgrade head
```

## Verificación

```powershell
docker compose exec -T backend python -m unittest discover -s tests -v
docker compose exec -T frontend npm run build
docker compose exec -T frontend npm run check:interfaces
```

Las pruebas cubren permisos, límites, archivos inválidos, correcciones,
revisiones y descargas.
