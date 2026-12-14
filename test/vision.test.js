import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {parseVerdict} from '../src/vision.js';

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
