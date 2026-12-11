# Rastreador de gangas

Rastreador de artículos usados con umbrales de precio, revisión de descripción y fotos, y aviso al grupo «gangas» mediante Whapi.Cloud. La primera prueba usa solo Wallapop; Vinted queda desactivado hasta verificarlo. Nunca realiza compras ni contacta con vendedores.

## Estado real

- Whapi aceptó un mensaje de prueba y llegó al grupo.
- Wallapop devuelve HTTP 403 a la búsqueda pública desde GitHub Actions **y** desde el servidor Hetzner. No se han obtenido resultados de búsqueda reales. No actives los avisos hasta contar con una fuente que entregue anuncios.
- La lectura de datos de una página pública de detalle se contrastó con su JSON `__NEXT_DATA__`; falta validar el recorrido completo desde los resultados.
- La identidad SSH del servidor y una clave exclusiva de despliegue fueron comprobadas. La acción de despliegue sigue siendo manual.

## Puesta en marcha

1. Este proyecto vive en `almirodil23/gangas`. Haz cambios en la rama `main` después de pasar las pruebas.
2. Vincula tu WhatsApp a un canal de Whapi.Cloud. Para enviar avisos al grupo «gangas», configura `WHAPI_TO` con el ID completo que devuelve `GET /groups`, terminado en `@g.us`.
3. En **Settings → Secrets and variables → Actions** añade `WHAPI_TOKEN`, `WHAPI_TO` (ID real del grupo terminado en `@g.us`) y `DEPLOY_SSH_KEY` (clave privada dedicada sin contraseña, cuya pública está autorizada en el servidor). La clave pública ED25519 del servidor está fijada en los flujos tras comprobar su huella desde una conexión ya confiable. No subas secretos al repositorio.
4. Comprueba en el servidor que Docker y `docker compose` están disponibles. El despliegue usa `/opt/gangas-bot`, conserva `data/` y descarga un modelo local de ~1,9 GB; comprueba previamente RAM y espacio. El modelo puede tardar en analizar las fotografías usando CPU.
5. Inicia **Actions → Deploy → Run workflow** con `send_alerts` desactivado cuando el acceso a búsquedas esté resuelto. Vuelve a lanzarlo con `send_alerts` activado solo después de comprobar resultados y fotos. No hay despliegue automático al subir cambios.

La acción **Prueba Wallapop y Whapi** es manual y envía un único mensaje de prueba, sin tratarlo como anuncio validado. La acción **Diagnóstico servidor y Wallapop** comprueba el acceso desde el servidor sin instalar el bot.

Para comprobar la primera ejecución en el servidor: `cd /opt/gangas-bot && docker compose logs -f --tail=100 bot`. Ejecuta pruebas locales con `npm test`. No se necesita puerto público ni webhook: Whapi se llama por HTTPS cuando hay un candidato.

## Configuración de búsquedas

Edita `config/items.json`. `maxPrice` es estricto: con `75` solo avisa si el precio anunciado es inferior a 75 €. Hay reglas para mju I y II, DDJ-FLX4, CDJ-350, XDJ-700 y Xone:22/23/24/43/92/96. CDJ-350 y XDJ-700 descartan parejas y lotes. La búsqueda limita el precio en la página y el programa vuelve a comprobar el precio del anuncio. Añadir otros modelos requiere ampliar `candidate()` en `src/rules.js`.

Los enlaces se extraen de los resultados públicos y se inspeccionan individualmente. Los selectores de resultados no han podido validarse por el bloqueo HTTP 403; si cambia la página o se bloquea, se registra el error. La valoración visual solo detecta defectos visibles: jamás confirma obturador, flash, reproducción, audio o funcionamiento eléctrico. Si no hay fotos o el análisis es incierto, el bot no avisa. La descripción sin afirmación de funcionamiento se marca en el aviso. El precio no incluye gastos de envío ni protección al comprador.

Para una prueba sin enviar mensajes, usa `.env.example` como `.env`, deja `DRY_RUN=true` y ejecuta `docker compose up -d --build`. Antes de probar las fotos: `docker compose exec ollama ollama pull qwen3-vl:2b`.
