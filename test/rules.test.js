import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {candidate,assessText,priceFromText} from '../src/rules.js';
const item={id:'olympus-mju-i',maxPrice:75};
test('cámara correcta bajo 75 euros',()=>assert.equal(candidate(item,{title:'Olympus MJU 1 analógica',description:'35mm f/3.5',price:69}),true));
test('límite estricto y modelos distintos',()=>{
  assert.equal(candidate(item,{title:'Olympus MJU 1',description:'',price:75}),false);
  assert.equal(candidate(item,{title:'Olympus mju II',description:'',price:30}),false);
  assert.equal(candidate(item,{title:'Olympus mju Zoom',description:'',price:30}),false);
});
test('descarta anuncio no probado',()=>assert.equal(assessText({title:'Olympus MJU',description:'Cámara sin probar desde hace muchos años'}).status,'reject'));
test('no certifica funcionamiento con descripción escasa',()=>assert.equal(assessText({title:'Olympus MJU',description:'Bonita'}).status,'review'));
test('precio europeo',()=>assert.equal(priceFromText('Cámara por 69,50 €'),69.5));
