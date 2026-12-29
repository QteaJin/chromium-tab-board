import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const source = new URL('./tab-board-ext/', import.meta.url);
const target = new URL('./tab-board-firefox/', import.meta.url);
await mkdir(target, { recursive: true });
await cp(fileURLToPath(source), fileURLToPath(target), { recursive: true, force: true, filter: path => !path.endsWith('.md') });
const manifest = JSON.parse(await readFile(new URL('manifest.json', source), 'utf8'));
manifest.permissions = manifest.permissions.filter(p => p !== 'favicon');
manifest.background = { scripts: ['background.js'], type: 'module' };
manifest.browser_specific_settings = {
  gecko: {
    id: 'tab-board-by-topic@tab-organizer.local',
    strict_min_version: '140.0',
    data_collection_permissions: { required: ['none'] }
  }
};
await writeFile(new URL('manifest.json', target), JSON.stringify(manifest, null, 2) + '\n');
