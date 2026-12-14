import {searchEbay,detailEbay,ebayCredentials} from '../src/ebay.js';

const credentials = ebayCredentials();
const results = await searchEbay('olympus mju ii', 75, credentials);
console.log(`eBay Browse API: ${results.length} anuncios devueltos (Olympus mju II, hasta 75 €)`);
if (results.length) {
  const listing = await detailEbay(results[0], credentials);
  console.log(JSON.stringify({title: listing.title, price: listing.price, currency: listing.currency,
    descriptionLength: listing.description.length, photos: listing.images.length, url: listing.url}));
}
