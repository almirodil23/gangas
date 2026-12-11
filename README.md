# Rastreador de gangas

Primera regla: Olympus mju original de película, objetivo 35 mm f/3,5, anunciada por menos de 75 €. Busca en Wallapop y Vinted, consulta detalles y fotos, y avisa mediante Whapi.Cloud. Nunca realiza compras ni contacta con vendedores. Las plataformas pueden restringir o bloquear el rastreo; no hay mecanismos para saltar sus protecciones.

## Puesta en marcha

1. Este proyecto vive en `almirodil23/gangas`. Haz cambios en la rama `main` después de pasar las pruebas.
2. Vincula tu WhatsApp a un canal de Whapi.Cloud. Para enviar avisos al grupo «gangas», configura `WHAPI_TO` con el ID completo que devuelve `GET /groups`, terminado en `@g.us`.
3. En **Settings → Secrets and variables → Actions** añade `WHAPI_TOKEN`, `WHAPI_TO` (por ejemplo `120363012345678901@g.us`), `DEPLOY_SSH_KEY` (clave privada SSH cuya clave pública ya autoriza el servidor) y `DEPLOY_KNOWN_HOSTS` (línea verificada de host SSH para `116.203.79.167:2222`). Nunca subas estas claves al repositorio.
4. Comprueba en el servidor que Docker y `docker compose` están disponibles. El despliegue usa `/opt/gangas-bot`, conserva `data/` y descarga un modelo local de ~1,9 GB; comprueba previamente RAM y espacio. El modelo puede tardar en analizar las fotografías usando CPU.
5. Inicia **Actions → Deploy → Run workflow** con `send_alerts` desactivado. Revisa los registros del rastreo y confirma que Whapi puede enviar mensajes al grupo. Vuelve a lanzar el flujo con `send_alerts` activado solo después de comprobarlo. No hay despliegue automático al subir cambios, para evitar envíos accidentales.

La acción **Prueba Wallapop y Whapi** ejecuta una búsqueda pública sin sesión y envía un único mensaje de prueba, sin tratarlo como anuncio validado. El primer intento desde GitHub Actions recibió HTTP 403 de Wallapop; Whapi aceptó la petición de prueba. La acción **Diagnóstico servidor y Wallapop** comprueba desde el servidor el acceso a la página y recursos disponibles antes de desplegar; exige que `DEPLOY_KNOWN_HOSTS` coincida con la clave pública del puerto 2222.

Para generar la entrada `DEPLOY_KNOWN_HOSTS` en tu PC, ejecuta `ssh-keyscan -p 2222 116.203.79.167` y contrasta su huella con la mostrada al conectar habitualmente al servidor antes de guardarla. El valor será la línea completa que empieza con `[116.203.79.167]:2222`.

Para comprobar la primera ejecución en el servidor: `cd /opt/gangas-bot && docker compose logs -f --tail=100 bot`. Ejecuta pruebas locales con `npm test`. No se necesita puerto público ni webhook: Whapi se llama por HTTPS cuando hay un candidato.

## Configuración de búsquedas

Edita `config/items.json`. `maxPrice` es estricto: con `75` solo avisa si el precio anunciado es inferior a 75 €. La primera regla distingue la mju I de Zoom, II y Digital. Añadir otras reglas exige ampliar la función `candidate()` de `src/rules.js` para evitar coincidencias ambiguas.

Los enlaces se extraen de los resultados públicos y se inspeccionan individualmente. Los selectores y las rutas de búsqueda dependen de las páginas y **no se han podido verificar contra resultados reales en este entorno**; si la página cambia o bloquea la consulta, se registra el error. La valoración visual solo detecta defectos visibles: jamás confirma obturador, flash, arrastre de película o funcionamiento eléctrico. Si no hay fotos o el análisis es incierto, el bot no avisa. La descripción sin afirmación de funcionamiento se marca en el aviso para que decidas tú. El precio no incluye gastos de envío ni protección al comprador.

Para una prueba sin enviar mensajes, usa `.env.example` como `.env`, deja `DRY_RUN=true` y ejecuta `docker compose up -d --build`. Antes de probar las fotos: `docker compose exec ollama ollama pull qwen3-vl:2b`.
