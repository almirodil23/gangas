# Rastreador de gangas

Rastreador de artículos usados con umbrales de precio, revisión de descripción y fotos, y aviso al grupo «gangas» mediante WAHA Core autohospedado. Vinted devuelve resultados desde el servidor y eBay se consulta mediante Browse API de producción. Wallapop requiere una sesión de navegador accesible desde el servidor. Nunca realiza compras ni contacta con vendedores.

## Estado real

- Whapi aceptó un mensaje de prueba y llegó al grupo antes de la migración. WAHA aún requiere vincular la sesión y comprobar el envío.
- El 14/12/2026 Wallapop devolvía una página de error HTTP 200 sin anuncios en los nodos NordVPN `es305` y `es312`. Al conectar con `es342`, tanto Chrome del servidor como Chromium del contenedor volvieron a mostrar resultados; una búsqueda de Olympus mju II devolvió 52 enlaces en la página y el scraper recuperó sus primeros 20. Si la VPN cambia de nodo, revisa los contadores de Wallapop: cero resultados pueden indicar bloqueo, no ausencia de anuncios.
- La primera prueba de Vinted revisó 134 fichas nuevas y omitió 45 ya vistas. En el siguiente barrido Vinted devolvió resultados, pero los primeros 20 de la cámara ya estaban registrados y sus muestras eran de otros modelos.
- El barrido único con avisos reales del 14/12/2026 revisó 576 fichas nuevas y omitió 1324 ya vistas. Whapi aceptó 7 avisos de eBay, de los que al menos 5 eran falsos positivos (recambios y cámaras averiadas). Se añadieron exclusiones deterministas por condición eBay `7000`, términos de avería y títulos de recambios. Ahora solo se envía un anuncio si el texto confirma funcionamiento y las fotos muestran el aparato sin daños visibles. Los avisos ya enviados permanecen registrados y no se reenvían.
- La identidad SSH del servidor y una clave exclusiva de despliegue fueron comprobadas. El despliegue se controla con GitHub Actions y la activación de mensajes reales requiere `send_alerts=true`.
- El monitor periódico quedó activado con las tres plataformas, avisos reales y un intervalo de diez minutos. eBay alterna España con los demás mercados europeos para respetar la cuota de Browse API. El registro `data/state.json` se conserva entre despliegues.

## Puesta en marcha con WAHA

1. El código vive en `almirodil23/gangas`. En GitHub Actions ejecuta manualmente **Deploy** con `send_alerts=false`: sube el bot, inicia WAHA Core con motor GOWS y deja el rastreo detenido hasta vincular WhatsApp. No hay despliegue automático al publicar código.
2. Desde PowerShell abre un túnel: `ssh -N -L 13000:127.0.0.1:13000 servidor_german`. Abre `http://localhost:13000/dashboard`. El panel no se expone a Internet; solo escucha en `127.0.0.1` del servidor.
3. En otra sesión SSH lee las credenciales generadas una vez: `grep -E '^(WAHA_DASHBOARD_USERNAME|WAHA_DASHBOARD_PASSWORD|WAHA_API_KEY)=' /opt/gangas-bot/data/waha.env`. No las pegues en el chat ni en el repositorio. Entra al panel y, si pide la API key adicionalmente, usa `WAHA_API_KEY`. Inicia la sesión `default`, espera el QR y escanéalo desde **WhatsApp → Dispositivos vinculados → Vincular un dispositivo**. Confirma que el estado es `WORKING`.
4. El ID del grupo ya guardado como secreto `WHAPI_TO` se reutiliza por compatibilidad. Puedes añadir `WAHA_TO` con el mismo ID terminado en `@g.us` y retirar `WHAPI_TO` después de comprobar el envío. Ejecuta manualmente **Prueba de mensaje WAHA** y verifica que llega al grupo «gangas».
5. Ejecuta **Deploy** de nuevo con `send_alerts=true` para activar las búsquedas cada diez minutos en Wallapop, Vinted y eBay. El flujo requiere `DEPLOY_SSH_KEY`, `OPENAI_API_KEY`, `EBAY_CLIENT_ID` y `EBAY_CLIENT_SECRET` en GitHub Secrets. Conecta NordVPN en el servidor antes del despliegue y comprueba `nordvpn status`. El despliegue no cambia su conexión VPN.

WAHA usa la red interna de Docker para recibir las peticiones del bot; no hace falta webhook ni puerto público. Sus credenciales se generan en `data/waha.env` y su sesión de WhatsApp se conserva en el volumen Docker `waha_sessions`. El historial de fichas revisadas permanece en `data/state.json`. El flujo **Pausar rastreador** detiene `bot` sin detener WAHA. `DRY_RUN=true` también registra revisiones, por lo que el primer despliegue mantiene el bot parado hasta terminar la vinculación.

El bot limita los avisos a cinco por ciclo (`ALERT_LIMIT=5`). Los avisos que fallen quedan pendientes para reintentar el envío sin revisar de nuevo las fotos. Para ver los registros: `cd /opt/gangas-bot && docker compose logs -f --tail=100 bot`. Ejecuta pruebas locales con `npm test`.

## Configuración de búsquedas

Edita `config/items.json`. `maxPrice` es estricto: con `75` solo avisa si el precio anunciado es inferior a 75 €. Hay reglas para mju I y II, AF-1, Stylus, LT y LT Zoom, mju Zoom/III/V, Yashica T2/T3/T4, Dedica Arte EC885, La Pavoni Europiccola, DDJ-FLX4, CDJ-350, XDJ-700 y Xone:22/23/24/43/92/96. CDJ-350 y XDJ-700 descartan parejas y lotes. La búsqueda limita el precio en la página y el programa vuelve a comprobar el precio del anuncio. Añadir otros modelos requiere ampliar `candidate()` en `src/rules.js`.

Los enlaces se extraen de los resultados públicos ordenados por novedad y se inspeccionan individualmente. La valoración visual solo detecta defectos visibles: jamás confirma obturador, flash, reproducción, audio o funcionamiento eléctrico. Si no hay fotos, el análisis es incierto o la descripción no afirma que funcione, el bot no avisa. El precio no incluye gastos de envío ni protección al comprador.

Para una prueba única sin enviar mensajes ni dejar el bot activo, ejecuta el flujo **Prueba única de mercados**. Usa `ONCE=true` y `DRY_RUN=true` y conserva el registro de revisiones; las llamadas visuales a la API pueden generar costes. Vinted devuelve fichas públicas con precio EUR y fotos. Cada ciclo de diez minutos eBay consulta un mercado, alternando España con DE, FR, IT, NL, BE, IE y AT en rotación. Las búsquedas se ordenan por novedad y precio en EUR con envío a España; se limita a ocho consultas de detalle por ciclo para respetar la cuota de Browse API. Recupera detalles solo de títulos plausibles y reutiliza el identificador de anuncio entre países para omitir fichas revisadas. Reino Unido, Suiza y Polonia quedan fuera por usar otra moneda; el precio no incluye gastos de envío.
