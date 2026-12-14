export function parseVerdict(value) {
  const match = String(value).match(/\{[\s\S]*\}/);
  if (!match) throw new Error('Respuesta visual no es JSON');
  const data = JSON.parse(match[0]);
  if (!['ok','damage','unclear'].includes(data.verdict)) throw new Error('Veredicto visual inválido');
  const reason=String(data.reason || '').slice(0,200);
  if (data.verdict === 'ok' && /\b(user manual|manual de usuario|manual|instrucciones|instruction booklet|decksaver|accesorios?|soportes?|fundas?|tapas?|keychain|llavero|botones|buttons|knobs|faders|piezas individuales|piezas? de repuesto|spare parts|cables?|flight[ -]?case|protective cover|carrying case|caja de transporte|cajas de embalaje|empty boxes|cajas vacias)\b/i.test(reason)) {
    return {verdict:'unclear',reason:`Parece un accesorio: ${reason}`};
  }
  return {verdict:data.verdict,reason};
}

export async function inspectImages(listing, options = {}) {
  const urls = listing.images.filter(raw => {
    try {const url=new URL(raw);return url.protocol==='https:' && (listing.platform==='wallapop' && url.hostname==='cdn.wallapop.com' || listing.platform==='vinted' && /^images\d*\.vinted\.net$/.test(url.hostname) || listing.platform==='ebay' && url.hostname==='i.ebayimg.com');} catch {return false;}
  }).slice(0,3);
  if (!urls.length) return {verdict:'unclear',reason:'Sin fotos accesibles'};
  const images=[];
  let downloadError='';
  for (const url of urls) {
    try {
      const response = await fetch(url,{signal:AbortSignal.timeout(12000),redirect:'error'});
      const size = Number(response.headers.get('content-length') || 0);
      if (!response.ok || !response.headers.get('content-type')?.startsWith('image/') || size > 5_000_000) continue;
      const parts=[];
      let total=0;
      for await (const part of response.body) {
        total+=part.length;
        if (total>5_000_000) {parts.length=0;break;}
        parts.push(part);
      }
      const buffer = Buffer.concat(parts);
      if (buffer.length <= 5_000_000) images.push(buffer.toString('base64'));
    } catch (error) {downloadError=String(error.cause?.code || error.message).slice(0,80);}
  }
  if (!images.length) return {verdict:'unclear',reason:`No se pudieron leer las fotos${downloadError ? `: ${downloadError}` : ''}`};
  try {
    const response = await fetch(`${options.url || 'http://localhost:11434'}/api/chat`,{
      method:'POST',headers:{'content-type':'application/json'},signal:AbortSignal.timeout(180000),
      body:JSON.stringify({model:options.model || 'qwen3-vl:2b-instruct',stream:false,format:'json',think:false,keep_alive:0,options:{num_ctx:4096,num_predict:160},messages:[{role:'user',content:`Examina fotos de ${options.label || 'un artículo de segunda mano'}. Responde SOLO JSON {"verdict":"ok|damage|unclear","reason":"..."}. Marca damage si ves roturas, corrosión, piezas faltantes o daños visibles. Marca unclear si no se ve claramente el aparato solicitado o si las fotos muestran solo un accesorio (funda, tapa, soporte, cable o manual). Marca ok solo si se ve el aparato y no hay daños visibles. No afirmes que funciona por su apariencia: eso no se puede comprobar en fotos.`,images}]})
    });
    if (!response.ok) throw new Error(`Ollama HTTP ${response.status}`);
    return parseVerdict((await response.json()).message?.content);
  } catch (error) { return {verdict:'unclear',reason:`Revisión visual no disponible: ${error.message}`}; }
}
