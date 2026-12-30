import { api, isFirefox, canImportUrl } from './api.js';
import { update, tabUrl, isSortable } from './store.js';

const $ = s => document.querySelector(s);
const blocksEl = $('#blocks');
const unsortedList = $('#unsorted .cards');
const search = $('#search');
let dragged = null;     // { cardId }, { tabId } or { blockId }
let paletteFor = null;  // block whose colour picker is open
const COLORS = ['none', 'blue', 'green', 'yellow', 'pink', 'purple'];
let timer;

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
const button = (text, title, onclick) => el('button', { textContent: text, title, onclick });
const fallbackIcon = api.runtime.getURL('link.svg');
const favicon = (url, liveIcon) => {
  let src = fallbackIcon;
  if (isFirefox) {
    // Use the browser-provided icon of an open tab, without a third-party
    // favicon service. Closed cards use a local placeholder.
    if (typeof liveIcon === 'string' && /^(https?:|data:image\/)/i.test(liveIcon)) src = liveIcon;
  } else {
    const faviconUrl = new URL(api.runtime.getURL('/_favicon/'));
    faviconUrl.searchParams.set('pageUrl', url);
    faviconUrl.searchParams.set('size', '32');
    src = faviconUrl.href;
  }
  const img = el('img', { src, alt: '', draggable: false, referrerPolicy: 'no-referrer' });
  img.onerror = () => { img.onerror = null; img.src = fallbackIcon; };
  return img;
};
const query = () => search.value.trim().toLowerCase();
const matches = (...texts) => texts.join(' ').toLowerCase().includes(query());
// A name is being typed: re-rendering would throw the input away
const typing = () => document.activeElement?.matches('.name, .rename');

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(render, 80);
}

async function change(fn) {
  await update(fn);
  render();
}

async function focusTab(tabId) {
  const tab = await api.tabs.update(tabId, { active: true });
  await api.windows.update(tab.windowId, { focused: true });
}

const findCard = (state, id) => state.blocks.flatMap(b => b.cards).find(c => c.id === id);

async function openCard(cardId) {
  let target, failed;
  await change(async (state, links) => {
    const card = findCard(state, cardId);
    if (!card) return;
    if (!links[cardId]) {
      try { links[cardId] = (await api.tabs.create({ url: card.url, active: false })).id; }
      catch { failed = card.url; return; }
    }
    target = links[cardId];
  });
  if (failed) alert('This page cannot be reopened by the extension: ' + failed);
  if (target) await focusTab(target);
}

// The custom name belongs to the card, so it stays when the tab navigates.
// An empty value brings the page title back.
function editName(li, card) {
  const shown = card.name || card.title || card.url;
  const input = el('input', { className: 'rename', value: shown });
  input.setAttribute('aria-label', 'Link name');
  let cancelled = false;
  input.onkeydown = e => {
    if (e.key === 'Escape') { e.preventDefault(); cancelled = true; }
    if (e.key === 'Enter' || e.key === 'Escape') input.blur();
  };
  input.onblur = () => {
    const value = input.value.trim();
    if (cancelled || value === shown) { setTimeout(render, 300); return; }
    change(state => {
      const c = findCard(state, card.id);
      if (!c) return;
      if (value) c.name = value;
      else delete c.name;
    });
  };
  li.draggable = false;   // so that text can be selected with the mouse
  li.querySelector('.title').replaceWith(input);
  input.select();
  input.focus();
}

function cardItem({ title, url, hint = url, liveIcon, open, drag, onClick, onRename, onX, xTitle }) {
  const li = el('li', { className: 'card' + (open ? '' : ' closed'), draggable: true, title: hint },
    favicon(url, liveIcon),
    el('button', { className: 'title', textContent: title || url, onclick: onClick }));
  if (onRename) {
    const pencil = button('✎', 'Rename link', () => onRename(li));
    pencil.className = 'edit';
    pencil.setAttribute('aria-label', pencil.title);
    li.append(pencil);
  }
  li.append(button('×', xTitle, onX));
  li.ondragstart = e => {
    dragged = drag;
    li.classList.add('dragging');
    e.dataTransfer.setData('text/plain', url);
  };
  li.ondragend = () => { dragged = null; schedule(); };
  return li;
}

// The card the item was dropped before
function nextCardId(list, y) {
  const after = [...list.querySelectorAll('.card:not(.dragging)')]
    .find(li => y < li.getBoundingClientRect().top + li.offsetHeight / 2);
  return after?.dataset.id;
}

