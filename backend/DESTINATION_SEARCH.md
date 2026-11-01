# Búsqueda por destino y fechas

- Inicio permite elegir una ciudad o municipio de España, fechas opcionales y
  radio de 5 a 100 km. «Cerca de mí» restablece el GPS y los próximos eventos.
- `coords` y `city` siguen siendo la ubicación física. `searchCoords`,
  `searchCity` y `destination` son exclusivamente filtros de descubrimiento;
  no se modifica el perfil ni la ubicación usada al crear eventos.
- Las preferencias se guardan en el dispositivo. Al relanzar la app, una
  selección de fechas ya pasada se descarta, conservando el destino.
- Categorías, contadores y destacados comparten el filtro de fecha/radio.
  Las fechas son inclusivas, y se contemplan eventos de varios días cuando la
  fuente informa su fecha de finalización. Sin ubicación resuelta no se muestran
  ciudades ajenas como si fueran cercanas. Las peticiones antiguas se cancelan.

## Servicio geográfico

CartoCiudad (IGN):
https://www.cartociudad.es/web/portal/directorio-de-servicios/geoprocesamiento
Condiciones y atribución:
https://www.cartociudad.es/web/portal/faq

Se busca solo al pulsar Buscar. `/locations/search?q=…` devuelve candidatos
municipio/población; `/locations/resolve?id=…&type=…` obtiene el punto de la
opción seleccionada. Nunca se usan los 0,0 provisionales de `candidates`.
Se mantienen la atribución CC BY 4.0 en el selector, una caché acotada de 24 h,
deduplicación de consultas concurrentes, timeout y límite de peticiones.
El servidor permite cambiar de instancia compatible con `DESTINATION_GEOCODER_URL`;
no es obligatorio configurar ninguna variable nueva para CartoCiudad.

## Catálogo y publicación

`GET /events` acepta `startDate` y `endDate` (YYYY-MM-DD), ambos o ninguno.
Ticketmaster recibe el intervalo local de inicio/fin y lo incluye en la clave
de caché. Entradas.com filtra sus fechas antes del límite de resultados.
Las agendas públicas mantienen sus límites de catálogo: seleccionar fechas
no garantiza encontrar toda la oferta, ni que todos los proveedores publiquen
con la misma antelación. Si no hay datos se indica que no hay eventos para esos
filtros, no que no existan actividades en el destino.

Hace falta desplegar el backend y después publicar una nueva construcción de
la app. No hay migraciones de base de datos ni dependencias nuevas. El código
de versión de EAS se incrementa con el perfil production ya configurado.

Pruebas:

    node --test backend/services/destinationSearch.test.js

Comprobación manual en Android: denegar GPS y buscar Málaga; escoger una semana
futura; entrar en categorías y comprobar las fechas; cambiar radio; cancelar
una edición sin cambiar filtros; volver a Cerca de mí; reiniciar y comprobar
persistencia. Revisar teclado, selector de fechas y botones con la navegación
de Android visible. La exportación no sustituye esta prueba en un móvil real.
