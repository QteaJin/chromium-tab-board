# Tab Board by Topic

A Chromium extension that turns your open tabs into a board: drag them into topic blocks such as *Work*, *Learning* or *Personal* and see everything on one screen. No server, no account. Your data stays in your browser.

Works in Chrome, Edge, Brave, Opera and Vivaldi (Manifest V3). Current version: **0.5.1**.

![Tab Board with Unsorted tabs and three colored topic blocks](docs/board.png)

*The screenshot uses demo data.*

## Features

- **Topic blocks.** Work, Learning and Personal by default. Add blocks with **+ New block**, rename them by clicking the title, delete them with **Delete**.
- **Colours.** Pick a soft background colour for each block with **Colour** (5 colours or none).
- **Drag and drop.** Move cards between blocks and reorder them. Reorder blocks by dragging the block title.
- **Unsorted column.** All open tabs that are not on the board yet. **×** here closes the tab.
- **Saved links.** If you close a tab, its card stays on the board (dashed outline). Click it to open the page again.
- **Open all.** The **Open** button of a block opens every tab in it.
- **Search** by title or address.
- **Export / Import.** Back up the board to `tab-board.json` and restore it, for example on another computer.

## Installation

The extension is not in the Chrome Web Store, so you install it as an unpacked extension. It takes about a minute.

### 1. Get the files

With git:

```bash
git clone https://github.com/QteaJin/chromium-tab-board.git
```

Or click **Code → Download ZIP** on the GitHub page and unzip the archive.

### 2. Load the extension

1. Open the extensions page:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
   - Brave: `brave://extensions`
2. Turn on **Developer mode** (top right corner).
3. Click **Load unpacked**.
4. Select the **`tab-board-ext`** folder inside the project (not the repository root).

### 3. Pin the icon

Click the puzzle-piece icon in the toolbar and pin **Tab Board by Topic**. Clicking the icon opens the board.

> **Keep the folder.** Do not move or delete `tab-board-ext` after installing, or the extension will stop working. Loading the same files from a different folder creates a new extension with an empty board.

## Updating

1. Replace the files in the extension folder (`git pull` or unzip a new archive over it).
2. On the extensions page, click the reload icon on the Tab Board card.
3. Reload the board page.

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
| Reorder blocks | Drag the block header |

Blocks are laid out three per row (two below 1100 px, one below 700 px).

## Backup and transfer

**Export** saves the board as `tab-board.json`. **Import** loads such a file and **replaces the whole board**; open tabs stay open. Use this to move your board to another computer.

The file contains your links, so `tab-board.json` is listed in `.gitignore` and will not be committed.

## Where data is stored

- **Board** (blocks, colours, titles, addresses): `chrome.storage.local` in your browser profile. It is removed if you uninstall the extension.
- **Card → open tab links**: `chrome.storage.session`. After a browser restart they are restored by matching addresses.
- There is no sync between computers. Use Export / Import.

## Permissions

| Permission | Why |
| --- | --- |
| `tabs` | List, switch to and open tabs |
| `storage` | Save the board |
| `favicon` | Show site icons on cards |

The extension makes no network requests of its own.

## Project structure

| File | Purpose |
| --- | --- |
| `tab-board-ext/manifest.json` | Manifest V3 |
| `tab-board-ext/background.js` | Opens the board on icon click, watches tabs |
| `tab-board-ext/store.js` | State and card-to-tab matching (writes under `navigator.locks`) |
| `tab-board-ext/board.html`, `board.css` | Markup and styles |
| `tab-board-ext/board.js` | Rendering, drag and drop, export and import |
| `tab-board-ext/icon128.png` | Icon |
| `docs/` | README images |

## Limitations

- A card follows its tab: if you navigate to another site, the card changes too.
- Only the address and title are saved, not scroll position or form data.
- Incognito tabs are not shown.

## Ideas

- Keyboard shortcut to open the board.
- "Close all tabs of a block" without deleting the cards.
- Sync between computers.
