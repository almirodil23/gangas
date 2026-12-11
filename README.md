# Rastreador de gangas

Rastreador de artículos usados con umbrales de precio, revisión de descripción y fotos, y aviso al grupo «gangas» mediante Whapi.Cloud. La primera prueba usa solo Wallapop; Vinted queda desactivado hasta verificarlo. Nunca realiza compras ni contacta con vendedores.

## Estado real

- Whapi aceptó un mensaje de prueba y llegó al grupo.
- Con NordVPN conectado en el servidor, el contenedor consulta las búsquedas y fichas públicas de Wallapop con Chromium visible sobre Xvfb. Sin VPN, el servidor recibe HTTP 403.
- El bot está desplegado en `/opt/gangas-bot`: analiza descripción y fotos con Ollama y envía como máximo un aviso real por ciclo. El 11/12/2026 Whapi aceptó la primera alerta de una Xone:22 por 135 € y el bot la registró en `data/state.json`. El estado de entrega final se consulta en el grupo de WhatsApp. Se han descartado anuncios averiados, accesorios, cajas vacías y parejas de reproductores. La clasificación visual es falible, así que los ejemplos reales se revisan antes de activar alertas.
- La identidad SSH del servidor y una clave exclusiva de despliegue fueron comprobadas. El despliegue se controla con GitHub Actions y la activación de mensajes reales requiere `send_alerts=true`.

## Puesta en marcha

1. Este proyecto vive en `almirodil23/gangas`. Haz cambios en la rama `main` después de pasar las pruebas.
2. Vincula tu WhatsApp a un canal de Whapi.Cloud. Para enviar avisos al grupo «gangas», configura `WHAPI_TO` con el ID completo que devuelve `GET /groups`, terminado en `@g.us`.
3. En **Settings → Secrets and variables → Actions** añade `WHAPI_TOKEN`, `WHAPI_TO` (ID real del grupo terminado en `@g.us`) y `DEPLOY_SSH_KEY` (clave privada dedicada sin contraseña, cuya pública está autorizada en el servidor). La clave pública ED25519 del servidor está fijada en los flujos tras comprobar su huella desde una conexión ya confiable. No subas secretos al repositorio.
4. Conecta NordVPN en el servidor y comprueba `nordvpn status`. El bot usa la red aislada de Docker, que en este servidor sale por la VPN; si la VPN se desconecta, las búsquedas fallarán hasta restablecerla. El flujo de despliegue no cambia la conexión VPN del servidor.
5. El despliegue usa `/opt/gangas-bot`, conserva `data/` y descarga el modelo local `qwen3-vl:2b-instruct` de ~1,9 GB. El servicio Ollama tiene límite de 4 GiB; la inspección por CPU puede tardar.
6. El flujo **Deploy** despliega con avisos reales al modificar su propio archivo. Para una prueba sin envíos, inicia **Actions → Deploy → Run workflow** con `send_alerts` desactivado; para activarlos de nuevo, márcalo. Los cambios ordinarios de código no hacen despliegue automático.

La acción **Prueba Wallapop y Whapi** es manual y envía un único mensaje de prueba, sin tratarlo como anuncio validado. La acción **Diagnóstico servidor y Wallapop** comprueba el acceso desde el servidor sin instalar el bot.

El despliegue actual limita los avisos a uno por ciclo (`ALERT_LIMIT=1`). Los anuncios ya avisados quedan registrados en `data/state.json` para no repetirlos mientras el precio no baje; las búsquedas solapadas se deduplican dentro de cada ciclo.

Para comprobar la primera ejecución en el servidor: `cd /opt/gangas-bot && docker compose logs -f --tail=100 bot`. Ejecuta pruebas locales con `npm test`. No se necesita puerto público ni webhook: Whapi se llama por HTTPS cuando hay un candidato.

## Configuración de búsquedas

Edita `config/items.json`. `maxPrice` es estricto: con `75` solo avisa si el precio anunciado es inferior a 75 €. Hay reglas para mju I y II, DDJ-FLX4, CDJ-350, XDJ-700 y Xone:22/23/24/43/92/96. CDJ-350 y XDJ-700 descartan parejas y lotes. La búsqueda limita el precio en la página y el programa vuelve a comprobar el precio del anuncio. Añadir otros modelos requiere ampliar `candidate()` en `src/rules.js`.

Los enlaces se extraen de los resultados públicos ordenados por novedad después de abrir la portada y se inspeccionan individualmente. La valoración visual solo detecta defectos visibles: jamás confirma obturador, flash, reproducción, audio o funcionamiento eléctrico. Si no hay fotos o el análisis es incierto, el bot no avisa. La descripción sin afirmación de funcionamiento se marca en el aviso. El precio no incluye gastos de envío ni protección al comprador.

Para una prueba sin enviar mensajes, usa `.env.example` como `.env`, deja `DRY_RUN=true` y ejecuta `docker compose up -d --build`. Antes de probar las fotos: `docker compose exec ollama ollama pull qwen3-vl:2b`.
