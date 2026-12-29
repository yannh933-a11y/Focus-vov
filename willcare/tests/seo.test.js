import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enderecoDoSite } from '../src/js/construcao/seo.js';

test('endereço do site: SITE_URL primeiro, depois o da Vercel, e nenhum inventado', () => {
  assert.equal(enderecoDoSite({}), null);
  assert.equal(enderecoDoSite({ SITE_URL: '  ' }), null);
  assert.equal(enderecoDoSite({ VERCEL_PROJECT_PRODUCTION_URL: 'willcare.vercel.app' }), 'https://willcare.vercel.app/');
  assert.equal(enderecoDoSite({ SITE_URL: 'https://www.exemplo.com.br', VERCEL_PROJECT_PRODUCTION_URL: 'x.vercel.app' }), 'https://www.exemplo.com.br/');
  assert.equal(enderecoDoSite({ SITE_URL: 'www.exemplo.com.br/' }), 'https://www.exemplo.com.br/');
  assert.equal(enderecoDoSite({ SITE_URL: 'https://exemplo.com.br/willcare?x=1#y' }), 'https://exemplo.com.br/willcare/');
  assert.throws(() => enderecoDoSite({ SITE_URL: 'https://' }), /SITE_URL não é um endereço válido/);
});
