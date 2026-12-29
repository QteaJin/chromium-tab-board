import { api } from './api.js';
import { BOARD_URL, update } from './store.js';

api.action.onClicked.addListener(async () => {
  const open = (await api.tabs.query({})).find(tab => tab.url === BOARD_URL && !tab.incognito);
  if (open) {
    await api.tabs.update(open.id, { active: true });
    await api.windows.update(open.windowId, { focused: true });
  } else {
    await api.tabs.create({ url: BOARD_URL });
  }
});

api.tabs.onUpdated.addListener((id, info) => {
  if (info.url || info.title || info.status === 'complete') update();
});
api.tabs.onRemoved.addListener(() => update());
api.tabs.onReplaced?.addListener((added, removed) => update((state, links) => {
  for (const key in links) if (links[key] === removed) links[key] = added;
}));
