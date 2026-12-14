import {test} from 'node:test';
import assert from 'node:assert/strict';
import {notify} from '../src/notify.js';

const env = {WAHA_URL:'http://waha:3000/',WAHA_API_KEY:'test-key',WAHA_TO:'120363000000000000@g.us',WAHA_SESSION:'default'};

test('WAHA recibe el texto en el grupo esperado', async () => {
  const original = globalThis.fetch;
  let request;
  globalThis.fetch = async (url, options) => {request={url,options};return {ok:true};};
  try {await notify('prueba', env);} finally {globalThis.fetch=original;}
  assert.equal(request.url,'http://waha:3000/api/sendText');
  assert.equal(request.options.headers['X-Api-Key'],'test-key');
  assert.deepEqual(JSON.parse(request.options.body),{session:'default',chatId:env.WAHA_TO,text:'prueba'});
});

test('un error de WAHA impide marcar el aviso como enviado', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => ({ok:false,status:503,text:async () => 'no disponible'});
  try {await assert.rejects(notify('prueba',env),/WAHA HTTP 503/);} finally {globalThis.fetch=original;}
});
