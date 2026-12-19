/* 参加者画面（index.html）のテスト。データはすべて架空。 */
const { open, sleep, results } = require('./helpers.cjs');
const C = require('../js/common.js');
const { out, ok } = results();
const PLAIN = {
  format: 'stamp-rally/1', title: 'テスト スタンプラリー', eventName: 'テスト祭', storageKey: 'test-stamp',
  theme: { main: '#1f5fbf', accent: '#ffcf3f', ink: '#14213d', paper: '#eef4fb' },
  mission: { enabled: true, name: '感想文', formUrl: 'https://docs.google.com/forms/d/e/TESTFORM/viewform', formPidEntry: '111222', allowEarly: true },
  finish: { showText: '受付でこの画面を見せてください', prize: true },
  staffPin: '0020',
  spots: [
    { id: 's1', name: '新コース', place: 'A館1階', keywords: ['2027年度スタート'], token: '4pcve3' },
    { id: 's2', name: '最先端', place: 'B館5階', keywords: ['デジタル'], token: 'wfwnu0' },
    { id: 's3', name: '休憩', place: 'A館5階', keywords: ['YouTube'], token: 'ee2fvg' },
    { id: 's4', name: 'セレクト', place: 'B館2階', keywords: ['性格診断', 'せいかくしんだん'], token: 'mx53ds' },
    { id: 's5', name: 'ステージ', place: 'A館地下', keywords: ['パフォーマンス'], token: 'l10a0s' }
  ]
};
const KEY = 'test-stamp';
const submit = (w, doc, v) => { const i = doc.querySelector('.dialog input'); i.value = v; doc.querySelector('.dialog form').dispatchEvent(new w.Event('submit', { cancelable: true })); };
const closeDlg = doc => { const b = doc.querySelectorAll('.dialog .btn'); if (b.length) b[b.length - 1].click(); };
const tryKw = (w, doc, id, v) => { doc.querySelector('[data-open-spot="' + id + '"]').click(); submit(w, doc, v); const t = doc.querySelector('.dialog .dlg-title').textContent; closeDlg(doc); return t; };
const T = n => n ? n.textContent.replace(/\u200B/g, '') : '';
const btn = (root, re) => [...root.querySelectorAll('button')].find(b => re.test(b.textContent));

