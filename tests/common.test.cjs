/* 共通部品（js/common.js）と QRコード作成のテスト */
const vm = require('vm');
const crypto = require('crypto');
const { read, results } = require('./helpers.cjs');
const C = require('../js/common.js');
const qrcode = require('../vendor/qrcode.js');
const { out, ok } = results();

// SHA-256 を Node の結果とくらべる
let bad = 0;
const samples = ['', 'abc', 'せいかくしんだん', 'x'.repeat(55), 'y'.repeat(56), 'z'.repeat(64), '😀'];
for (let i = 0; i < 200; i++) samples.push(crypto.randomBytes(i).toString('base64') + 'あ'.repeat(i % 5));
for (const s of samples) if (C.sha256Hex(s) !== crypto.createHash('sha256').update(s, 'utf8').digest('hex')) bad++;
ok(bad === 0, 'sha256 matches node crypto (' + samples.length + ' samples)');

ok(C.norm(' セイカク シンダン ') === C.norm('せいかくしんだん'), 'norm: katakana/space');
ok(C.norm('ＹｏｕＴｕｂｅ') === 'youtube', 'norm: fullwidth latin');

// 設定の点検
let r = C.normalizeConfig({ title: 'a', staffPin: '1234', spots: [{ name: 'A', keywords: ['x'] }, { name: 'B', token: 'Tok1' }] });
ok(r.config && r.config.spots[0].id === 's1' && r.config.spots[1].token === 'tok1', 'normalize: ids filled, token lowercased');
ok(r.warnings.some(w => /storageKey/.test(w)), 'normalize: warns on missing storageKey');
r = C.normalizeConfig({ staffPin: '1', spots: [{ name: 'A' }] });
ok(!r.config && r.errors.some(e => /スタンプを押せません/.test(e)), 'normalize: spot without keyword/token is an error');
r = C.normalizeConfig({ staffPin: '1', spots: [{ name: 'A', token: 'aa' }, { name: 'B', token: 'AA' }] });
ok(!r.config && r.errors.some(e => /同じ/.test(e)), 'normalize: duplicate token is an error');
r = C.normalizeConfig({ staffPin: '1', mission: { formUrl: 'javascript:alert(1)', formPidEntry: '12a' }, spots: [{ name: 'A', token: 'aa' }] });
ok(r.config && r.config.mission.formUrl === '' && r.config.mission.formPidEntry === '', 'normalize: unsafe form URL dropped');
r = C.normalizeConfig({ staffPin: '1', theme: { main: 'red' }, spots: [{ name: 'A', token: 'aa' }] });
ok(r.config.theme.main === '#b32a17' && r.warnings.length, 'normalize: bad color falls back');
r = C.normalizeConfig({ staffPinHash: 'h1:' + '0'.repeat(64), spots: [{ name: 'A', token: 'aa' }] });
ok(!r.config && r.errors.some(e => /salt/.test(e)), 'normalize: hash without salt is an error');
r = C.normalizeConfig(JSON.parse(read('config.json')));
ok(r.config && !r.errors.length && !r.warnings.length, 'sample config.json is valid');

// 見えにくくした設定でも照合できる
const admin = { title: 't', eventName: 'e', storageKey: 'k', theme: C.DEFAULTS.theme, mission: C.DEFAULTS.mission, finish: C.DEFAULTS.finish,
  staffPin: '１２３４', salt: 'abcdEFGH1234',
  spots: [{ id: 's1', name: 'A', keywords: ['リンゴ', 'りんご'], token: 'abcd2345' }, { id: 's2', name: 'B', keywords: [], token: 'zzzz9999' }] };
const pub = C.toPublicConfig(admin, true);
ok(pub.spots[0].keywordHashes.length === 1, 'toPublic: duplicate keyword hashes merged');
ok(!('token' in pub.spots[0]) && !('staffPin' in pub), 'toPublic: no plaintext');
const n = C.normalizeConfig(pub).config;
ok(C.matchKeyword(n, n.spots[0], 'ﾘﾝｺﾞ') && !C.matchKeyword(n, n.spots[1], 'りんご'), 'hashed keyword match');
ok(C.findSpotByToken(n, ' ZZZZ9999 ').id === 's2' && !C.findSpotByToken(n, 'nope'), 'hashed token match');
ok(C.matchPin(n, '1234') && !C.matchPin(n, '12345') && !C.matchPin(n, ''), 'hashed PIN match');
const pubPlain = C.toPublicConfig(admin, false);
ok(pubPlain.staffPin === '1234' && pubPlain.spots[0].token === 'abcd2345', 'toPublic plain keeps values');
ok(/^[a-z2-9]{8}$/.test(C.genToken()) && C.genToken() !== C.genToken(), 'genToken');

// QRコード：作ったQRが jsQR で読めて、スポットにたどり着く
const html = read('index.html');
const jsqrSrc = html.slice(html.indexOf('<script>/* jsQR'), html.indexOf('</script>', html.indexOf('<script>/* jsQR'))).replace('<script>', '');
const sb = { window: {}, self: {} }; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(jsqrSrc, sb);
const jsQR = sb.self.jsQR || sb.window.jsQR || sb.jsQR;
qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
function qrDecode(text) {
  const q = qrcode(0, 'M'); q.addData(text, 'Byte'); q.make();
  const cnt = q.getModuleCount(), m = 4, scale = 6, size = (cnt + m * 2) * scale;
  const data = new Uint8ClampedArray(size * size * 4).fill(255);
  for (let r = 0; r < cnt; r++) for (let c = 0; c < cnt; c++) if (q.isDark(r, c))
    for (let y = 0; y < scale; y++) for (let x = 0; x < scale; x++) { const i = (((r + m) * scale + y) * size + (c + m) * scale + x) * 4; data[i] = data[i + 1] = data[i + 2] = 0; }
  const res = jsQR(data, size, size);
  return res && res.data;
}
const url = 'https://example.github.io/stamp/#zzzz9999';
const dec = qrDecode(url);
ok(dec === url, 'QR round trip: ' + dec);
const tok = dec.slice(dec.lastIndexOf('#') + 1);
ok(C.findSpotByToken(n, tok).id === 's2', 'decoded QR finds the spot');
ok(qrDecode('https://example.github.io/スタンプ/') === 'https://example.github.io/スタンプ/', 'QR round trip with Japanese path');

console.log(out.join('\n'));
const fails = out.filter(l => l.startsWith('FAIL')).length;
console.log('common: ' + (out.length - fails) + '/' + out.length + ' passed');
process.exit(fails ? 1 : 0);
