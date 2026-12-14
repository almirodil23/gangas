import {searchEbay,detailEbay,ebayCredentials,ebayMarketplaces} from '../src/ebay.js';

const credentials = ebayCredentials();
for (const marketplace of ebayMarketplaces()) {
  try {
    const results = await searchEbay('olympus mju ii', 75, credentials, marketplace);
    console.log(`${marketplace}: ${results.length} anuncios devueltos (Olympus mju II, hasta 75 €, envío a España)`);
    if (results.length) {
      const listing = await detailEbay(results[0], credentials);
      console.log(JSON.stringify({title: listing.title, price: listing.price, currency: listing.currency,
        descriptionLength: listing.description.length, photos: listing.images.length, url: listing.url}));
    }
  } catch (error) {console.error(`${marketplace}: ${error.message}`); process.exitCode = 1;}
}
