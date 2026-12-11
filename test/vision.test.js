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
