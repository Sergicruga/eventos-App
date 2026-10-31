# Destacados de GoPlan

Las campañas se configuran en `services/featuredCampaigns.js`. Para añadir otra,
definir identificador, fuente, título, fechas ISO con zona horaria, prioridad y
categoría verificada. Después desplegar el backend. No incluir claves Awin ni
URLs privadas en esta configuración: se conserva la URL afiliada de cada fila.

Primera campaña: Salta Conmigo, del 1 al 30 de noviembre de 2026 (Europe/Madrid).
El 3 % CPA es una comisión interna, no un descuento al usuario. Las fechas de la
campaña se refieren al periodo de promoción/compra, no a las funciones.

La app agrupa las funciones en una tarjeta, abre el detalle habitual y solo
muestra destacados con ubicación conocida, dentro del radio, con fecha vigente
y enlace HTTPS de compra. Revalida la caducidad aunque los datos estén cacheados.
Si el feed no trae el espectáculo o coordenadas, no se inventa una tarjeta.

La primera incorporación requiere desplegar el backend y publicar una nueva
construcción de la app. Las siguientes campañas compatibles solo requieren el
despliegue del backend y la actualización de su caché Awin (por defecto 6 h;
reiniciar el servicio también la vacía).

Pruebas: desde backend, `node --test services/featuredCampaigns.test.js`.
