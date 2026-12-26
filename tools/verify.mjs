import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { fixedHTML } from './history.mjs';
import { offlineHTML } from './offline.mjs';
import { isAllowedPreviewFile } from './preview.mjs';
import { validateDirectoryNames } from './directory-names.mjs';

const { messages, UI_TEXT, matchLanguage, detectLanguage, uiText } = createRequire(import.meta.url)('../locales.js');
const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');

test('no duplicate HTML id attributes', () => {
  const page = read('index.html');
  const ids = [...page.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.deepEqual(dupes, []);
});

test('manual update instructions require a visible update control', () => {
  const page = read('index.html');
  assert.match(page, /id="update"[^>]*hidden[^>]*>[^<]*<\/button>\s*<p data-text="browserUpdates"/);
  assert.match(read('style.css'), /#update\[hidden\]\s*\{\s*display:\s*none/);
  assert.match(page, /id="offline"[\s\S]*?<\/a>\s*<p data-text="downloadHelp"/);
  assert.doesNotMatch(read('offline.html'), /data-text="(?:updates|browserUpdates|downloadHelp)"/);
});

test('18 shell languages and complete 18-language UI translations', () => {
  assert.equal(Object.keys(messages).length, 18);
  assert.equal(Object.keys(UI_TEXT).length, 18);
  for (const [lang, t] of Object.entries(messages)) {
    assert.equal(detectLanguage([lang]), lang);
    for (const field of Object.keys(messages.en)) assert.ok(t[field]?.trim(), lang + ' ' + field);
    for (const [, field] of read('index.html').matchAll(/data-text="([^"]+)"/g)) assert.ok(t[field], field);
  }
  assert.equal(detectLanguage(['pl-PL', 'pt-BR']), 'en');
  assert.equal(detectLanguage(['zh-Hant-CN']), 'zh-TW');
  assert.equal(detectLanguage(['zh-Hans-HK']), 'zh-CN');
  assert.equal(detectLanguage([], 'fr-CA'), 'fr');

  for (const lang of Object.keys(messages)) {
    const ui = UI_TEXT[lang];
    assert.ok(ui, 'Missing UI_TEXT locale: ' + lang);
    for (const key of Object.keys(UI_TEXT.en)) {
      if (key === 'samples') {
        assert.ok(Array.isArray(ui.samples) && ui.samples.length === 3, lang + ' samples');
      } else {
        assert.ok(ui[key]?.trim(), `Missing ${lang} UI key: ${key}`);
      }
    }
    for (const [, field] of read('index.html').matchAll(/data-ui="([^"]+)"/g)) {
      assert.ok(ui[field]?.trim(), `Missing ${lang} data-ui: ${field}`);
    }
  }
  assert.equal(uiText('ja').modeExif, UI_TEXT.ja.modeExif);
});

test('one portable file with same version, full license, and only R042 directory link', () => {
  const html = read('offline.html');
  assert.equal(html, offlineHTML(), 'Rebuild with node tools/offline.mjs');
  assert.ok(html.includes(read('LICENSE').trimEnd()));
  assert.match(read('version.js').trim(), /^const RELEASE = 'v(?:\d{3}|[1-9]\d{3,})';$/);
  assert.ok(html.includes(read('version.js').trim()));
  const stripped = html.replaceAll('href="https://peterkuo.github.io/webApps/"', '');
  assert.doesNotMatch(stripped, /(?:href|src)\s*=|goatcounter|google-site-verification/i);
  assert.doesNotMatch(read('style.css'), /@import\b|url\(/i);
  assert.match(read('index.html'), /href="\.\/offline\.html" download="film-carousel\.html"/);
});

test('R042 author byline is plain text and Help footer links to webApps', () => {
  const page = read('index.html');
  assert.match(page, /<span class="byline">by TaiOne<\/span>/);
  assert.match(page, /<footer>[\s\S]*href="https:\/\/peterkuo\.github\.io\/webApps\/"[\s\S]*href="\.\/LICENSE"/);
  assert.match(page, /<span class="beta-tag">· Beta<\/span>/);
});

test('keyboard shortcuts trigger the download link', () => {
  let keydown, calls = 0;
  runInNewContext(read('download.js'), {
    document: {
      addEventListener(type, fn) { if (type === 'keydown') keydown = fn; },
      getElementById(id) { assert.equal(id, 'offline'); return { click() { calls++; } }; }
    }
  });
  for (const [ctrlKey, metaKey] of [[false, true], [true, false], [false, false]]) {
    keydown({ ctrlKey, metaKey, key: 's', cancelable: true, preventDefault() {} });
  }
  assert.equal(calls, 2);
});

test('cache and home screen assets are local with no root-relative paths', () => {
  const files = new Set();
  const self = { registration: { scope: 'https://example.org/film-carousel/' }, addEventListener() {} };
  runInNewContext(read('sw.js') + '\nfor (const f of files) seen.add(f);',
    { self, seen: files, importScripts() {}, RELEASE: 'test' });
  for (const f of files) assert.ok(f.startsWith('./') && existsSync(f), f);
  for (const [, url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) assert.ok(files.has(url), url);
  assert.doesNotMatch(read('index.html'), /(?:href|src)="\/(?!\/)/);
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.scope, './');
  assert.equal(manifest.start_url, './');
  for (const icon of manifest.icons) assert.ok(files.has(icon.src), icon.src);
});

test('Help distinguishes browser and installed updates from fixed offline files', () => {
  const page = read('index.html');
  const file = read('offline.html');
  assert.match(page, /id="update".*data-text="checkUpdate"/);
  assert.match(page, /id="update"[\s\S]*?data-text="browserUpdates"[\s\S]*?id="offline"[\s\S]*?data-text="downloadHelp"/);
  assert.match(file, /data-text="fixedVersion"/);
  assert.doesNotMatch(file, /data-text="updates"|serviceWorker|location\.reload|id="offline"|id="update"|\bfetch\(/);
  for (const t of Object.values(messages)) {
    for (const key of ['checking', 'latest', 'updated', 'updateFailed', 'checkUpdate']) assert.ok(t[key]?.trim());
    assert.ok(t.updates.includes(t.checkUpdate) && t.downloadHelp.includes('HTML'));
    assert.ok(t.updates && t.browserUpdates && t.updates !== t.browserUpdates && t.fixedVersion.includes('HTML'));
  }
  assert.equal(messages['zh-TW'].checkUpdate, '檢查更新並安裝');
  assert.match(page, /<dialog\b(?:(?!<\/dialog>)[\s\S])*id="update"/);
  assert.match(messages['zh-TW'].fixedVersion, /即使連網也不會自動更新/);
});

test('a download keeps the blank HTML for the displayed release', async () => {
  const file = read('offline.html');
  for (const match of [true, false]) {
    const link = { href: './offline.html' };
    const urls = [];
    runInNewContext(read('version.js') + '\n' + read('download.js'), {
      document: { getElementById: () => link, addEventListener() {} },
      installedMode: true, window: { caches: {} }, navigator: { serviceWorker: { ready: Promise.resolve({ scope: 'https://example.org/app/' }) } },
      caches: {
        match: async (url, options) => {
          assert.equal(options.cacheName, 'webapp:https://example.org/app/:manual');
          return new Response(match ? file : file.replace(read('version.js').trim(), "const RELEASE = 'other';"));
        }
      },
      URL: { createObjectURL(blob) { urls.push(blob); return 'blob:snapshot'; } }
    });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(link.href, match ? 'blob:snapshot' : './offline.html');
    if (match) assert.equal(await urls[0].text(), file);
  }
});

test('opening and worker replacement keep the installed release until a manual request', async () => {
  const events = {}, calls = [], replies = [];
  let online = 2, installed = 2;
  const version = n => new Response("const RELEASE = 'v00" + n + "';");
  const cache = {
    match: async () => version(installed),
    addAll: async requests => {
      calls.push('install');
      assert.ok(requests.length > 5);
      if (online === 4) throw Error('incomplete download');
      installed = online;
    }
  };
  const self = {
    registration: { scope: 'https://example.org/app/' },
    addEventListener(type, fn) { events[type] = fn; }, skipWaiting() {}, clients: { claim() {} }
  };
  runInNewContext(read('sw.js'), {
    self, Request: class {},
    caches: { open: async () => cache, keys: async () => ['webapp:https://example.org/other/:manual'] },
    fetch: async url => { calls.push(url); return version(online); }
  });
  let ready;
  const event = { waitUntil(p) { ready = p; }, ports: [{ postMessage: n => replies.push(n) }] };
  for (const stage of ['install', 'activate']) {
    events[stage](event);
    await ready;
  }
  assert.deepEqual(calls, []);
  for (online of [2, 3, 4]) {
    events.message({ ...event, data: 'check-and-update' });
    await ready;
  }
  assert.deepEqual(calls, ['./version.js', './version.js', 'install', './version.js', 'install']);
  assert.deepEqual(replies, [2, 3, null]);
  assert.equal(installed, 3);
});

test('only a click checks for updates and custom photo prevents reload', async () => {
  for (const busy of [false, true]) {
    let checks = 0, reloads = 0;
    const hint = { dataset: { text: 'browserUpdates' } };
    const elements = { update: {}, updateStatus: { dataset: {} }, language: { addEventListener() {} } };
    const document = {
      documentElement: { lang: 'en' }, visibilityState: 'visible',
      getElementById: id => elements[id],
      querySelector: q => q === '[data-text="browserUpdates"]' ? hint : q === 'dialog' ? { open: true } : null
    };
    const active = {
      postMessage(message, [port]) {
        assert.equal(message, 'check-and-update');
        checks++;
        port.postMessage(10);
      }
    };
    const navigator = { standalone: true, serviceWorker: { controller: active, register: async () => ({}), ready: Promise.resolve({ active }) } };
    runInNewContext(read('site.js'), {
      document, navigator, messages, RELEASE: 'v009',
      window: { filmCarouselCanUpdate: () => !busy },
      matchLanguage, URLSearchParams, MessageChannel, setTimeout, clearTimeout,
      location: { protocol: 'https:', search: '', reload: () => reloads++ }
    });
    assert.equal(hint.dataset.text, 'updates');
    assert.equal(hint.textContent, messages.en.updates);
    assert.equal(checks, 0);
    await elements.update.onclick();
    assert.equal(checks, 1);
    assert.equal(reloads, busy ? 0 : 1);
    assert.equal(elements.updateStatus.textContent, messages.en.updated);
  }
});

test('reserve extra space below the top inset', () => {
  assert.match(read('index.html'), /viewport-fit=cover/);
  const css = read('style.css');
  assert.match(css, /calc\(env\(safe-area-inset-top,\s*0px\) \+ var\(--top-gap\)\)/);
  assert.match(css, /--top-gap:\s*[1-9]\d*px/);
});

test('localized public directory names', () => {
  const names = JSON.parse(read('tools/directory-names.json'));
  assert.deepEqual(Object.keys(names).sort(), Object.keys(messages).sort());
  validateDirectoryNames(names, 'film-carousel');
});

test('browser launches advance independently from installed windows, including offline retries', async () => {
  const scope = 'https://example.org/film-carousel/';
  const events = {}, state = { manual: 1, browser: 1 };
  let online = 2, checks = 0, broken = false;
  const version = n => new Response("const RELEASE = 'v00" + n + "';");
  const mode = key => key.split(':').at(-1);
  const caches = {
    open: async key => ({
      match: async () => version(state[mode(key)]),
      addAll: async () => { if (broken) throw Error('offline'); state[mode(key)] = online; }
    }),
    match: async (file, { cacheName }) => new Response('<head></head><script src="./app.js"></script>' + state[mode(cacheName)])
  };
  const self = { registration: { scope }, addEventListener(k, fn) { events[k] = fn; } };
  runInNewContext(read('sw.js'), {
    self, caches, Request: class {}, Response, URL, setTimeout, clearTimeout,
    fetch: async () => { checks++; return version(online); }
  });
  async function open(search) {
    let result;
    events.fetch({ request: { url: scope + search, mode: 'navigate', method: 'GET' }, respondWith(p) { result = p; } });
    return (await result).text();
  }
  assert.match(await open('?lang=ja'), /navigator.standalone/);
  assert.match(await open('?__launch=installed'), /__assets=installed.*1$/);
  assert.equal(checks, 0);
  assert.match(await open('?__launch=browser'), /__assets=browser.*2$/);
  assert.equal(checks, 1);
  online = 3; broken = true;
  assert.match(await open('?__launch=browser'), /__assets=browser.*2$/);
  assert.equal(checks, 2);
  broken = false;
  assert.match(await open('?__launch=installed'), /__assets=installed.*1$/);
  assert.equal(checks, 2);
  assert.match(await open('?__launch=browser'), /__assets=browser.*3$/);
  assert.deepEqual(state, { manual: 1, browser: 3 });
});

test('one public GoatCounter visit, isolated from private URLs and offline use', () => {
  const entry = 'https://peterkuo.github.io/film-carousel/';
  const code = read('site.js').split('// Count public page visits only.')[1].split('// End page count.')[0];
  function simulate(url, online = true, frame = false) {
    const hits = [], handlers = new Set();
    const document = {
      visibilityState: 'hidden', title: 'private',
      addEventListener: (_, fn) => handlers.add(fn),
      removeEventListener: (_, fn) => handlers.delete(fn)
    };
    const self = {};
    runInNewContext(code.slice(code.indexOf('\n')), {
      location: new URL(url), navigator: { onLine: online }, window: { self, top: frame ? {} : self },
      document, fetch: (u, options) => { hits.push([new URL(u), options]); return Promise.reject(Error('blocked')); }
    });
    assert.equal(hits.length, 0);
    document.visibilityState = 'visible';
    for (let i = 0; i < 2; i++) for (const fn of handlers) fn();
    return hits;
  }
  for (const suffix of ['?lang=ja&photo=secret#hash', 'index.html']) {
    const hits = simulate(entry + suffix);
    assert.equal(hits.length, 1);
    const [[u, options]] = hits;
    assert.equal(u.origin + u.pathname, 'https://taione.goatcounter.com/count');
    assert.deepEqual([...u.searchParams.keys()], ['p', 't', 'rnd']);
    assert.equal(u.searchParams.get('p'), '/film-carousel/');
    assert.equal(u.searchParams.get('t'), 'film-carousel');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'origin');
  }
  for (const addr of ['file:///film-carousel/index.html', 'http://localhost/film-carousel/',
    'https://example.org/film-carousel/', entry + 'other.html', entry + 'offline.html', entry + 'nested/']) {
    assert.equal(simulate(addr).length, 0);
  }
  assert.equal(simulate(entry, false).length, 0);
  assert.equal(simulate(entry, true, true).length, 0);
});

test('history stays on demand, separate from offline files and automatic upgrades', () => {
  const page = read('index.html'), worker = read('sw.js');
  assert.match(page, /<dialog\b[^>]*aria-labelledby="guide"[\s\S]*?id="versions"[\s\S]*?<\/dialog>/);
  assert.match(page, /src="\.\/versions\.js"/);
  assert.ok(worker.includes("'./versions.js'"));
  assert.doesNotMatch(worker, /\.\/history\//);
  assert.doesNotMatch(read('offline.html'), /id="versions"|\.\/history\/|src="\.\/versions\.js"/);
  for (const t of Object.values(messages)) {
    for (const key of ['pastTitle', 'pastCurrent', 'pastHint', 'openPast', 'savePast', 'pastAll',
      'pastLoading', 'pastEmpty', 'pastUnavailable']) assert.ok(t[key]?.trim(), key);
  }
});

test('archive index is complete, newest first, with isolated, fixed, licensed copies', () => {
  const rows = JSON.parse(read('history/index.json'));
  const blocked = JSON.parse(read('tools/blocked-versions.json'));
  assert.ok(Array.isArray(rows) && Array.isArray(blocked));
  const files = ['index.json'];
  let previous = Infinity;
  for (const version of blocked) assert.match(version, /^v\d{3,}$/);
  for (const { version, date, commit } of rows) {
    assert.match(version, /^v\d{3,}$/);
    assert.ok(!blocked.includes(version), version + ' is blocked');
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(commit, /^[0-9a-f]{40}$/);
    const number = Number(version.slice(1));
    assert.ok(number > 0 && number < previous);
    previous = number;
    const file = version + '.html';
    files.push(file);
    const html = read('history/' + file);
    assert.ok(html.includes("const RELEASE = '" + version + "';"));
    assert.match(html, /Content-Security-Policy.*default-src 'none'/);
    assert.match(html, /MIT License/);
    assert.doesNotMatch(html, /serviceWorker|goatcounter|indexedDB|sessionStorage|\bfetch\s*\(/i);
    for (const call of html.matchAll(/localStorage\.\w+\((.*)/g)) {
      assert.ok(call[1].startsWith("'archive:film-carousel:" + version + ":' + "), file);
    }
  }
  assert.deepEqual(readdirSync('history').sort(), files.sort());
});

test('archive builder refuses networked, unlicensed or unsupported storage copies', () => {
  const html = read('offline.html'), license = read('LICENSE');
  const version = html.match(/const RELEASE = '(v\d+)';/)[1];
  assert.match(fixedHTML(html, version, license), /Content-Security-Policy/);
  assert.throws(() => fixedHTML(html + 'fetch(url)', version, license));
  assert.throws(() => fixedHTML(html, version, ''));
  assert.throws(() => fixedHTML(html + 'localStorage.clear()', version, license));
});

test('preview server allows every local asset referenced by index.html and sw.js', () => {
  const files = new Set();
  const self = { registration: { scope: 'https://example.org/film-carousel/' }, addEventListener() {} };
  runInNewContext(read('sw.js') + '\nfor (const f of files) seen.add(f);',
    { self, seen: files, importScripts() {}, RELEASE: 'test' });
  for (const [, url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) files.add(url);
  for (const f of files) {
    if (f === './') continue;
    const rel = f.replace(/^\.\//, '');
    assert.ok(isAllowedPreviewFile(rel), 'preview.mjs must allow ' + rel);
  }
});

test('JPEG EXIF parser stays local and rejects malformed buffers safely', () => {
  const makeStub = () => {
    const noop = () => {};
    const fakeEl = () => ({
      classList: { toggle: noop, add: noop, remove: noop, contains: () => false },
      addEventListener: noop,
      setAttribute: noop,
      getAttribute: () => null,
      replaceChildren: noop,
      appendChild: noop,
      append: noop,
      querySelector: () => fakeEl(),
      querySelectorAll: () => [],
      getContext: () => new Proxy({}, {
        get: (_, prop) => {
          if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
            return () => ({ addColorStop: noop });
          }
          if (prop === 'getImageData') {
            return () => ({ data: new Uint8ClampedArray(16) });
          }
          return noop;
        }
      }),
      toDataURL: () => 'data:image/png;base64,',
      style: {},
      dataset: {}
    });
    const win = { addEventListener: noop, matchMedia: () => ({ matches: false }) };
    runInNewContext(read('app.js'), {
      window: win,
      document: {
        documentElement: { lang: 'en', dir: 'ltr' },
        title: '',
        getElementById: () => fakeEl(),
        createElement: () => fakeEl(),
        querySelector: () => fakeEl(),
        querySelectorAll: () => [],
        addEventListener: noop,
        createTextNode: s => s
      },
      navigator: { languages: ['en'], language: 'en' },
      location: { search: '', protocol: 'https:', origin: 'https://peterkuo.github.io', pathname: '/film-carousel/' },
      localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
      URLSearchParams, DataView, ArrayBuffer, Uint8Array, Math, Number, String, JSON,
      Date, setTimeout, clearTimeout,
      messages, UI_TEXT, matchLanguage, detectLanguage, uiText, RELEASE: 'v001'
    });
    return { parse: win.filmCarouselParseExif, formatDate: win.filmCarouselFormatDate };
  };
  const { parse, formatDate } = makeStub();
  assert.equal(parse(null), null);
  assert.equal(parse(new Uint8Array([1, 2, 3]).buffer), null);
  assert.equal(formatDate('2026:12:25 09:30:00'), "'26 12 25");
  assert.equal(formatDate('2025-01-09'), "'25 01 09");
  assert.equal(formatDate('bad-date'), '');

  // Build a minimal valid JPEG with APP1 Exif (LE: Make=FUJIFILM, Model=X100VI, FNumber=2.0, Exposure=1/500, ISO=400, Focal=23, DateTimeOriginal)
  const buf = new ArrayBuffer(260);
  const v = new DataView(buf);
  v.setUint16(0, 0xFFD8, false);
  v.setUint16(2, 0xFFE1, false);
  v.setUint16(4, 250, false);
  // "Exif\0\0"
  [0x45, 0x78, 0x69, 0x66, 0x00, 0x00].forEach((b, i) => v.setUint8(6 + i, b));
  const t = 12;
  v.setUint16(t, 0x4949, false); // little-endian
  v.setUint16(t + 2, 42, true);
  v.setUint32(t + 4, 8, true); // IFD0 at t+8
  // IFD0: 3 entries (Make, Model, ExifIFDPtr)
  v.setUint16(t + 8, 3, true);
  const writeEntry = (off, tag, type, count, val, isU16) => {
    v.setUint16(off, tag, true);
    v.setUint16(off + 2, type, true);
    v.setUint32(off + 4, count, true);
    if (isU16) v.setUint16(off + 8, val, true);
    else v.setUint32(off + 8, val, true);
  };
  const makeOff = 56, modelOff = 68, exifIfdOff = 80;
  writeEntry(t + 10, 0x010F, 2, 9, makeOff);
  writeEntry(t + 22, 0x0110, 2, 7, modelOff);
  writeEntry(t + 34, 0x8769, 4, 1, exifIfdOff);
  [...'FUJIFILM\0'].forEach((ch, i) => v.setUint8(t + makeOff + i, ch.charCodeAt(0)));
  [...'X100VI\0'].forEach((ch, i) => v.setUint8(t + modelOff + i, ch.charCodeAt(0)));
  // ExifIFD: 5 entries
  v.setUint16(t + exifIfdOff, 5, true);
  const expOff = 152, fOff = 160, focOff = 168, dateOff = 176;
  writeEntry(t + exifIfdOff + 2, 0x829A, 5, 1, expOff);
  writeEntry(t + exifIfdOff + 14, 0x829D, 5, 1, fOff);
  writeEntry(t + exifIfdOff + 26, 0x8827, 3, 1, 400, true);
  writeEntry(t + exifIfdOff + 38, 0x920A, 5, 1, focOff);
  writeEntry(t + exifIfdOff + 50, 0x9003, 2, 20, dateOff);
  v.setUint32(t + expOff, 1, true); v.setUint32(t + expOff + 4, 500, true);
  v.setUint32(t + fOff, 20, true); v.setUint32(t + fOff + 4, 10, true);
  v.setUint32(t + focOff, 23, true); v.setUint32(t + focOff + 4, 1, true);
  [...'2026:12:25 09:30:00\0'].forEach((ch, i) => v.setUint8(t + dateOff + i, ch.charCodeAt(0)));

  const parsed = parse(buf);
  assert.deepEqual({ ...parsed }, {
    camera: 'FUJIFILM X100VI',
    focal: '23mm',
    aperture: 'f/2.0',
    shutter: '1/500s',
    iso: 'ISO 400',
    date: "'26 12 25"
  });
});

test('R2 baseline: design tokens, reduced-motion, OG meta, R053 share, error hatch & schemaVersion', () => {
  const page = read('index.html');
  const css = read('style.css');
  const js = read('app.js');

  for (const token of ['--bg:', '--surface:', '--ink:', '--accent:', '--line:', '--radius:', '--tap-min:']) {
    assert.ok(css.includes(token), 'Missing design token: ' + token);
  }
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /:focus-visible/);
  assert.match(page, /<meta property="og:type" content="website">/);
  assert.match(page, /<meta property="og:title" content="FilmCarousel">/);
  assert.match(page, /<meta property="og:description" content="[^"]+"/);
  assert.match(page, /id="btnShareLink"/);
  assert.match(page, /id="shareAppBtn"/);
  assert.match(page, /id="errorBanner"[^>]*hidden/);
  assert.match(page, /id="toast"[^>]*popover="manual"/);
  assert.match(page, /<details[^>]*id="detailsExif"/);
  assert.match(page, /id="sliderPanY"/);
  assert.match(js, /PREFS_SCHEMA_VERSION\s*=\s*1/);
  assert.match(js, /unhandledrejection/);
  assert.match(js, /window\.addEventListener\('error'/);
  assert.match(js, /e\.key === '\?'/);
  assert.match(js, /e\.key === 'Escape'/);
  assert.match(js, /1800/);

  // Verify loadPrefs safely falls back on corrupt/non-object JSON and migrates legacy showRedDot
  const testLoadPrefs = stored => {
    const noop = () => {};
    const fakeEl = () => ({
      classList: { toggle: noop, add: noop, remove: noop, contains: () => false },
      addEventListener: noop,
      setAttribute: noop,
      getAttribute: () => null,
      replaceChildren: noop,
      appendChild: noop,
      append: noop,
      querySelector: () => fakeEl(),
      querySelectorAll: () => [],
      getContext: () => new Proxy({}, {
        get: (_, prop) => {
          if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop: noop });
          if (prop === 'getImageData' || prop === 'createImageData') return () => ({ data: new Uint8ClampedArray(16) });
          return noop;
        }
      }),
      toDataURL: () => 'data:image/png;base64,',
      style: { setProperty: noop },
      dataset: {}
    });
    const win = { addEventListener: noop, matchMedia: () => ({ matches: false }) };
    runInNewContext(js, {
      window: win,
      document: {
        documentElement: { lang: 'en', dir: 'ltr', style: { setProperty: noop } },
        title: '',
        getElementById: () => fakeEl(),
        createElement: () => fakeEl(),
        querySelector: () => fakeEl(),
        querySelectorAll: () => [],
        addEventListener: noop,
        createTextNode: s => s
      },
      navigator: { languages: ['en'], language: 'en' },
      location: { search: '', protocol: 'https:', origin: 'https://peterkuo.github.io', hostname: 'peterkuo.github.io', pathname: '/film-carousel/' },
      localStorage: { getItem: k => k === 'film-carousel.prefs' ? stored : null, setItem: noop, removeItem: noop },
      history: { go: noop },
      URLSearchParams, DataView, ArrayBuffer, Uint8Array, Math, Number, String, JSON,
      Date, setTimeout, clearTimeout,
      messages, UI_TEXT, matchLanguage, detectLanguage, uiText, RELEASE: 'v003'
    });
    return win.filmCarouselLoadPrefs();
  };
  assert.equal(testLoadPrefs('{corrupt').frameStyle, 'leica');
  assert.equal(testLoadPrefs('{corrupt').showArchiveMark, false);
  assert.equal(testLoadPrefs('null').brandAccent, 'leica');
  assert.equal(testLoadPrefs('[]').carouselPages, 3);
  assert.equal(testLoadPrefs(JSON.stringify({ showRedDot: false, frameStyle: 'dark' })).brandAccent, 'none');
  assert.equal(testLoadPrefs(JSON.stringify({ schemaVersion: 1, brandAccent: 'hasselblad', filmGrain: 42 })).filmGrain, 42);
  assert.equal(testLoadPrefs(JSON.stringify({ schemaVersion: 1, brandAccent: 'hasselblad', filmGrain: 999 })).filmGrain, 100);
});
