/* テスト用の共通部品：jsdom でページを開く（外部 script は中身を埋めこむ） */
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
function inline(html) {
  return html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => '<script>' + read(src).replace(/<\/script/gi, '<\\/script') + '</script>');
}
const BASE = 'https://example.github.io/stamp/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
/* opts: { file, hash, search, storage:{k:v}, config (object|string|null), fetchFail, noStorage } */
function open(opts) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push('jsdomError: ' + e.message));
  vc.on('error', e => errors.push('console.error: ' + e));
  const html = inline(read(opts.file || 'index.html'));
  const dom = new JSDOM(html, {
    url: BASE + (opts.page || '') + (opts.search || '') + (opts.hash || ''), runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      if (opts.noStorage) Object.defineProperty(w, 'localStorage', { get() { throw new Error('SecurityError'); } });
      else if (opts.storage) for (const k in opts.storage) w.localStorage.setItem(k, opts.storage[k]);
      w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
      w.HTMLElement.prototype.scrollIntoView = function () {};
      w.scrollTo = () => {};
      w.alert = m => { (w.__alerts = w.__alerts || []).push(String(m)); };
      w.confirm = () => true;
      w.print = () => { w.__printed = (w.__printed || 0) + 1; };
      w.open = (u) => { (w.__opened = w.__opened || []).push(u); return null; };
      w.fetch = async (u) => {
        (w.__fetched = w.__fetched || []).push(String(u));
        if (opts.fetchFail || opts.config == null) throw new TypeError('Failed to fetch');
        const body = typeof opts.config === 'string' ? opts.config : JSON.stringify(opts.config);
        const st = opts.httpStatus || 200;
        return { ok: st < 300, status: st, text: async () => body, json: async () => JSON.parse(body) };
      };
    }
  });
  return { dom, w: dom.window, doc: dom.window.document, errors };
}
function results() {
  const out = [];
  const ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m);
  return { out, ok };
}
module.exports = { open, sleep, results, read, ROOT, BASE, inline };