function dropZone(list, onDrop) {
  list.ondragover = e => { if (dragged && !dragged.blockId) { e.preventDefault(); list.classList.add('over'); } };
  list.ondragleave = e => { if (!list.contains(e.relatedTarget)) list.classList.remove('over'); };
  list.ondrop = e => {
    if (dragged?.blockId) return;   // handled by the block itself
    e.preventDefault();
    list.classList.remove('over');
    const item = dragged;
    dragged = null;
    if (item) onDrop(item, nextCardId(list, e.clientY));
  };
}

const moveTo = blockId => (item, beforeId) => change((state, links, tabs) => {
  const block = state.blocks.find(b => b.id === blockId);
  if (!block || (item.cardId && item.cardId === beforeId)) return;
  let card;
  if (item.cardId) {
    card = findCard(state, item.cardId);
    for (const b of state.blocks) b.cards = b.cards.filter(c => c !== card);
  } else {
    const tab = tabs.find(t => t.id === item.tabId);
    if (!tab || Object.values(links).includes(tab.id)) return;
    card = { id: crypto.randomUUID(), url: tabUrl(tab), title: tab.title };
    links[card.id] = tab.id;
  }
  if (!card) return;
  const at = block.cards.findIndex(c => c.id === beforeId);
  block.cards.splice(at < 0 ? block.cards.length : at, 0, card);
});

const removeCard = cardId => change((state, links) => {
  for (const b of state.blocks) b.cards = b.cards.filter(c => c.id !== cardId);
  delete links[cardId];
});

function confirmRemove(cardId, title) {
  if (confirm(`Delete "${title}" from the board?`)) removeCard(cardId);
}

// An open tab just goes back to Unsorted; a closed one would be lost, so ask
dropZone(unsortedList, async item => {
  if (!item.cardId) return;
  const { state, links } = await update();
  const card = findCard(state, item.cardId);
  if (!card) return;
  if (links[card.id]) removeCard(card.id);
  else confirmRemove(card.id, card.title || card.url);
});

const moveBlock = (blockId, targetId, after) => change(state => {
  const block = state.blocks.find(b => b.id === blockId);
  if (!block || blockId === targetId) return;
  const rest = state.blocks.filter(b => b !== block);
  const at = rest.findIndex(b => b.id === targetId);
  if (at < 0) return;
  rest.splice(at + (after ? 1 : 0), 0, block);
  state.blocks = rest;
});

// A block is dragged by its header; it drops before or after another block
function makeSortable(section, head, blockId) {
  const isAfter = e => e.clientX > section.getBoundingClientRect().left + section.offsetWidth / 2;
  const clear = () => section.classList.remove('before', 'after');
  head.onmousedown = e => { head.draggable = !e.target.closest('input, button'); };
  head.ondragstart = e => {
    dragged = { blockId };
    e.dataTransfer.setData('text/plain', blockId);
    e.dataTransfer.setDragImage(section, 20, 20);
  };
  head.ondragend = () => { dragged = null; schedule(); };
  section.ondragover = e => {
    if (!dragged?.blockId || dragged.blockId === blockId) return;
    e.preventDefault();
    section.classList.toggle('after', isAfter(e));
    section.classList.toggle('before', !isAfter(e));
  };
  section.ondragleave = e => { if (!section.contains(e.relatedTarget)) clear(); };
  section.addEventListener('drop', e => {
    clear();
    if (!dragged?.blockId) return;
    e.preventDefault();
    const moved = dragged.blockId;
    dragged = null;
    moveBlock(moved, blockId, isAfter(e));
  });
}

function palette(block) {
  return el('div', { className: 'palette' }, ...COLORS.map(color => {
    const swatch = button('', color === 'none' ? 'No colour' : color, () => {
      paletteFor = null;
      change(state => {
        const b = state.blocks.find(x => x.id === block.id);
        if (b) b.color = color;
      });
    });
    swatch.className = 'swatch';
    swatch.dataset.color = color;
    swatch.setAttribute('aria-label', swatch.title);
    return swatch;
  }));
}

