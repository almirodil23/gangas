import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {listingKey,wasReviewed} from '../src/state.js';

test('la misma ficha con otra ruta o búsqueda se identifica por ID',()=>{
  assert.equal(listingKey('vinted','https://www.vinted.es/items/12345-camara?referrer=catalog'),'vinted:12345');
  assert.equal(listingKey('vinted','https://www.vinted.es/items/12345-nuevo-titulo'),'vinted:12345');
  assert.equal(listingKey('ebay','https://www.ebay.es/itm/pioneer-cdj/987654?hash=x'),'ebay:987654');
  assert.equal(listingKey('wallapop','https://es.wallapop.com/item/camara-12345'),'wallapop:12345');
});
test('una ficha revisada se salta aun si no generó alerta',()=>{
  const records={'vinted:12345':{reviewed:true,status:'reject'}};
  assert.equal(wasReviewed(records,'vinted','https://www.vinted.es/items/12345-otra-ruta'),true);
  assert.equal(wasReviewed(records,'vinted','https://www.vinted.es/items/12346-otra-ruta'),false);
});
test('respeta los avisos guardados con el formato antiguo',()=>{
  const url='https://es.wallapop.com/item/xone-22-titulo-actualizado-1321328160';
  const records={'xone-22:wallapop:/item/allen-heath-xone-22-1321328160':{alerted:true,price:135}};
  assert.equal(wasReviewed(records,'wallapop',url),true);
});
