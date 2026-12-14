import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {parseVerdict,inspectImages} from '../src/vision.js';

test('no aprueba un manual cuando el modelo lo describe como accesorio',()=>{
  const result=parseVerdict(JSON.stringify({verdict:'ok',reason:'The images show the user manual for a Pioneer CDJ-350 audio player.'}));
  assert.equal(result.verdict,'unclear');
});

test('mantiene la revisión de un aparato visible',()=>{
  const result=parseVerdict(JSON.stringify({verdict:'ok',reason:'Se ve la cámara Olympus sin roturas aparentes.'}));
  assert.equal(result.verdict,'ok');
});
test('descarta accesorios aunque el modelo visual responda ok',()=>{
  const result=parseVerdict(JSON.stringify({verdict:'ok',reason:'La imagen muestra dos accesorios de la cámara Olympus Mju II, piezas de repuesto como fundas, tapas o soportes.'}));
  assert.equal(result.verdict,'unclear');
});

test('envía imágenes y título a Luna y usa el veredicto estructurado',async()=>{
  const original=globalThis.fetch;
  const calls=[];
  globalThis.fetch=async (url,options)=>{
    calls.push({url,options});
    if (url === 'https://cdn.wallapop.com/a.jpg') return new Response(new Uint8Array([255,216,255]),{headers:{'content-type':'image/jpeg'}});
    return Response.json({status:'completed',output:[{content:[{type:'output_text',text:'{"verdict":"ok","reason":"Se ve la cámara"}'}]}]});
  };
  try {
    const result=await inspectImages({platform:'wallapop',title:'Olympus mju II',description:'Funciona pero revisar flash',images:['https://cdn.wallapop.com/a.jpg']},{apiKey:'test-key',label:'Olympus mju II'});
    assert.equal(result.verdict,'ok');
    assert.equal(calls.length,2);
    const request=JSON.parse(calls[1].options.body);
    assert.equal(request.model,'gpt-6-luna');
    assert.equal(request.store,false);
    assert.match(request.input[0].content[0].text,/Olympus mju II/);
    assert.match(request.input[0].content[0].text,/revisar flash/);
    assert.match(request.input[0].content[1].image_url,/^data:image\/jpeg;base64,/);
  } finally {globalThis.fetch=original;}
});

test('un fallo de la API queda pendiente para reintentar',async()=>{
  const original=globalThis.fetch;
  globalThis.fetch=async url => url === 'https://cdn.wallapop.com/a.jpg'
    ? new Response(new Uint8Array([255,216,255]),{headers:{'content-type':'image/jpeg'}})
    : new Response('',{status:429});
  try {
    const result=await inspectImages({platform:'wallapop',images:['https://cdn.wallapop.com/a.jpg']},{apiKey:'test-key'});
    assert.equal(result.verdict,'unavailable');
  } finally {globalThis.fetch=original;}
});
