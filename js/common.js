/* 電子スタンプラリー 共通部品（参加者画面 index.html と設定画面 admin.html の両方で使う）
   - 合言葉などの正規化
   - SHA-256（合言葉・QR用トークン・係員PINを見えにくくするため）
   - 設定（config.json）の読み込みと点検
   このファイルは編集不要です。設定は config.json（設定画面 admin.html で作れます）で行います。 */
(function (root) {
  "use strict";

  var FORMAT = "stamp-rally/1";

  /* ---------- 正規化 ---------- */
  /* 合言葉：NFKC → 空白除去 → カタカナをひらがなに → 小文字 */
  function norm(s) {
    s = String(s == null ? "" : s);
    if (s.normalize) s = s.normalize("NFKC");
    s = s.replace(/[\s\u200B-\u200D\u2060\uFEFF]+/g, "");
    s = s.replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); });
    return s.toLowerCase();
  }
  /* QR用トークン：前後の空白を除いて小文字 */
  function normToken(s) { return String(s == null ? "" : s).trim().toLowerCase(); }
  /* 係員PIN：全角数字なども半角にそろえる */
  function normPin(s) {
    s = String(s == null ? "" : s);
    if (s.normalize) s = s.normalize("NFKC");
    return s.trim();
  }

  /* ---------- SHA-256（ブラウザの機能に頼らず、どこでも同じ結果） ---------- */
  var K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  function utf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(str);
    var bin = unescape(encodeURIComponent(str));
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
  function sha256Hex(str) {
    var bytes = utf8Bytes(String(str));
    var l = bytes.length;
    var total = ((l + 9 + 63) >> 6) << 6;
    var m = new Uint8Array(total);
    m.set(bytes);
    m[l] = 0x80;
    var bitLen = l * 8;
    var hi = Math.floor(bitLen / 0x100000000), lo = bitLen >>> 0;
    m[total - 8] = hi >>> 24; m[total - 7] = (hi >>> 16) & 255; m[total - 6] = (hi >>> 8) & 255; m[total - 5] = hi & 255;
    m[total - 4] = lo >>> 24; m[total - 3] = (lo >>> 16) & 255; m[total - 2] = (lo >>> 8) & 255; m[total - 1] = lo & 255;
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var W = new Array(64);
    for (var off = 0; off < total; off += 64) {
      var t;
      for (t = 0; t < 16; t++) {
        var j = off + t * 4;
        W[t] = ((m[j] << 24) | (m[j + 1] << 16) | (m[j + 2] << 8) | m[j + 3]) | 0;
      }
      for (t = 16; t < 64; t++) {
        var x = W[t - 15], y = W[t - 2];
        var s0 = rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3);
        var s1 = rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10);
        W[t] = (W[t - 16] + s0 + W[t - 7] + s1) | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (t = 0; t < 64; t++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + K[t] + W[t]) | 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    var hex = "";
    for (var i = 0; i < 8; i++) hex += ("00000000" + (H[i] >>> 0).toString(16)).slice(-8);
    return hex;
  }
  /* kind: "kw"（合言葉）/ "tok"（QR用トークン）/ "pin"（係員PIN）。value は正規化済みのもの */
  function hashSecret(salt, kind, value) {
    return "h1:" + sha256Hex(String(salt) + "|" + kind + "|" + value);
  }

  /* ---------- 乱数 ---------- */
  function randomFrom(alphabet, n) {
    var out = "", a = null;
    try {
      if (root.crypto && root.crypto.getRandomValues) { a = new Uint8Array(n); root.crypto.getRandomValues(a); }
    } catch (e) { a = null; }
    for (var i = 0; i < n; i++) {
      var r = a ? a[i] : Math.floor(Math.random() * 256);
      out += alphabet[r % alphabet.length];
    }
    return out;
  }
  // まぎらわしい文字（0/o, 1/l/i）を除いた32文字
  var TOKEN_ABC = "abcdefghjkmnpqrstuvwxyz23456789";
  function genToken() { return randomFrom(TOKEN_ABC, 8); }
  function genSalt() { return randomFrom("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789", 16); }
  function genStorageKey() { return "stamprally-" + randomFrom(TOKEN_ABC, 8); }

  /* ---------- 配色 ---------- */
  var HEX = /^#[0-9a-fA-F]{6}$/;
  function lum(hex) {
    var v = [1, 3, 5].map(function (i) {
      var c = parseInt(hex.substr(i, 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }
  function contrast(a, b) {
    var x = lum(a), y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }

  /* ---------- 設定 ---------- */
  var DEFAULTS = {
    title: "スタンプラリー",
    subtitle: "",
    eventName: "イベント",
    theme: { main: "#b32a17", accent: "#f0b429", ink: "#1b2a4a", paper: "#fbf1dc" },
    mission: { enabled: true, name: "感想文", description: "", formUrl: "", formPidEntry: "", allowEarly: true },
    finish: { showText: "受付でこの画面を見せてください", prize: true }
  };
  var LIMITS = { title: 60, subtitle: 80, eventName: 30, spotName: 20, place: 60, hint: 200,
    missionName: 20, missionDesc: 300, showText: 60, maxSpots: 30, keyword: 40 };
  var HASH_RE = /^h1:[0-9a-f]{64}$/;

  function isObj(v) { return v != null && typeof v === "object" && !Array.isArray(v); }
  function text(v, max, def) {
    if (v == null) return def;
    v = String(v).replace(/[\u0000-\u001f\u007f]/g, " ").trim();
    if (max && v.length > max) v = v.slice(0, max);
    return v;
  }
  function list(v) {
    if (v == null) return [];
    return (Array.isArray(v) ? v : [v]).filter(function (x) { return x != null && String(x).trim() !== ""; }).map(String);
  }

  /* 設定を点検して、足りないところを既定値で補ったものを返す。
     返り値 { config, errors:[], warnings:[] }。errors があるときは使わない。 */
  function normalizeConfig(raw) {
    var errors = [], warnings = [];
    var c = {};
    if (!isObj(raw)) return { config: null, errors: ["設定がJSONのオブジェクトになっていません"], warnings: warnings };
    if (raw.format != null && raw.format !== FORMAT) warnings.push("設定の形式（format）が " + FORMAT + " ではありません");
    c.format = FORMAT;
    c.title = text(raw.title, LIMITS.title, DEFAULTS.title) || DEFAULTS.title;
    c.subtitle = text(raw.subtitle, LIMITS.subtitle, "");
    c.eventName = text(raw.eventName, LIMITS.eventName, DEFAULTS.eventName) || DEFAULTS.eventName;

    var sk = text(raw.storageKey, 60, "");
    if (!/^[A-Za-z0-9_.:-]{1,60}$/.test(sk)) {
      sk = "stamprally-" + sha256Hex(c.title).slice(0, 8);
      warnings.push("記録の保存名（storageKey）がないため、題名から作りました");
    }
    c.storageKey = sk;

    var th = isObj(raw.theme) ? raw.theme : {};
    c.theme = {};
    ["main", "accent", "ink", "paper"].forEach(function (k) {
      var v = th[k];
      if (v != null && !HEX.test(String(v))) warnings.push("色（theme." + k + "）は #rrggbb の形で書いてください");
      c.theme[k] = (v != null && HEX.test(String(v))) ? String(v).toLowerCase() : DEFAULTS.theme[k];
    });

    var mi = isObj(raw.mission) ? raw.mission : {};
    c.mission = {
      enabled: mi.enabled === undefined ? DEFAULTS.mission.enabled : mi.enabled === true,
      name: text(mi.name, LIMITS.missionName, DEFAULTS.mission.name) || DEFAULTS.mission.name,
      description: text(mi.description, LIMITS.missionDesc, ""),
      formUrl: text(mi.formUrl, 2000, ""),
      formPidEntry: text(mi.formPidEntry, 20, ""),
      allowEarly: mi.allowEarly === undefined ? true : mi.allowEarly === true
    };
    if (c.mission.formUrl && !/^https:\/\/[^\s"'<>]+$/i.test(c.mission.formUrl)) {
      warnings.push("フォームのURLは https:// から始まるものにしてください（いまは使いません）");
      c.mission.formUrl = "";
    }
    if (c.mission.formPidEntry && !/^\d{1,15}$/.test(c.mission.formPidEntry)) {
      warnings.push("フォームの参加番号欄のID（formPidEntry）は数字だけにしてください（いまは使いません）");
      c.mission.formPidEntry = "";
    }

    var fi = isObj(raw.finish) ? raw.finish : {};
    c.finish = {
      showText: text(fi.showText, LIMITS.showText, DEFAULTS.finish.showText) || DEFAULTS.finish.showText,
      prize: fi.prize === undefined ? DEFAULTS.finish.prize : fi.prize === true
    };

    var salt = text(raw.salt, 64, "");
    c.salt = /^[A-Za-z0-9]{8,64}$/.test(salt) ? salt : "";
    var usesHash = false;

    if (raw.staffPinHash != null) {
      if (HASH_RE.test(String(raw.staffPinHash))) { c.staffPinHash = String(raw.staffPinHash); usesHash = true; }
      else errors.push("係員PINのハッシュ（staffPinHash）の形がちがいます");
    } else if (raw.staffPin != null && normPin(raw.staffPin) !== "") {
      c.staffPin = normPin(raw.staffPin).slice(0, 20);
    } else {
      errors.push("係員PIN（staffPin）が設定されていません");
    }

    var spots = Array.isArray(raw.spots) ? raw.spots : [];
    if (!spots.length) errors.push("スポット（spots）が1つもありません");
    if (spots.length > LIMITS.maxSpots) { errors.push("スポットは" + LIMITS.maxSpots + "個までです"); spots = spots.slice(0, LIMITS.maxSpots); }
    var ids = {}, toks = {};
    c.spots = [];
    spots.forEach(function (sp, i) {
      var label = "スポット" + (i + 1);
      if (!isObj(sp)) { errors.push(label + "の書き方がちがいます"); return; }
      var o = {};
      var id = text(sp.id, 20, "");
      if (!/^[A-Za-z0-9_-]{1,20}$/.test(id) || ids[id]) {
        var n = i + 1;
        id = "s" + n;
        while (ids[id]) id = "s" + (++n) + "x";
        warnings.push(label + "のID（id）がないか重なっているので「" + id + "」にしました（記録はIDで区別します）");
      }
      ids[id] = true;
      o.id = id;
      o.name = text(sp.name, LIMITS.spotName, "");
      if (!o.name) errors.push(label + "の名前（name）がありません");
      o.place = text(sp.place, LIMITS.place, "");
      o.hint = text(sp.hint, LIMITS.hint, "");
      var kws = list(sp.keywords != null ? sp.keywords : sp.keyword).map(function (k) { return text(k, LIMITS.keyword, ""); })
        .filter(function (k) { return norm(k) !== ""; });
      var kwh = list(sp.keywordHashes).filter(function (h) { return HASH_RE.test(h); });
      if (list(sp.keywordHashes).length !== kwh.length) errors.push(label + "の合言葉ハッシュの形がちがいます");
      if (kws.length) o.keywords = kws;
      if (kwh.length) { o.keywordHashes = kwh; usesHash = true; }
      if (sp.tokenHash != null) {
        if (HASH_RE.test(String(sp.tokenHash))) { o.tokenHash = String(sp.tokenHash); usesHash = true; }
        else errors.push(label + "のQR用トークンのハッシュ（tokenHash）の形がちがいます");
      } else if (sp.token != null && String(sp.token).trim() !== "") {
        var tk = normToken(sp.token);
        if (!/^[a-z0-9_-]{1,40}$/.test(tk)) errors.push(label + "のQR用トークン（token）は半角英数字にしてください");
        else if (toks[tk]) errors.push(label + "のQR用トークンがほかのスポットと同じです");
        else { o.token = tk; toks[tk] = true; }
      }
      if (!o.keywords && !o.keywordHashes && !o.token && !o.tokenHash) {
        errors.push(label + "に合言葉もQR用トークンもないため、スタンプを押せません");
      }
      c.spots.push(o);
    });
    if (usesHash && !c.salt) errors.push("ハッシュを使うには salt が必要です（設定画面で作り直してください）");
    return { config: errors.length ? null : c, errors: errors, warnings: warnings };
  }

  /* ---------- 照合 ---------- */
  function matchKeyword(cfg, spot, input) {
    var n = norm(input);
    if (!n) return false;
    if (spot.keywords && spot.keywords.some(function (k) { var nk = norm(k); return nk !== "" && nk === n; })) return true;
    if (spot.keywordHashes) {
      var h = hashSecret(cfg.salt, "kw", n);
      return spot.keywordHashes.indexOf(h) >= 0;
    }
    return false;
  }
  function findSpotByToken(cfg, tok) {
    var n = normToken(tok);
    if (!n) return null;
    var h = null;
    for (var i = 0; i < cfg.spots.length; i++) {
      var sp = cfg.spots[i];
      if (sp.token && sp.token === n) return sp;
      if (sp.tokenHash) {
        if (h === null) h = hashSecret(cfg.salt, "tok", n);
        if (sp.tokenHash === h) return sp;
      }
    }
    return null;
  }
  function matchPin(cfg, input) {
    var n = normPin(input);
    if (!n) return false;
    if (cfg.staffPin != null) return n === cfg.staffPin;
    if (cfg.staffPinHash) return hashSecret(cfg.salt, "pin", n) === cfg.staffPinHash;
    return false;
  }

  /* ---------- 公開用の設定を作る（設定画面で使う） ----------
     admin: 平文の合言葉・トークン・PINを持つ「管理用控え」。
     hide=true なら合言葉・トークン・PINをハッシュに置きかえる。 */
  function toPublicConfig(admin, hide) {
    var salt = /^[A-Za-z0-9]{8,64}$/.test(String(admin.salt || "")) ? admin.salt : genSalt();
    var out = {
      format: FORMAT,
      title: admin.title, subtitle: admin.subtitle || "", eventName: admin.eventName,
      storageKey: admin.storageKey,
      theme: admin.theme, mission: admin.mission, finish: admin.finish
    };
    var pin = normPin(admin.staffPin);
    if (hide) out.salt = salt;
    if (pin) {
      if (hide) out.staffPinHash = hashSecret(salt, "pin", pin);
      else out.staffPin = pin;
    }
    out.spots = (admin.spots || []).map(function (sp) {
      var o = { id: sp.id, name: sp.name, place: sp.place || "", hint: sp.hint || "" };
      var kws = list(sp.keywords).filter(function (k) { return norm(k) !== ""; });
      var tk = normToken(sp.token);
      if (hide) {
        if (kws.length) {
          var seen = {};
          o.keywordHashes = kws.map(function (k) { return hashSecret(salt, "kw", norm(k)); })
            .filter(function (h) { if (seen[h]) return false; seen[h] = true; return true; });
        }
        if (tk) o.tokenHash = hashSecret(salt, "tok", tk);
      } else {
        if (kws.length) o.keywords = kws;
        if (tk) o.token = tk;
      }
      return o;
    });
    return out;
  }

  var api = {
    FORMAT: FORMAT, DEFAULTS: DEFAULTS, LIMITS: LIMITS,
    norm: norm, normToken: normToken, normPin: normPin,
    sha256Hex: sha256Hex, hashSecret: hashSecret,
    genToken: genToken, genSalt: genSalt, genStorageKey: genStorageKey,
    contrast: contrast, isHexColor: function (v) { return HEX.test(String(v)); },
    normalizeConfig: normalizeConfig, matchKeyword: matchKeyword, findSpotByToken: findSpotByToken, matchPin: matchPin,
    toPublicConfig: toPublicConfig
  };
  root.StampCommon = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
