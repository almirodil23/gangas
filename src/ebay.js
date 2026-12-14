const api = 'https://api.ebay.com';
const scope = 'https://api.ebay.com/oauth/api_scope';
let token;
let expiresAt = 0;

export function ebayCredentials(env = process.env) {
  if (!env.EBAY_CLIENT_ID || !env.EBAY_CLIENT_SECRET) throw new Error('Faltan EBAY_CLIENT_ID o EBAY_CLIENT_SECRET');
  return {clientId: env.EBAY_CLIENT_ID, clientSecret: env.EBAY_CLIENT_SECRET};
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

async function request(path, credentials) {
  const bearer = await accessToken(credentials);
  const response = await fetch(`${api}${path}`, {
    headers: {'authorization': `Bearer ${bearer}`, 'x-ebay-c-marketplace-id': 'EBAY_ES', 'accept': 'application/json'},
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error(`Browse API eBay HTTP ${response.status}`);
  return response.json();
}

export function summaryListing(summary) {
  const id = summary.legacyItemId || summary.itemId?.match(/^v1\|(\d+)\|/)?.[1];
  if (!id || !summary.itemId) return null;
  return {
    itemId: summary.itemId,
    url: `https://www.ebay.es/itm/${id}`,
    platform: 'ebay',
    title: summary.title || '',
    description: summary.shortDescription || '',
    price: Number(summary.price?.value),
    currency: summary.price?.currency || '',
    images: [summary.image?.imageUrl].filter(Boolean),
    available: true
  };
}

export async function searchEbay(query, maxPrice, credentials = ebayCredentials()) {
  const params = new URLSearchParams({
    q: query, limit: '20', sort: 'newlyListed', fieldgroups: 'EXTENDED',
    filter: `price:[0..${maxPrice}],priceCurrency:EUR`
  });
  const result = await request(`/buy/browse/v1/item_summary/search?${params}`, credentials);
  return (result.itemSummaries || []).map(summaryListing).filter(Boolean);
}

function plainText(html) {
  return String(html || '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]*>/g, ' ')
    .replace(/&(?:nbsp|amp|lt|gt|quot|apos|#39);/gi, entity => ({'&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&#39;': "'"})[entity.toLowerCase()] || ' ')
    .replace(/\s+/g, ' ').trim().slice(0, 5000);
}

export async function detailEbay(summary, credentials = ebayCredentials()) {
  const item = await request(`/buy/browse/v1/item/${encodeURIComponent(summary.itemId)}`, credentials);
  return {
    ...summary,
    title: item.title || summary.title,
    description: plainText(item.description || item.shortDescription || summary.description),
    price: Number(item.price?.value), currency: item.price?.currency || '',
    images: [item.image?.imageUrl, ...(item.additionalImages || []).map(image => image.imageUrl)].filter(Boolean).slice(0, 5),
    available: !(item.estimatedAvailabilities || []).some(availability => availability.estimatedAvailabilityStatus === 'OUT_OF_STOCK')
  };
}
