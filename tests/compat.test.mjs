import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const read = async p => JSON.parse(await readFile(new URL(p, root), 'utf8'));

test('both manifests contain the correct background and permissions', async () => {
  const chrome = await read('tab-board-ext/manifest.json');
  const firefox = await read('tab-board-firefox/manifest.json');
  assert.equal(chrome.version, firefox.version);
  assert.equal(chrome.background.service_worker, 'background.js');
  assert.deepEqual(firefox.background.scripts, ['background.js']);
  assert.equal(firefox.background.type, 'module');
  assert.deepEqual(firefox.permissions, ['tabs','storage']);
  assert.ok(chrome.permissions.includes('favicon'));
  assert.ok(firefox.browser_specific_settings.gecko.id);
});

test('Firefox Promise API, sorting, persistence and startup URL matching', async () => {
  let tabs = [{id: 1, url: 'https://example.test/', title: 'Example'},
    {id: 2, url: 'about:newtab'}, {id: 3, url: 'about:home'},
    {id: 4, url: 'moz-extension://test/board.html'},
    {id: 5, url: 'https://private.test/', incognito: true}];
  const clone = x => structuredClone(x);
  function area() {
    const state = {};
    return {get: async key => ({[key]: clone(state[key])}), set: async values => Object.assign(state, clone(values)), clear: () => Object.keys(state).forEach(k => delete state[k])};
  }
  const local = area(), session = area();
  globalThis.browser = {runtime: {getURL: p => 'moz-extension://test/'+p}, tabs: {query: async () => tabs}, storage:{local,session}};
  Object.defineProperty(globalThis.navigator, 'locks', {configurable: true, value: {request: async (_, fn) => fn()}});
  const {api,isFirefox,canImportUrl} = await import('../tab-board-ext/api.js');
  const {update,isSortable} = await import('../tab-board-ext/store.js');
  assert.equal(api, globalThis.browser);
  assert.equal(isFirefox, true);
  assert.equal(canImportUrl('about:config'), true);
  assert.equal(canImportUrl('javascript:alert(1)'), false);
  let state = await update();
  assert.equal(state.state.blocks.length, 3);
  assert.deepEqual(state.tabs.filter(isSortable).map(t => t.id), [1]);
  await update((s,links) => {s.blocks[0].cards.push({id:'c', url:tabs[0].url, title:'Example'});links.c=1;});
  tabs[0] = {id:1,url:'about:blank',status:'loading'};
  state = await update();
  assert.equal(state.links.c,1);
  assert.equal(state.state.blocks[0].cards[0].url,'https://example.test/');
  tabs[0] = {id:1,url:'https://example.test/next',status:'complete',title:'Next'};
  state = await update();
  assert.equal(state.state.blocks[0].cards[0].title,'Next');
  tabs = tabs.slice(1);
  state = await update();
  assert.equal(state.links.c, undefined);
  assert.equal(state.state.blocks[0].cards[0].url,'https://example.test/next');
  session.clear();
  tabs.push({id:7,url:'https://example.test/next',title:'Next'});
  state = await update();
  assert.equal(state.links.c,7);
});

test('Chromium API remains available alongside a non-Firefox browser namespace', async () => {
  globalThis.browser = {runtime: {getURL: path => 'chrome-extension://test/'+path}};
  globalThis.chrome = {runtime: {getURL: path => 'chrome-extension://test/'+path}};
  const {api,isFirefox} = await import('../tab-board-ext/api.js?chromium');
  assert.equal(api,globalThis.chrome);
  assert.equal(isFirefox,false);
});

test('ready-to-load Firefox source is identical to Chromium source except manifest', async () => {
  const { readdir } = await import('node:fs/promises');
  const files = await readdir(new URL('tab-board-ext/',root));
  for (const file of files.filter(f => f !== 'manifest.json' && !f.endsWith('.md'))) {
    const a = await readFile(new URL('tab-board-ext/'+file,root));
    const b = await readFile(new URL('tab-board-firefox/'+file,root));
    assert.deepEqual(a,b,file);
  }
});
