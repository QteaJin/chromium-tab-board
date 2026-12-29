import { api } from './api.js';

// Cards live in storage.local. The "card -> open tab" links live in
// storage.session, because tab ids change after a browser restart.
export const BOARD_URL = api.runtime.getURL('board.html');

const defaults = () => ({
  blocks: ['Work', 'Learning', 'Personal'].map(name => ({ id: crypto.randomUUID(), name, cards: [] }))
});

export const tabUrl = tab => tab.pendingUrl || tab.url || '';
export const isSortable = tab => {
  const url = tabUrl(tab);
  return url !== '' && !url.startsWith(BOARD_URL) && !['chrome://newtab/', 'chrome://newtab', 'about:blank', 'about:newtab', 'about:home'].includes(url);
};

// The only place where state changes. The lock is shared by the page and
// the service worker, so their writes do not overwrite each other.
export function update(change = () => {}) {
  return navigator.locks.request('board', async () => {
    const saved = (await api.storage.local.get('state')).state;
    const state = saved || defaults();
    const links = (await api.storage.session.get('links')).links || {};
    const before = JSON.stringify([saved, links]);
    const tabs = (await api.tabs.query({})).filter(t => !t.incognito);
    reconcile(state, links, tabs);
    await change(state, links, tabs);
    if (JSON.stringify([state, links]) !== before) {
      await api.storage.local.set({ state });
      await api.storage.session.set({ links });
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
    if (!card || !tab) { delete links[cardId]; continue; }
    // Firefox may initially expose a newly created tab as about:blank.
    // Do not overwrite the saved destination during that navigation.
    if (!isSortable(tab)) {
      if (tab.status === 'loading' && !tabUrl(tab).startsWith(BOARD_URL)) {
        taken.add(tab.id);
        continue;
      }
      delete links[cardId];
      continue;
    }
    taken.add(tab.id);
    card.url = tabUrl(tab);
    if (tab.title) card.title = tab.title;
  }
  for (const card of cards) {
    if (links[card.id]) continue;
    const tab = tabs.find(t => !taken.has(t.id) && isSortable(t) && tabUrl(t) === card.url);
    if (tab) { links[card.id] = tab.id; taken.add(tab.id); }
  }
}
