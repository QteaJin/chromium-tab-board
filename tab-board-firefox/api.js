// Firefox uses Promise-based browser APIs; modern Chromium uses chrome.
export const isFirefox = typeof globalThis.browser?.runtime?.getURL === 'function'
  && globalThis.browser.runtime.getURL('').startsWith('moz-extension:');
export const api = isFirefox ? globalThis.browser : globalThis.chrome;

export const canImportUrl = url => typeof url === 'string'
  && /^(https?|file|chrome|chrome-extension|about|moz-extension):/i.test(url);
