# Compatibilidad del despliegue AWS

Revisión realizada el 13 de octubre de 2026 para publicar la auditoría de formularios.

## Proyecto revisado

Este repositorio sirve HTML/JavaScript desde Express y utiliza `mysql2` y migraciones MySQL. Las verificaciones integrales utilizan MySQL aislado.

## Entorno existente

La pila `incubadora-application`, en `us-east-1`, publica un servicio ECS Express Gateway con HTTPS. Su imagen anterior utiliza un comando de migración Python y una base RDS PostgreSQL 15.19. La página publicada carga una aplicación React compilada. Esta configuración no corresponde al stack de este repositorio.

## Decisión pendiente

No se ha sustituido la imagen del servicio ni ejecutado SQL sobre RDS. Las migraciones MySQL del repositorio no son compatibles con PostgreSQL. Antes de desplegar, debe identificarse otro entorno compatible o acordarse un servicio separado con MySQL y el origen de sus datos. No debe reemplazarse el portal existente ni convertirse su base de datos como parte de una actualización ordinaria.

La rama de publicación es `fix/auditoria-formularios-seguridad`. Los detalles de los cambios y sus pruebas están en `AUDITORIA_FORMULARIOS.md`.
