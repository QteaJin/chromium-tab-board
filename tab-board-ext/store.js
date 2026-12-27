// Cards live in storage.local. The "card -> open tab" links live in
// storage.session, because tab ids change after a browser restart.
export const BOARD_URL = chrome.runtime.getURL('board.html');

const defaults = () => ({
  blocks: ['Work', 'Learning', 'Personal'].map(name => ({ id: crypto.randomUUID(), name, cards: [] }))
});

export const tabUrl = tab => tab.pendingUrl || tab.url || '';
export const isSortable = tab => {
  const url = tabUrl(tab);
  return url !== '' && !url.startsWith(BOARD_URL) && url !== 'chrome://newtab/' && url !== 'about:blank';
};

// The only place where state changes. The lock is shared by the page and
// the service worker, so their writes do not overwrite each other.
export function update(change = () => {}) {
  return navigator.locks.request('board', async () => {
    const saved = (await chrome.storage.local.get('state')).state;
    const state = saved || defaults();
    const links = (await chrome.storage.session.get('links')).links || {};
    const before = JSON.stringify([saved, links]);
    const tabs = (await chrome.tabs.query({})).filter(t => !t.incognito);
    reconcile(state, links, tabs);
    await change(state, links, tabs);
    if (JSON.stringify([state, links]) !== before) {
      await chrome.storage.local.set({ state });
      await chrome.storage.session.set({ links });
    }
    return { state, links, tabs };
  });
}

function reconcile(state, links, tabs) {
  const cards = state.blocks.flatMap(b => b.cards);
  const byId = new Map(tabs.map(t => [t.id, t]));
  const taken = new Set();
  for (const cardId of Object.keys(links)) {
    const card = cards.find(c => c.id === cardId);
    const tab = byId.get(links[cardId]);
    if (!card || !tab || !isSortable(tab)) { delete links[cardId]; continue; }
    taken.add(tab.id);
    card.url = tabUrl(tab);
    if (tab.title) card.title = tab.title;
  }
  for (const card of cards) {
    if (links[card.id]) continue;
    const tab = tabs.find(t => !taken.has(t.id) && tabUrl(t) === card.url);
    if (tab) { links[card.id] = tab.id; taken.add(tab.id); }
  }
}
