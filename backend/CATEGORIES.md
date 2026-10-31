# Clasificación de eventos externos

El backend clasifica al importar los eventos, con campos separados:
`categoryFromText({ title, genre, subgenre, categories, segment, description })`.

1. Géneros específicos del proveedor (Magia, Pop & Rock, Comedia, etc.).
2. Formatos explícitos del título antes que etiquetas temáticas de agendas
   públicas, que pueden ser contradictorias; después, sus categorías legibles.
3. Tipos del título para refinar segmentos generales y el formato festival.
4. Descripción como último recurso, solo con señales explícitas y no contradictorias.
5. Si no hay evidencia suficiente: Otro. No se adivina por el nombre del artista.

Los recintos, direcciones, precios y destinatarios no participan. Se entienden
etiquetas estructuradas como `agenda:categories/concerts`. Un género opaco como
`8B` no se traduce sin una correspondencia verificada; se intentan las otras
categorías legibles del proveedor.

No se modifica la base de datos, la clasificación manual de eventos locales,
las URL afiliadas, las coordenadas ni las campañas destacadas. Se conservan
los slugs que ya entiende la app instalada. Los musicales generales usan
Arte / Teatro; las campañas pueden precisar Musicales.

Pruebas (desde la raíz):

    node --test backend/services/categoryUtils.test.js backend/services/categoryImporters.test.js backend/services/featuredCampaigns.test.js

Publicación: subir estos cambios y desplegar el backend en Render. El reinicio
vacía las cachés de proveedores. Después actualizar Inicio para solicitar los
eventos otra vez. No hace falta reconstruir Android por estos cambios.

La auditoría de la respuesta pública no recupera todos los metadatos originales
de cada fuente. Los ejemplos y pruebas no garantizan un catálogo 100 % correcto:
para ampliar reglas se necesitan eventos concretos con fuente, ID y categoría
original, especialmente para los que llegan con códigos opacos o sin género.
