import { BOARD_URL, update } from './store.js';

chrome.action.onClicked.addListener(async () => {
  const [open] = await chrome.tabs.query({ url: BOARD_URL });
  if (open) {
    await chrome.tabs.update(open.id, { active: true });
    await chrome.windows.update(open.windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url: BOARD_URL });
  }
});

chrome.tabs.onUpdated.addListener((id, info) => {
  if (info.url || info.title || info.status === 'complete') update();
});
chrome.tabs.onRemoved.addListener(() => update());
chrome.tabs.onReplaced.addListener((added, removed) => update((state, links) => {
  for (const key in links) if (links[key] === removed) links[key] = added;
}));
