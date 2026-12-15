import test from 'node:test';
import assert from 'node:assert/strict';
import {unavailableVintedItem} from '../src/scrape.js';

test('Vinted no confunde el texto genérico de la página con el estado del anuncio',()=>{
  assert.equal(unavailableVintedItem({title:'Pioneer DDJ-FLX4',availability:'https://schema.org/InStock'}),false);
  assert.equal(unavailableVintedItem({title:'Olympus mju II',availability:'https://schema.org/SoldOut'}),true);
  assert.equal(unavailableVintedItem({title:'Artículo vendido'}),true);
});