function blockSection(block, links, tabsById) {
  const name = el('input', { className: 'name', value: block.name });
  name.setAttribute('aria-label', 'Block name');
  name.onkeydown = e => { if (e.key === 'Enter') name.blur(); };
  name.onblur = () => {
    const value = name.value.trim();
    if (!value || value === block.name) { name.value = block.name; setTimeout(render, 300); return; }
    change(state => {
      const b = state.blocks.find(x => x.id === block.id);
      if (b) b.name = value;
    });
  };

  const openAll = async () => {
    const failed = [];
    await change(async (state, links) => {
      for (const card of state.blocks.find(b => b.id === block.id)?.cards || []) {
        if (!links[card.id]) {
          try { links[card.id] = (await api.tabs.create({ url: card.url, active: false })).id; }
          catch { failed.push(card.title || card.url); }
        }
      }
    });
    if (failed.length) alert('These pages could not be reopened:\n' + failed.join('\n'));
  };
  const remove = () => {
    if (!confirm(`Delete the block "${block.name}" and its ${block.cards.length} saved link(s)? Open tabs will stay open.`)) return;
    change((state, links) => {
      const b = state.blocks.find(x => x.id === block.id);
      b?.cards.forEach(c => delete links[c.id]);
      state.blocks = state.blocks.filter(x => x !== b);
    });
  };

  const list = el('ul', { className: 'cards' });
  const found = block.cards.filter(c => matches(c.name || '', c.title, c.url));
  for (const card of found) {
    const li = cardItem({
      title: card.name || card.title, url: card.url,
      hint: card.name ? `${card.title || ''}\n${card.url}` : card.url,
      liveIcon: tabsById.get(links[card.id])?.favIconUrl, open: Boolean(links[card.id]),
      drag: { cardId: card.id }, onClick: () => openCard(card.id), onRename: li => editName(li, card),
      onX: () => confirmRemove(card.id, card.name || card.title || card.url), xTitle: 'Delete card'
    });
    li.dataset.id = card.id;
    list.append(li);
  }
  dropZone(list, moveTo(block.id));

  const head = el('div', { className: 'head', title: 'Drag to move the block' },
      el('span', { className: 'grip', textContent: '⠿' }), name,
      button('Colour', 'Background colour', () => {
        paletteFor = paletteFor === block.id ? null : block.id;
        render();
      }),
      button('Open', 'Open all tabs in this block', openAll),
      button('Delete', 'Delete this block', remove));
  const section = el('section', { className: 'block' }, head,
    ...(paletteFor === block.id ? [palette(block)] : []), list);
  section.dataset.color = block.color || 'none';
  section.hidden = query() !== '' && found.length === 0;
  makeSortable(section, head, block.id);
  return section;
}

async function render() {
  // no re-render while a card is dragged or a name is being typed
  if (dragged || typing()) return;
  const { state, links, tabs } = await update();
  if (dragged || typing()) return;

  const tabsById = new Map(tabs.map(t => [t.id, t]));
  const taken = new Set(Object.values(links));
  const free = tabs.filter(t => isSortable(t) && !taken.has(t.id));
  $('#count').textContent = `(${free.length})`;
  const found = free.filter(t => matches(t.title, tabUrl(t)));
  $('#unsorted').hidden = query() !== '' && found.length === 0;
  unsortedList.replaceChildren(...found.map(t => cardItem({
    title: t.title, url: tabUrl(t), liveIcon: t.favIconUrl, open: true, drag: { tabId: t.id },
    onClick: () => focusTab(t.id), onX: () => api.tabs.remove(t.id), xTitle: 'Close tab'
  })));

  blocksEl.replaceChildren(
    ...state.blocks.map(b => blockSection(b, links, tabsById)),
    el('button', {
      className: 'add', textContent: '+ New block', hidden: query() !== '',
      onclick: () => change(s => { s.blocks.push({ id: crypto.randomUUID(), name: 'New block', cards: [] }); })
    }));
}

$('#export').onclick = async () => {
  const { state } = await update();
  const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
  el('a', { href: url, download: 'tab-board.json' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// Keep only the fields we know and assign new ids
function parseBoard(text) {
  const data = JSON.parse(text);
  return data.blocks.map(b => ({
    id: crypto.randomUUID(),
    name: String(b.name),
    color: COLORS.includes(b.color) ? b.color : 'none',
    cards: b.cards
      .filter(c => canImportUrl(c.url))
      .map(c => ({
        id: crypto.randomUUID(), url: c.url, title: String(c.title || c.url),
        ...(c.name ? { name: String(c.name) } : {})
      }))
  }));
}

const file = $('#file');
$('#import').onclick = () => file.click();
file.onchange = async () => {
  const chosen = file.files[0];
  file.value = '';
  if (!chosen) return;
  let blocks;
  try { blocks = parseBoard(await chosen.text()); }
  catch { alert('Could not read the file: it is not a board backup.'); return; }
  if (!confirm('Replace the current board with the file? Open tabs will stay open.')) return;
  await change((state, links) => {
    state.blocks = blocks;
    for (const key in links) delete links[key];
  });
  schedule();
};

search.oninput = schedule;
for (const event of ['onCreated', 'onUpdated', 'onRemoved', 'onReplaced']) api.tabs[event]?.addListener(schedule);
api.storage.onChanged.addListener(schedule);
render();
