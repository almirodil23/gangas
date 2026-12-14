const api = 'https://api.ebay.com';
const scope = 'https://api.ebay.com/oauth/api_scope';
const euroMarkets = ['EBAY_ES', 'EBAY_DE', 'EBAY_FR', 'EBAY_IT', 'EBAY_NL', 'EBAY_BE', 'EBAY_IE', 'EBAY_AT'];
const marketDomains = {EBAY_ES:'es',EBAY_DE:'de',EBAY_FR:'fr',EBAY_IT:'it',EBAY_NL:'nl',EBAY_BE:'com.be',EBAY_IE:'ie',EBAY_AT:'at'};
let token;
let expiresAt = 0;

export function ebayCredentials(env = process.env) {
  if (!env.EBAY_CLIENT_ID || !env.EBAY_CLIENT_SECRET) throw new Error('Faltan EBAY_CLIENT_ID o EBAY_CLIENT_SECRET');
  return {clientId: env.EBAY_CLIENT_ID, clientSecret: env.EBAY_CLIENT_SECRET};
}

export function ebayMarketplaces(env = process.env) {
  const selected = (env.EBAY_MARKETPLACES || euroMarkets.join(',')).split(',').map(value => value.trim().toUpperCase());
  if (!selected.length || selected.some(value => !euroMarkets.includes(value))) throw new Error('EBAY_MARKETPLACES debe contener mercados eBay con moneda EUR');
  return [...new Set(selected)];
}

export function marketForCycle(markets, index) {
  if (markets.length < 2 || index % 2 === 0) return markets[0];
  return markets[1 + Math.floor(index / 2) % (markets.length - 1)];
}

async function accessToken(credentials) {
  if (token && Date.now() < expiresAt) return token;
  const authorization = Buffer.from(`${credentials.clientId}:${credentials.clientSecret}`).toString('base64');
  const response = await fetch(`${api}/identity/v1/oauth2/token`, {
    method: 'POST', headers: {'authorization': `Basic ${authorization}`, 'content-type': 'application/x-www-form-urlencoded'},
    body: new URLSearchParams({grant_type: 'client_credentials', scope}), signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error(`OAuth eBay HTTP ${response.status}`);
  const data = await response.json();
  if (!data.access_token) throw new Error('OAuth eBay no devolvió token');
  token = data.access_token;
  expiresAt = Date.now() + Math.max(0, Number(data.expires_in || 0) - 60) * 1000;
  return token;
}

async function request(path, credentials, marketplace = 'EBAY_ES') {
  const bearer = await accessToken(credentials);
  const response = await fetch(`${api}${path}`, {
    headers: {'authorization': `Bearer ${bearer}`, 'x-ebay-c-marketplace-id': marketplace, 'accept': 'application/json'},
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error(`Browse API eBay HTTP ${response.status}`);
  return response.json();
}

export function summaryListing(summary, marketplace = 'EBAY_ES') {
  const id = summary.legacyItemId || summary.itemId?.match(/^v1\|(\d+)\|/)?.[1];
  if (!id || !summary.itemId) return null;
  return {
    itemId: summary.itemId,
    marketplace,
    url: `https://www.ebay.${marketDomains[marketplace]}/itm/${id}`,
    platform: 'ebay',
    title: summary.title || '',
    description: summary.shortDescription || '',
    price: Number(summary.price?.value),
    currency: summary.price?.currency || '',
    conditionId: String(summary.conditionId || ''),
    condition: summary.condition || '',
    images: [summary.image?.imageUrl].filter(Boolean),
    available: true
  };
}

export async function searchEbay(query, maxPrice, credentials = ebayCredentials(), marketplace = 'EBAY_ES') {
  if (!euroMarkets.includes(marketplace)) throw new Error(`Mercado eBay no admitido: ${marketplace}`);
  const params = new URLSearchParams({
    q: query, limit: '20', sort: 'newlyListed', fieldgroups: 'EXTENDED',
    filter: `price:[0..${maxPrice}],priceCurrency:EUR,deliveryCountry:ES`
  });
  const result = await request(`/buy/browse/v1/item_summary/search?${params}`, credentials, marketplace);
  if (result.warnings?.some(warning => /filter/i.test(warning.message || ''))) throw new Error(`eBay ${marketplace}: filtro no aplicado`);
  return (result.itemSummaries || []).map(summary => summaryListing(summary, marketplace)).filter(Boolean);
}

function plainText(html) {
  return String(html || '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]*>/g, ' ')
    .replace(/&(?:nbsp|amp|lt|gt|quot|apos|#39);/gi, entity => ({'&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&#39;': "'"})[entity.toLowerCase()] || ' ')
    .replace(/\s+/g, ' ').trim().slice(0, 5000);
}

export async function detailEbay(summary, credentials = ebayCredentials()) {
  const item = await request(`/buy/browse/v1/item/${encodeURIComponent(summary.itemId)}`, credentials, summary.marketplace);
  return {
    ...summary,
    title: item.title || summary.title,
    description: plainText(item.description || item.shortDescription || summary.description),
    price: Number(item.price?.value), currency: item.price?.currency || '',
    conditionId: String(item.conditionId || summary.conditionId || ''),
    condition: item.condition || summary.condition || '',
    images: [item.image?.imageUrl, ...(item.additionalImages || []).map(image => image.imageUrl)].filter(Boolean).slice(0, 5),
    available: !(item.estimatedAvailabilities || []).some(availability => availability.estimatedAvailabilityStatus === 'OUT_OF_STOCK')
  };
}
