# Tab Board by Topic

A Firefox and Chromium extension that turns your open tabs into a board: drag them into topic blocks such as *Work*, *Learning* or *Personal* and see everything on one screen. No server, no account. Your data stays in your browser.

Works in Chrome, Edge, Brave, Opera and Vivaldi, and targets Firefox 140+ (Manifest V3). Current version: **0.7.0**.

![Tab Board with Unsorted tabs and three colored topic blocks](docs/board.png)

*The screenshot uses demo data.*

## Features

- **Topic blocks.** Work, Learning and Personal by default. Add blocks with **+ New block**, rename them by clicking the title, delete them with **Delete**.
- **Colours.** Pick a soft background colour for each block with **Colour** (5 colours or none).
- **Drag and drop.** Move cards between blocks and reorder them. Reorder blocks by dragging the block title.
- **Unsorted column.** All open tabs that are not on the board yet. **×** here closes the tab.
- **Saved links.** If you close a tab, its card stays on the board (dashed outline). Click it to open the page again.
- **Open all.** The **Open** button of a block opens every tab in it.
- **Custom link names.** Hover over a card in a block and click **✎**. The name stays when the tab goes to another address.
- **Search** by name, title or address. Blocks with no matches are hidden.
- **Export / Import.** Back up the board to `tab-board.json` and restore it, for example on another computer.

## Installation

The extension is not published in a browser add-on store. Use the instructions for your browser below.

### 1. Get the files

With git:

```bash
git clone https://github.com/QteaJin/chromium-tab-board.git
```

Or click **Code → Download ZIP** on the GitHub page and unzip the archive.

### 2. Load the extension — Chromium

1. Open the extensions page:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
   - Brave: `brave://extensions`
2. Turn on **Developer mode** (top right corner).
3. Click **Load unpacked**.
4. Select the **`tab-board-ext`** folder inside the project (not the repository root).

### 3. Load the extension — Firefox 140+

1. Get the files (step 1) and keep the folder in a permanent place.
2. In Firefox, open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on…** and select `tab-board-firefox/manifest.json`.
4. Click the extension icon (in the Extensions menu if needed).

This unsigned development build is temporary: Firefox unloads it when the browser exits. Export your board before restarting and import it after loading the extension again; do not rely on temporary add-on storage to survive removal or restart. A permanent installation in standard Firefox requires a Mozilla-signed add-on; this build is not signed.

### 4. Pin the icon

Click the puzzle-piece icon in the toolbar and pin **Tab Board by Topic**. Clicking the icon opens the board.

> **Keep the folder.** Do not move or delete `tab-board-ext` after installing, or the extension will stop working. Loading the same files from a different folder creates a new extension with an empty board.

## Updating

1. Export a backup, then replace the files in the extension folder (`git pull` or unzip a new archive over it).
2. On the extensions page, click the reload icon on the Tab Board card.
3. Reload the board page. In Firefox use **Reload** under the temporary add-on in `about:debugging`.

## Usage

| Action | How |
| --- | --- |
| Open the board | Click the toolbar icon |
| Put a tab in a block | Drag it from **Unsorted** into the block |
| Move a card | Drag it to another block or position |
| Switch to a tab | Click its card |
| Reopen a closed tab | Click its dashed card |
| Open all tabs of a block | **Open** in the block header |
| Remove a card from a block | **×** on the card, then confirm |
| Take a card off the board | Drag it to **Unsorted** (you are asked first if its tab is closed) |
| Rename a block | Click its title |
| Rename a link | **✎** on the card, **Enter** to save, **Esc** to cancel. Leave it empty to show the page title again |
| Reorder blocks | Drag the block header |

Blocks are laid out three per row (two below 1100 px, one below 700 px).

## Backup and transfer

**Export** saves the board as `tab-board.json`. **Import** loads such a file and **replaces the whole board**; open tabs stay open. Use this to move your board to another computer.

The file contains your links, so `tab-board.json` is listed in `.gitignore` and will not be committed.

## Where data is stored

- **Board** (blocks, colours, titles, custom names, addresses): `storage.local` in your browser profile. It is removed if you uninstall the extension.
- **Card → open tab links**: `storage.session`. After a browser restart they are restored by matching addresses.
- There is no sync between computers. Use Export / Import.

## Permissions

| Permission | Why |
| --- | --- |
| `tabs` | List, switch to and open tabs |
| `storage` | Save the board |
| `favicon` | Show site icons on cards (Chromium only) |

No account, telemetry or third-party favicon service. Chromium uses its internal favicon API. Firefox uses the icon URL provided by an open tab (the browser may request that image from its origin, without a referrer); closed cards and unavailable icons use a bundled placeholder.

## Project structure

| File | Purpose |
| --- | --- |
| `tab-board-ext/manifest.json` | Chromium Manifest V3 |
| `tab-board-firefox/` | Ready-to-load Firefox build |
| `tab-board-ext/api.js` | Cross-browser API and URL compatibility |
| `build-firefox.mjs` | Regenerate Firefox build from Chromium source |
| `tab-board-ext/background.js` | Opens the board on icon click, watches tabs |
| `tab-board-ext/store.js` | State and card-to-tab matching (writes under `navigator.locks`) |
| `tab-board-ext/board.html`, `board.css` | Markup and styles |
| `tab-board-ext/board.js` | Rendering, drag and drop, export and import |
| `tab-board-ext/icon128.png` | Icon |
| `docs/` | README images |

## Limitations

- A card follows its tab: if you navigate to another site, the card changes too.
- Only the address and title are saved, not scroll position or form data.
- Incognito/private tabs are not shown.
- Firefox prevents extensions from reopening privileged URLs (e.g. `about:config` and local files). Saved links are retained and an error is displayed; the rest of a block can still open. Firefox internal new-tab/home pages are excluded.
- Browser-specific internal links may not work when imported into another browser.
- Firefox containers are not preserved when reopening a closed card.

## Ideas

- Keyboard shortcut to open the board.
- "Close all tabs of a block" without deleting the cards.
- Sync between computers.

## Development and tests

Edit the shared source in `tab-board-ext/`, then run `node build-firefox.mjs` to rebuild the ready-to-load Firefox folder. No package install or compilation is required for either browser. Run `node --test tests/*.test.mjs` for the API and state regression tests. For actual browser verification, load each build and test toolbar launch, tab drag-and-drop, closing/reopening cards, colour changes, export/import, and restarting with a signed Firefox build.
