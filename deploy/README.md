# Despliegues desde el mismo repositorio

El repositorio contiene dos aplicaciones React independientes y comparte las mismas funciones de Netlify:

- `APP_TARGET=hotel`: panel operativo del hotel. Es el valor predeterminado.
- `APP_TARGET=admin`: panel administrativo de la plataforma SaaS.

Para crear dos sitios en Netlify, conecte ambos al mismo repositorio y configure una variable distinta `APP_TARGET` en cada sitio. El comando de construcción siempre es `npm run build` y el directorio publicado es `dist`.

Las tareas programadas se dejaron fuera del archivo principal. Antes de habilitarlas, configure `CRON_SECRET` y defina un mecanismo de invocación autenticado para los endpoints `/api/cronBlockReservations` y `/api/cronUnblockReservations`.
