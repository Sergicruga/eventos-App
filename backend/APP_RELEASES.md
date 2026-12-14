# Avisos de actualización de GoPlan

## Android con GoPlanUpdates

Las nuevas compilaciones usan Google Play directamente, sin consultar Render.
Publica un AAB con código superior. Play decide la disponibilidad para cada cuenta.
El aviso flexible se ofrece una vez por versión cada 24 horas. Si se descarga,
se ofrece reiniciar al terminar o al volver a la app. Probar desde Google Play
con dos compilaciones sucesivas en pruebas internas, no en Expo Go.

## Solo para clientes anteriores sin GoPlanUpdates

La app compara `expo-application.nativeBuildVersion`, el código real de la
compilación instalada, con el código anunciado por Render. No usa el 206 fijo
de `app.json`. EAS tiene `appVersionSource: remote` y `autoIncrement: true`:
el número válido está en la construcción EAS y en el AAB de Google Play.
El nombre visible puede seguir siendo 1.0.8 aunque la compilación sea distinta.

El aviso funciona al arrancar y al volver al primer plano (comprobaciones
correctas separadas por al menos cinco minutos). Si una consulta falla se
permite reintentar tras 30 segundos al volver al primer plano. Un fallo de
consulta no bloquea por sí solo el uso de la app. Un aviso opcional ya mostrado no se repite para esa
compilación durante la sesión ni durante 24 horas en próximos arranques.
Un nuevo código publicado se evalúa de nuevo.

El botón abre Google Play, con enlace web de respaldo. No instala actualizaciones
silenciosamente ni publica builds. En Perfil, al final de tu propia página,
se muestra la versión y compilación realmente instaladas. Expo Go, desarrollo,
web e iOS no se comparan con la publicación Android.

## Primera publicación de esta corrección y del buscador de destinos

1. Subir los cambios y desplegar el backend. Sin configuración explícita el
   aviso está desactivado; no se presupone que la versión 206 sea la última.
2. Crear un nuevo AAB con el perfil production y anotar su versionCode real.
   La dependencia `expo-application` debe incluirse en esa nueva construcción.
3. Publicar el AAB en producción y confirmar que está disponible para las
   cuentas/dispositivos a los que se anunciará. No activar el aviso mientras
   está construyéndose, en revisión, solo en pruebas o en un despliegue parcial.
4. En Render → servicio eventos-App → Environment, establecer:

       ANDROID_LATEST_VERSION_CODE = código real del AAB PUBLICADO
       ANDROID_RELEASE_PUBLISHED = true
       ANDROID_MIN_VERSION_CODE = 0

   No copiar literalmente «código real del AAB PUBLICADO»: sustituirlo por el
   número que muestra Play Console. `ANDROID_LATEST_VERSION` es opcional y
   contiene el nombre visible, no el código numérico.
5. Guardar y desplegar Render. El endpoint público `/app-version?platform=android`
   debe responder `available: true` y el código correcto. En una instalación
   anterior se verá el aviso; en esa misma compilación o una superior, no.

Estos valores son una declaración del administrador: el servidor no consulta
automáticamente la disponibilidad de Google Play para cada cuenta, país,
canal o dispositivo. El flag publicado evita anunciar por defecto una simple
construcción, pero hay que verificar la disponibilidad real antes de activarlo.

## Publicaciones siguientes

Mantener anunciado el código de la versión actualmente disponible durante la
construcción y revisión de la siguiente. Cambiar `ANDROID_LATEST_VERSION_CODE`
solo cuando la siguiente esté publicada. Los cambios de estas variables no
requieren otra construcción de Android.

Para retirar el aviso: `ANDROID_RELEASE_PUBLISHED=false`. Se devuelve código 0
también para clientes antiguos. Los alias históricos `LATEST_VERSION_CODE` y
`MIN_VERSION_CODE` se aceptan, pero se recomienda usar los nombres ANDROID_*.

Dejar el mínimo en 0 salvo que haya una incompatibilidad real. Un mínimo mayor
que el código publicado se ignora. Un mínimo válido puede requerir actualizar:
se muestra una pantalla no cancelable con un botón para volver a consultar la
política, que permite retirar el requisito desde Render sin otro build.

## Verificación

    node --test backend/services/appUpdates.test.js

Probar en Android real: compilación antigua frente a una publicada más nueva,
compilación igual, sin conexión al arrancar, regreso desde Google Play y error
al abrir la tienda. La exportación JavaScript no sustituye esa prueba nativa.

Referencias: https://docs.expo.dev/build-reference/app-versions/
y https://docs.expo.dev/versions/latest/sdk/application/
