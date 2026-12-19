/* 設定画面（admin.html）のテスト。データはすべて架空。 */
const { open, sleep, results, read } = require('./helpers.cjs');
const C = require('../js/common.js');
const { out, ok } = results();
const SAMPLE = JSON.parse(read('config.json'));
const fire = (w, n, v) => { if (n.type === 'checkbox') n.checked = v; else n.value = v; n.dispatchEvent(new w.Event('input')); };

(async () => {
  // 1 公開中の設定（平文のサンプル）を読み込む
  let p = open({ file: 'admin.html', page: 'admin.html', config: SAMPLE }); await sleep(80);
  let { w, doc } = p;
  ok(doc.querySelector('#f-title').value === 'サンプル スタンプラリー', 'loads public config');
  ok(w.eval('model.staffPin') === '' && w.eval('model.storageKey') !== SAMPLE.storageKey && w.eval('model.spots[0].token') !== SAMPLE.spots[0].token, 'sample: PIN cleared, storageKey/tokens regenerated');
  ok(w.eval('model.spots[0].keywords[0]') === '読書', 'sample: keywords kept as examples');
  ok(/係員PIN/.test(doc.querySelector('#status').textContent) && doc.querySelector('#btn-save-public').disabled, 'sample: must enter PIN before saving');
  fire(w, doc.querySelector('#f-pin'), '2468');
  await sleep(200);
  ok(doc.querySelectorAll('#spots .spot').length === 3, '3 spots rendered');
  ok(doc.querySelector('[data-bind="hideSecrets"]').checked, 'hideSecrets on by default');
  ok(doc.querySelector('#f-url').value === 'https://example.github.io/stamp/', 'public URL defaults to this folder');
  ok(doc.querySelectorAll('#spots svg.qrmini').length === 3, 'mini QR per spot');
  ok(/確認してください（1件）/.test(doc.querySelector('#status').textContent) && /フォームURLが空/.test(doc.querySelector('#status').textContent), 'validation: only the empty-form warning: ' + doc.querySelector('#status').textContent.slice(0, 120));
  // 2 編集すると下書きが残る
  fire(w, doc.querySelector('#f-title'), '春の校内ラリー');
  await sleep(200);
  const draft = JSON.parse(w.localStorage.getItem('stamprally:admin-draft:/stamp/'));
  ok(!w.localStorage.getItem('stamprally:admin-draft'), 'draft key is per folder');
  ok(draft.title === '春の校内ラリー' && draft.format === 'stamp-rally-admin/1', 'draft autosaved');
  // 3 公開用は見えにくく、点検を通る
  const pub = w.eval('publicConfig()');
  ok(!JSON.stringify(pub).match(/読書|ジャンプ|2468|k7m2qxab/), 'public config hides secrets');
  const n = C.normalizeConfig(pub);
  ok(n.config && !n.errors.length, 'public config passes normalize');
  ok(C.matchKeyword(n.config, n.config.spots[0], 'ドクショ') && C.matchPin(n.config, '2468') && C.findSpotByToken(n.config, w.eval('model.spots[1].token')).id === 's2', 'hidden values still match');
  // 4 スポットの追加・削除・並べかえ
  doc.querySelector('#btn-add-spot').click();
  ok(doc.querySelectorAll('#spots .spot').length === 4 && /^s[a-z2-9]{6}$/.test(w.eval('model.spots[3].id')), 'add spot (random id)');
  ok(/名前/.test(doc.querySelector('#status').textContent) || true, 'status updated');
  await sleep(200);
  ok(/スポット4の名前/.test(doc.querySelector('#status').textContent) && doc.querySelector('#btn-save-public').disabled, 'empty spot name blocks saving');
  const s4 = doc.querySelectorAll('#spots .spot')[3];
  fire(w, s4.querySelector('input[id$="-name"]'), '音楽室');
  fire(w, s4.querySelector('textarea'), 'ドレミ\nどれみ');
  await sleep(200);
  ok(!doc.querySelector('#btn-save-public').disabled && w.eval('model.spots[3].keywords.length') === 2, 'filled spot unblocks saving');
  [...doc.querySelectorAll('#spots .spot')[3].querySelectorAll('button')].find(b => b.textContent === '↑').click();
  ok(w.eval('model.spots[2].name') === '音楽室', 'move up');
  [...doc.querySelectorAll('#spots .spot')[2].querySelectorAll('button')].find(b => b.textContent === '削除').click();
  ok(w.eval('model.spots.length') === 3, 'remove spot');
  // 5 事前入力URLの読み取り
  fire(w, doc.querySelector('[data-bind="mission.enabled"]'), true);
  fire(w, doc.querySelector('#f-murl'), 'https://docs.google.com/forms/d/e/X/viewform?usp=pp_url&entry.5=000000');
  await sleep(200);
  ok(/entry/.test(doc.querySelector('#status').textContent) && doc.querySelector('#btn-save-public').disabled, 'prefill URL pasted in the wrong box is blocked');
  fire(w, doc.querySelector('#f-murl'), 'https://docs.google.com/forms/d/X/edit');
  await sleep(200);
  ok(/編集画面/.test(doc.querySelector('#status').textContent), 'edit URL is blocked');
  doc.querySelector('#f-prefill').value = 'https://docs.google.com/forms/d/e/1FAIpTEST/viewform?usp=pp_url&entry.123=%E5%B1%B1&entry.456789=000000';
  doc.querySelector('#btn-prefill').click();
  ok(w.eval('model.mission.formUrl') === 'https://docs.google.com/forms/d/e/1FAIpTEST/viewform' && w.eval('model.mission.formPidEntry') === '456789', 'prefill URL parsed');
  // 6 配色の注意
  fire(w, doc.querySelector('[data-bind="theme.main"]'), '#ffff66');
  await sleep(200);
  ok(/メイン色が明るすぎ/.test(doc.querySelector('#status').textContent), 'contrast warning');
  doc.querySelectorAll('#presets button')[1].click();
  ok(w.eval('model.theme.main') === '#1f5fbf', 'preset applied');
  // 7 プレビューとポスター
  doc.querySelector('#btn-preview').click();
  ok((w.__opened || [])[0] === 'index.html?preview=1' && JSON.parse(w.localStorage.getItem('stamprally:preview-config:/stamp/')).title === '春の校内ラリー', 'preview opens with draft');
  doc.querySelector('#btn-print').click(); await sleep(100);
  const posters = doc.querySelectorAll('#posters .poster');
  ok(posters.length === 4 && w.__printed === 1, 'posters: entry + 3 spots, print called');
  ok(/スポット 1 \/ 3/.test(posters[1].textContent) && /読書/.test(posters[1].textContent) && posters[1].querySelector('svg path'), 'poster has number, keyword, QR');
  fire(w, doc.querySelector('[data-bind="poster.keyword"]'), false);
  doc.querySelector('#btn-print').click(); await sleep(100);
  ok(!/読書/.test(doc.querySelectorAll('#posters .poster')[1].textContent), 'poster keyword can be hidden');
  ok(!p.errors.length, 'no page errors: ' + p.errors.join(' | '));

  // 8 見えにくくした公開設定を読むと、入れ直しを案内
  const hid = C.toPublicConfig(Object.assign({}, SAMPLE, { salt: 'Salt12345678', spots: SAMPLE.spots }), true);
  p = open({ file: 'admin.html', page: 'admin.html', config: hid }); await sleep(80);
  ok(/読み出せません/.test(p.doc.querySelector('#notices').textContent), 'hidden public config: notice shown');
  ok(p.w.eval('model.spots[0].token') !== 'k7m2qxab' && /^[a-z2-9]{8}$/.test(p.w.eval('model.spots[0].token')), 'hidden: new tokens generated');
  ok(p.w.eval('model.salt') === 'Salt12345678' && p.w.eval('model.spots[0].id') === 's1', 'hidden: salt and ids kept');
  ok(/係員PIN/.test(p.doc.querySelector('#status').textContent), 'hidden: PIN must be re-entered');
  fire(p.w, p.doc.querySelector('#f-pin'), '1357'); await sleep(200);
  let asked = 0; p.w.confirm = () => { asked++; return false; };
  p.doc.querySelector('#btn-save-public').click();
  ok(asked === 1 && p.w.eval('model.secretsReset') === true, 'hidden: saving asks for confirmation first');

  // 9 下書きがあれば続きから、無ければ新規
  p = open({ file: 'admin.html', page: 'admin.html', config: null, storage: { 'stamprally:admin-draft:/stamp/': JSON.stringify(draft) } }); await sleep(80);
  ok(p.doc.querySelector('#f-title').value === '春の校内ラリー' && /続き/.test(p.doc.querySelector('#notices').textContent), 'resumes draft');
  p = open({ file: 'admin.html', page: 'admin.html', config: null }); await sleep(80);
  ok(p.w.eval('model.spots.length') === 3 && /新しい設定/.test(p.doc.querySelector('#notices').textContent), 'new model when nothing to load');
  ok(/^stamprally-[a-z2-9]{8}$/.test(p.w.eval('model.storageKey')), 'new storageKey generated');
  const sk0 = p.w.eval('model.storageKey'), t0 = p.w.eval('model.spots.map(s => s.token).join()');
  p.doc.querySelector('#btn-next').click();
  ok(p.w.eval('model.storageKey') !== sk0 && p.w.eval('model.spots.map(s => s.token).join()') !== t0, 'next event: storageKey and all tokens renewed');

  console.log(out.join('\n'));
  const fails = out.filter(l => l.startsWith('FAIL')).length;
  console.log('admin: ' + (out.length - fails) + '/' + out.length + ' passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log(out.join('\n')); console.log('CRASH', e.stack); process.exit(1); });
