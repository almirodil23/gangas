export async function notify(body, env = process.env) {
  if (!env.WAHA_API_KEY || !env.WAHA_TO) throw new Error('Faltan WAHA_API_KEY o WAHA_TO');
  if (!/^\d+(?:-\d+)?@g\.us$/.test(env.WAHA_TO)) throw new Error('WAHA_TO debe ser el ID completo de un grupo @g.us');
  const base = (env.WAHA_URL || 'http://waha:3000').replace(/\/$/, '');
  const response = await fetch(`${base}/api/sendText`, {
    method: 'POST',
    headers: {'X-Api-Key': env.WAHA_API_KEY, 'content-type': 'application/json'},
    body: JSON.stringify({session: env.WAHA_SESSION || 'default', chatId: env.WAHA_TO, text: body}),
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error(`WAHA HTTP ${response.status}: ${(await response.text()).slice(0, 200)}`);
}