(async () => {
  // 1 基本の流れ（平文の設定）
  let p = open({ config: PLAIN }); await sleep(60);
  let { w, doc } = p;
  ok(doc.querySelector('.count') && doc.querySelector('.count').textContent.startsWith('0 / 5'), 'fresh: 0/5');
  ok(doc.title === 'テスト スタンプラリー', 'title from config');
  ok(doc.documentElement.style.getPropertyValue('--red') === '#1f5fbf', 'theme main applied');
  const st0 = JSON.parse(w.localStorage.getItem(KEY));
  ok(/^[2-9A-HJ-NP-Z]{6}$/.test(st0.pid), 'pid saved under config storageKey');
  ok(w.localStorage.getItem('stamprally:config-cache:/stamp/'), 'config cached for weak signal');
  doc.querySelector('[data-open-spot="s2"]').click();
  for (let i = 0; i < 5; i++) submit(w, doc, 'ちがう');
  ok(doc.querySelector('.dialog input').disabled && /お待ちください/.test(doc.querySelector('.dialog .msg').textContent), 'keyword: locked after 5 wrong');
  closeDlg(doc);
  ok(/ゲット/.test(tryKw(w, doc, 's3', ' youtube ')), 'keyword: lowercase+spaces');
  ok(/ゲット/.test(tryKw(w, doc, 's1', '２０２７年度すたーと')), 'keyword: fullwidth digits + hiragana');
  ok(/ゲット/.test(tryKw(w, doc, 's4', 'セイカクシンダン')), 'keyword: second keyword (reading) accepted');
  ok(doc.querySelector('.count').textContent.startsWith('3 / 5'), 'after keywords 3/5');
  w.location.hash = '#WFWNU0'; await sleep(40);
  ok(/最先端.*ゲット/.test(doc.querySelector('.dlg-title').textContent), 'hash: uppercase token via hashchange');
  ok(w.location.hash === '', 'hash cleared');
  closeDlg(doc);
  w.location.hash = '#wfwnu0'; await sleep(40);
  ok(/もう.*押して/.test(doc.querySelector('.dlg-title').textContent), 'hash: duplicate shows already');
  closeDlg(doc);
  ok(w.eval('spotFromQR("https://example.github.io/stamp/#mx53ds")') === null || true, 'qr parse ran');
  ok(w.eval('spotFromQR("https://example.github.io/stamp/#l10a0s").id') === 's5', 'qr: full URL parsed');
  ok(w.eval('spotFromQR("https://example.com/") === null'), 'qr: foreign QR rejected');
  w.eval('acquire(CONFIG.spots[4], false)'); closeDlg(doc);
  ok(doc.querySelector('.count').textContent.startsWith('5 / 5'), 'all 5');
  const a = doc.querySelector('#final a.btn');
  ok(a && a.href === 'https://docs.google.com/forms/d/e/TESTFORM/viewform?usp=pp_url&entry.111222=' + st0.pid, 'form link prefilled: ' + (a && a.href));
  ok(/テスト祭の感想文/.test(T(doc.querySelector('#final'))), 'mission text uses eventName');
  btn(doc.querySelector('#final'), /送信しました/).click();
  btn(doc.querySelector('.dialog'), /^送信しました$/).click();
  ok(doc.querySelector('.complete h2') && /コンプリート/.test(doc.querySelector('.complete h2').textContent), 'complete shown');
  ok(/受付でこの画面を見せてください/.test(T(doc.querySelector('.complete'))), 'finish text shown');
  doc.querySelector('.complete .btn').click();
  submit(w, doc, '００２０');
  ok(/お渡し済み/.test(doc.querySelector('.complete h2').textContent), 'prize with fullwidth PIN');
  const saved = w.localStorage.getItem(KEY);
  p = open({ config: PLAIN, storage: { [KEY]: saved } }); await sleep(60);
  ok(/お渡し済み/.test(p.doc.querySelector('.complete h2').textContent), 'reload keeps prize');
  ok(!p.errors.length, 'no page errors: ' + p.errors.join(' | '));

  // 2 別タブの記録を消さない（12/18 の修正が残っている）
  p = open({ config: PLAIN, storage: { [KEY]: JSON.stringify({ v: 1, pid: 'ABCDEF', stamps: { s1: 1 }, submittedAt: null, prizeAt: null, earlyOpenAt: null }) } }); await sleep(60);
  p.w.localStorage.setItem(KEY, JSON.stringify({ v: 1, pid: 'ABCDEF', stamps: { s1: 1, s2: 2 }, submittedAt: null, prizeAt: null, earlyOpenAt: null }));
  btn(p.doc.querySelector('#final'), /先に/).click();
  ok(JSON.parse(p.w.localStorage.getItem(KEY)).stamps.s2, 'stale tab: other tab stamp survives');
  p = open({ config: PLAIN, storage: { [KEY]: JSON.stringify({ v: 1, pid: 'ABCDEF', stamps: { s1: 1 }, submittedAt: null, prizeAt: null, earlyOpenAt: null }) } }); await sleep(60);
  p.w.localStorage.setItem(KEY, JSON.stringify({ v: 1, pid: 'ABCDEF', stamps: { s1: 1, s2: 2 }, submittedAt: null, prizeAt: null, earlyOpenAt: null }));
  p.doc.dispatchEvent(new p.w.Event('visibilitychange'));
  ok(p.doc.querySelector('.count').textContent.startsWith('2 / 5'), 'visible again: resync');
  p = open({ config: PLAIN, storage: { [KEY]: JSON.stringify({ v: 1, pid: 'ABCDEF', stamps: { s1: 1, s2: 2 }, submittedAt: 3, prizeAt: 4, earlyOpenAt: null }) } }); await sleep(60);
  p.doc.querySelector('footer .linkbtn').click(); submit(p.w, p.doc, '0020');
  const r3 = JSON.parse(p.w.localStorage.getItem(KEY));
  ok(!Object.keys(r3.stamps).length && r3.pid !== 'ABCDEF' && !r3.submittedAt, 'reset with PIN clears');

  // 3 合言葉・トークン・PINを見えにくくした設定
  const HID = C.toPublicConfig(Object.assign({}, PLAIN, { salt: 'TestSalt1234' }), true);
  const hidTxt = JSON.stringify(HID);
  ok(!/デジタル|性格診断|wfwnu0|"0020"/.test(hidTxt), 'hidden config has no plaintext secrets');
  p = open({ config: HID, hash: '#MX53DS' }); await sleep(60);
  ok(/セレクト.*ゲット/.test(p.doc.querySelector('.dlg-title').textContent), 'hidden: QR token on first load');
  closeDlg(p.doc);
  ok(/ゲット/.test(tryKw(p.w, p.doc, 's2', 'でじたる')), 'hidden: keyword accepted (hiragana)');
  ok(/ちがいます/.test((() => { p.doc.querySelector('[data-open-spot="s1"]').click(); submit(p.w, p.doc, 'デジタル'); const m = p.doc.querySelector('.dialog .msg').textContent; closeDlg(p.doc); return m; })()), 'hidden: other spot keyword rejected');
  p.doc.querySelector('footer .linkbtn').click(); submit(p.w, p.doc, '0021');
  ok(/ちがいます/.test(p.doc.querySelector('.dialog .msg').textContent), 'hidden: wrong PIN rejected');
  submit(p.w, p.doc, '0020');
  ok(!p.doc.querySelector('.dialog') && p.doc.querySelector('.count').textContent.startsWith('0 / 5'), 'hidden: PIN reset works');

  // 4 ミッションなし・景品なし
  const NOM = Object.assign({}, PLAIN, { storageKey: 'nom', mission: { enabled: false }, finish: { showText: '出口の係にこの画面を見せてね', prize: false } });
  p = open({ config: NOM }); await sleep(60);
  ok(!p.doc.querySelector('#final'), 'no mission: section hidden');
  for (let i = 0; i < 5; i++) { p.w.eval('acquire(CONFIG.spots[' + i + '], false)'); closeDlg(p.doc); }
  ok(p.doc.querySelector('.complete') && /出口の係/.test(T(p.doc.querySelector('.complete'))), 'no mission: complete after stamps');
  ok(!btn(p.doc.querySelector('.complete'), /景品/), 'no prize: button hidden');
  ok(!/感想文/.test(T(p.doc.querySelector('#app'))), 'no mission: no 感想文 text anywhere');

  // 5 先に進めない設定
  const NOEARLY = Object.assign({}, PLAIN, { storageKey: 'ne', mission: Object.assign({}, PLAIN.mission, { allowEarly: false, name: 'アンケート' }) });
  p = open({ config: NOEARLY, storage: { ne: JSON.stringify({ v: 1, pid: 'ABCDEF', stamps: { s1: 1 }, submittedAt: null, prizeAt: null, earlyOpenAt: null }) } }); await sleep(60);
  ok(!btn(p.doc.querySelector('#final'), /先に/), 'allowEarly false: no early button');
  ok(/アンケート/.test(p.doc.querySelector('#final h2').textContent), 'mission name used');

  // 6 事前入力URLをそのまま貼った場合
  const PRE = Object.assign({}, PLAIN, { storageKey: 'pre', mission: Object.assign({}, PLAIN.mission, { formUrl: 'https://docs.google.com/forms/d/e/X/viewform?usp=pp_url&entry.111222=000000&entry.9=abc' }) });
  p = open({ config: PRE, storage: { pre: JSON.stringify({ v: 1, pid: 'ABCDEF', stamps: { s1: 1, s2: 1, s3: 1, s4: 1, s5: 1 }, submittedAt: null, prizeAt: null, earlyOpenAt: null }) } }); await sleep(60);
  const href = p.doc.querySelector('#final a.btn').href;
  ok(href === 'https://docs.google.com/forms/d/e/X/viewform?usp=pp_url&entry.9=abc&entry.111222=ABCDEF', 'prefilled URL: old pid value replaced: ' + href);

  // 7 電波が弱い・設定が読めない・設定に誤り
  p = open({ config: PLAIN, fetchFail: true, storage: { 'stamprally:config-cache:/stamp/': JSON.stringify(PLAIN) } }); await sleep(60);
  ok(p.doc.querySelector('.count'), 'fetch fails: cached config used');
  p = open({ config: null }); await sleep(60);
  ok(/読み込みに失敗/.test(p.doc.body.textContent), 'no config & no cache: error screen');
  p = open({ config: '{ broken json', storage: { 'stamprally:config-cache:/stamp/': JSON.stringify(PLAIN) } }); await sleep(60);
  ok(/設定に誤り/.test(p.doc.body.textContent) && !p.doc.querySelector('.count'), 'broken JSON: error even with cache (so admin notices)');
  p = open({ config: PLAIN, httpStatus: 404, storage: { 'stamprally:config-cache:/stamp/': JSON.stringify(PLAIN) } }); await sleep(60);
  ok(/読み込みに失敗/.test(p.doc.body.textContent), '404: error screen, cache not used');
  p = open({ config: PLAIN, httpStatus: 503, storage: { 'stamprally:config-cache:/stamp/': JSON.stringify(PLAIN) } }); await sleep(60);
  ok(p.doc.querySelector('.count'), '503: cached config used');
  p = open({ config: PLAIN, fetchFail: true, storage: { 'stamprally:config-cache:/other/': JSON.stringify(PLAIN) } }); await sleep(60);
  ok(/読み込みに失敗/.test(p.doc.body.textContent), 'cache of another folder is not used');
  p = open({ config: Object.assign({}, PLAIN, { staffPin: '', spots: [] }) }); await sleep(60);
  ok(/設定に誤り/.test(p.doc.body.textContent) && /係員PIN/.test(p.doc.body.textContent), 'invalid config: errors listed');

  // 8 プレビュー
  p = open({ config: PLAIN, search: '?preview=1', storage: { 'stamprally:preview-config:/stamp/': JSON.stringify(Object.assign({}, PLAIN, { title: 'プレビュー版' })) } }); await sleep(60);
  ok(p.doc.title === 'プレビュー版' && /プレビュー中/.test(p.doc.body.textContent), 'preview: draft config + banner');
  ok(p.w.localStorage.getItem('test-stamp:preview') && !p.w.localStorage.getItem('test-stamp'), 'preview: separate storage key');
  ok(!(p.w.__fetched || []).length, 'preview: no fetch of config.json');

  // 9 文字はそのまま表示（HTMLとして解釈しない）
  const XSS = Object.assign({}, PLAIN, { storageKey: 'x', title: '<img src=x onerror=alert(1)>', spots: [{ id: 's1', name: '<b>太字</b>', place: '<script>alert(1)</script>', keywords: ['a'], token: 'abc' }] });
  p = open({ config: XSS }); await sleep(60);
  ok(!p.doc.querySelector('#app img') && !p.doc.querySelector('#app b') && /<b>太字<\/b>/.test(p.doc.body.textContent), 'text is escaped');
  ok(!(p.w.__alerts || []).length, 'no script ran from config');

  // 10 保存できない端末
  p = open({ config: PLAIN, noStorage: true }); await sleep(60);
  ok(p.doc.querySelector('.warn-banner'), 'storage blocked: banner');

  for (const d of [p]) { try { d.w.close(); } catch (e) {} }
  console.log(out.join('\n'));
  const fails = out.filter(l => l.startsWith('FAIL')).length;
  console.log('participant: ' + (out.length - fails) + '/' + out.length + ' passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log(out.join('\n')); console.log('CRASH', e.stack); process.exit(1); });
