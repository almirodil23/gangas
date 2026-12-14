# Rastreador de gangas

Rastreador de artículos usados con umbrales de precio, revisión de descripción y fotos, y aviso al grupo «gangas» mediante Whapi.Cloud. Wallapop y Vinted se han probado desde el servidor; eBay se consulta mediante Browse API, cuya integración todavía necesita una prueba con las claves del usuario. La web de eBay devuelve HTTP 403 desde el servidor. Nunca realiza compras ni contacta con vendedores.

## Estado real

- Whapi aceptó un mensaje de prueba y llegó al grupo.
- Con NordVPN conectado en el servidor, el contenedor consulta las búsquedas y fichas públicas de Wallapop con Chromium visible sobre Xvfb. Sin VPN, el servidor recibe HTTP 403.
- El bot está **pausado** en `/opt/gangas-bot`; `bot` y el antiguo `ollama` están detenidos y no hay búsquedas periódicas ni envíos activos. La próxima versión revisará las fotos con GPT-6 Luna mediante API y enviará como máximo un aviso real por ciclo. El 11/12/2026 Whapi aceptó la primera alerta de una Xone:22 por 135 € y el bot la registró en `data/state.json`. El estado de entrega final se consulta en el grupo de WhatsApp. Se han descartado anuncios averiados, accesorios, cajas vacías y parejas de reproductores. La clasificación visual es falible, así que los ejemplos reales se revisan antes de activar alertas.
- El barrido único de Vinted del 14/12/2026 revisó 134 fichas nuevas y omitió 45 ya vistas. Las búsquedas de eBay devolvieron HTTP 403 en todos los modelos. Una foto de Vinted se procesó con Ollama; el modelo confundió un recambio con la cámara y se añadió una regla para descartar explicaciones que mencionen accesorios.
- El barrido único con avisos reales del 14/12/2026 revisó 576 fichas nuevas y omitió 1324 ya vistas. Whapi aceptó 7 avisos de eBay, de los que al menos 5 eran falsos positivos (recambios y cámaras averiadas). Se añadieron exclusiones deterministas por condición eBay `7000` (para piezas), términos de avería en alemán y títulos de recambios. Los avisos ya enviados permanecen registrados y no se reenvían. El bot quedó detenido y la acción de barrido real volvió a ser exclusivamente manual.
- La identidad SSH del servidor y una clave exclusiva de despliegue fueron comprobadas. El despliegue se controla con GitHub Actions y la activación de mensajes reales requiere `send_alerts=true`.

## Puesta en marcha

1. Este proyecto vive en `almirodil23/gangas`. Haz cambios en la rama `main` después de pasar las pruebas.
2. Vincula tu WhatsApp a un canal de Whapi.Cloud. Para enviar avisos al grupo «gangas», configura `WHAPI_TO` con el ID completo que devuelve `GET /groups`, terminado en `@g.us`.
3. En **Settings → Secrets and variables → Actions** añade `WHAPI_TOKEN`, `WHAPI_TO` (ID real del grupo terminado en `@g.us`), `OPENAI_API_KEY`, `EBAY_CLIENT_ID` (Production App ID de eBay), `EBAY_CLIENT_SECRET` (Production Cert ID de eBay) y `DEPLOY_SSH_KEY`. La clave pública ED25519 del servidor está fijada en los flujos tras comprobar su huella desde una conexión ya confiable. No subas secretos al repositorio.
4. Conecta NordVPN en el servidor y comprueba `nordvpn status`. El bot usa la red aislada de Docker, que en este servidor sale por la VPN; si la VPN se desconecta, las búsquedas fallarán hasta restablecerla. El flujo de despliegue no cambia la conexión VPN del servidor.
5. El despliegue usa `/opt/gangas-bot`, conserva `data/` y llama a GPT-6 Luna solo para los candidatos que superan los filtros de precio, modelo y texto. No levanta Ollama. Los errores de API o de descarga de imágenes quedan pendientes de un intento posterior.
6. El flujo **Deploy** es solo manual. Su configuración incluye Wallapop, Vinted y eBay por API. Para una prueba sin envíos, inicia **Actions → Deploy → Run workflow** con `send_alerts` desactivado; este despliegue sí deja el rastreo periódico activo. Para activar avisos periódicos, márcalo. **Pausar rastreador** detiene `bot`. Los cambios ordinarios de código no arrancan el bot. **Prueba única eBay API** consulta los ocho mercados europeos con precios en EUR desde GitHub Actions, sin desplegar ni enviar WhatsApp.

La acción **Prueba Wallapop y Whapi** es manual y envía un único mensaje de prueba, sin tratarlo como anuncio validado. La acción **Diagnóstico servidor y Wallapop** comprueba el acceso desde el servidor sin instalar el bot.

El despliegue actual limita los avisos a uno por ciclo (`ALERT_LIMIT=1`). Cada anuncio revisado, incluso si es descartado, queda registrado por plataforma e ID en `data/state.json`. Las búsquedas siguientes omiten su ficha. Los avisos que fallen quedan pendientes para reintentar el envío sin revisar de nuevo las fotos. `DRY_RUN=true` también guarda las revisiones, pero no envía mensajes.

Para comprobar la primera ejecución en el servidor: `cd /opt/gangas-bot && docker compose logs -f --tail=100 bot`. Ejecuta pruebas locales con `npm test`. No se necesita puerto público ni webhook: Whapi se llama por HTTPS cuando hay un candidato.

## Configuración de búsquedas

Edita `config/items.json`. `maxPrice` es estricto: con `75` solo avisa si el precio anunciado es inferior a 75 €. Hay reglas para mju I y II, DDJ-FLX4, CDJ-350, XDJ-700 y Xone:22/23/24/43/92/96. CDJ-350 y XDJ-700 descartan parejas y lotes. La búsqueda limita el precio en la página y el programa vuelve a comprobar el precio del anuncio. Añadir otros modelos requiere ampliar `candidate()` en `src/rules.js`.

Los enlaces se extraen de los resultados públicos ordenados por novedad y se inspeccionan individualmente. La valoración visual solo detecta defectos visibles: jamás confirma obturador, flash, reproducción, audio o funcionamiento eléctrico. Si no hay fotos o el análisis es incierto, el bot no avisa. La descripción sin afirmación de funcionamiento se marca en el aviso. El precio no incluye gastos de envío ni protección al comprador.

Para una prueba única sin enviar mensajes ni dejar el bot activo, ejecuta el flujo **Prueba única de mercados**. Usa `ONCE=true` y `DRY_RUN=true` y conserva el registro de revisiones; las llamadas visuales a la API pueden generar costes. Vinted devuelve fichas públicas con precio EUR y fotos. eBay consulta ES, DE, FR, IT, NL, BE, IE y AT cada dos horas, ordenados por novedad, precio en EUR y envío disponible a España. Recupera detalles solo de títulos plausibles y reutiliza el identificador de anuncio entre países para omitir fichas revisadas. Reino Unido, Suiza y Polonia quedan fuera por usar otra moneda; el precio no incluye gastos de envío. La prueba de eBay mediante GitHub Actions verifica el acceso a la API desde el runner; antes de activar el bot conviene probar también la salida del servidor a `api.ebay.com`.
