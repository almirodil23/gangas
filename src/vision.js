function parseVerdict(value) {
  const match = String(value).match(/\{[\s\S]*\}/);
  if (!match) throw new Error('Respuesta visual no es JSON');
  const data = JSON.parse(match[0]);
  if (!['ok','damage','unclear'].includes(data.verdict)) throw new Error('Veredicto visual inválido');
  return {verdict:data.verdict,reason:String(data.reason || '').slice(0,200)};
}

export async function inspectImages(listing, options = {}) {
  const urls = listing.images.slice(0,3);
  if (!urls.length) return {verdict:'unclear',reason:'Sin fotos accesibles'};
  const images=[];
  for (const url of urls) {
    try {
      const response = await fetch(url,{signal:AbortSignal.timeout(12000)});
      const size = Number(response.headers.get('content-length') || 0);
      if (!response.ok || !response.headers.get('content-type')?.startsWith('image/') || size > 5_000_000) continue;
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length <= 5_000_000) images.push(buffer.toString('base64'));
    } catch { /* Una foto inaccesible no confirma su estado. */ }
  }
  if (!images.length) return {verdict:'unclear',reason:'No se pudieron leer las fotos'};
  try {
    const response = await fetch(`${options.url || 'http://localhost:11434'}/api/chat`,{
      method:'POST',headers:{'content-type':'application/json'},signal:AbortSignal.timeout(120000),
      body:JSON.stringify({model:options.model || 'qwen3-vl:2b',stream:false,messages:[{role:'user',content:'Examina estas fotografías de una cámara Olympus mju analógica. Responde SOLO JSON {"verdict":"ok|damage|unclear","reason":"..."}. Marca damage si ves roturas, corrosión, lente dañada o piezas faltantes. Marca unclear si las fotos no permiten evaluar. No afirmes que funciona por la apariencia: el funcionamiento no puede verificarse en fotos.',images}]})
    });
    if (!response.ok) throw new Error(`Ollama HTTP ${response.status}`);
    return parseVerdict((await response.json()).message?.content);
  } catch (error) { return {verdict:'unclear',reason:`Revisión visual no disponible: ${error.message}`}; }
}
