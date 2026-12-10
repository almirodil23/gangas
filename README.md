# Rastreador de gangas

Primera regla: Olympus mju original de película, objetivo 35 mm f/3,5, anunciada por menos de 75 €. Busca en Wallapop y Vinted, consulta detalles y fotos, y avisa mediante Whapi.Cloud. Nunca realiza compras ni contacta con vendedores. Las plataformas pueden restringir o bloquear el rastreo; no hay mecanismos para saltar sus protecciones.

## Puesta en marcha

1. Crea un repositorio privado en GitHub y sube esta carpeta a la rama `main`.
2. Vincula tu WhatsApp a un canal de Whapi.Cloud. La documentación no garantiza que funcione enviar mensajes al mismo número desde el que salen: prueba primero `WHAPI_TO` con tu número, sin el signo `+` ni espacios. Si no llega, necesitarás un número emisor distinto.
3. En **Settings → Secrets and variables → Actions** añade `WHAPI_TOKEN`, `WHAPI_TO` (por ejemplo `34600111222`), `DEPLOY_SSH_KEY` (clave privada SSH cuya clave pública ya autoriza el servidor) y `DEPLOY_KNOWN_HOSTS` (línea verificada de host SSH para `116.203.79.167:2222`). Nunca subas estas claves al repositorio.
4. Comprueba en el servidor que Docker y `docker compose` están disponibles. El despliegue usa `/opt/gangas-bot`, conserva `data/` y descarga un modelo local de ~1,9 GB; comprueba previamente RAM y espacio. El modelo puede tardar en analizar las fotografías usando CPU.
5. Inicia **Actions → Deploy → Run workflow** con `send_alerts` desactivado. Revisa los registros del rastreo y confirma que Whapi puede enviarte mensajes desde tu propio número al chat contigo mismo. Vuelve a lanzar el flujo con `send_alerts` activado solo después de comprobarlo. No hay despliegue automático al subir cambios, para evitar envíos accidentales.

Para generar la entrada `DEPLOY_KNOWN_HOSTS` en tu PC, ejecuta `ssh-keyscan -p 2222 116.203.79.167` y contrasta su huella con la mostrada al conectar habitualmente al servidor antes de guardarla. El valor será la línea completa que empieza con `[116.203.79.167]:2222`.

Para comprobar la primera ejecución en el servidor: `cd /opt/gangas-bot && docker compose logs -f --tail=100 bot`. Ejecuta pruebas locales con `npm test`. No se necesita puerto público ni webhook: Whapi se llama por HTTPS cuando hay un candidato.

## Configuración de búsquedas

Edita `config/items.json`. `maxPrice` es estricto: con `75` solo avisa si el precio anunciado es inferior a 75 €. La primera regla distingue la mju I de Zoom, II y Digital. Añadir otras reglas exige ampliar la función `candidate()` de `src/rules.js` para evitar coincidencias ambiguas.

Los enlaces se extraen de los resultados públicos y se inspeccionan individualmente. Los selectores y las rutas de búsqueda dependen de las páginas y **no se han podido verificar contra resultados reales en este entorno**; si la página cambia o bloquea la consulta, se registra el error. La valoración visual solo detecta defectos visibles: jamás confirma obturador, flash, arrastre de película o funcionamiento eléctrico. Si no hay fotos o el análisis es incierto, el bot no avisa. La descripción sin afirmación de funcionamiento se marca en el aviso para que decidas tú. El precio no incluye gastos de envío ni protección al comprador.

Para una prueba sin enviar mensajes, usa `.env.example` como `.env`, deja `DRY_RUN=true` y ejecuta `docker compose up -d --build`. Antes de probar las fotos: `docker compose exec ollama ollama pull qwen3-vl:2b`.
