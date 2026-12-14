import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {searchEbay,detailEbay,summaryListing} from '../src/ebay.js';
import {listingKey} from '../src/state.js';

const credentials={clientId:'client',clientSecret:'secret'};

test('interpreta una ficha eBay con URL estable para evitar revisiones repetidas',()=>{
  const listing=summaryListing({itemId:'v1|267871423285|0',title:'Olympus mju II',price:{value:'65.00',currency:'EUR'},image:{imageUrl:'https://i.ebayimg.com/a.jpg'}});
  assert.equal(listing.url,'https://www.ebay.es/itm/267871423285');
  assert.equal(listingKey('ebay',listing.url),'ebay:267871423285');
  assert.equal(listing.price,65);
});

test('busca en España con precio EUR y lee descripción y fotos sin abrir la web',async()=>{
  const original=globalThis.fetch;
  const calls=[];
  globalThis.fetch=async (url,options)=>{
    calls.push({url:String(url),options});
    if (String(url).endsWith('/oauth2/token')) return Response.json({access_token:'test-token',expires_in:7200});
    if (String(url).includes('/item_summary/search')) return Response.json({itemSummaries:[
      {itemId:'v1|267871423285|0',legacyItemId:'267871423285',title:'Olympus mju II',price:{value:'65.00',currency:'EUR'}}
    ]});
    return Response.json({title:'Olympus mju II',description:'<p>Probada y funciona &amp; flash correcto</p>',price:{value:'65.00',currency:'EUR'},image:{imageUrl:'https://i.ebayimg.com/a.jpg'},additionalImages:[{imageUrl:'https://i.ebayimg.com/b.jpg'}]});
  };
  try {
    const results=await searchEbay('olympus mju ii',75,credentials);
    assert.equal(results.length,1);
    const query=new URL(calls[1].url);
    assert.equal(query.searchParams.get('filter'),'price:[0..75],priceCurrency:EUR');
    assert.equal(query.searchParams.get('sort'),'newlyListed');
    assert.equal(calls[1].options.headers['x-ebay-c-marketplace-id'],'EBAY_ES');
    const detail=await detailEbay(results[0],credentials);
    assert.match(detail.description,/Probada y funciona & flash correcto/);
    assert.equal(detail.images.length,2);
    assert.equal(calls.length,3); // Reutiliza el token de aplicación.
  } finally {globalThis.fetch=original;}
});
