/* Project Freedom wallet connector: one module for every game, any Solana wallet.
   Include with <script src="https://www.projectfreedom.fun/pf-wallet.js"></script> (before game code that needs it).

   - Desktop + wallet in-app browsers: Wallet Standard discovery (Phantom, Solflare, Backpack, OKX, Coinbase, Trust, Jupiter...).
   - Android Chrome: Solana Mobile Wallet Adapter (opens the installed wallet app).
   - iOS / other mobile browsers without a wallet: "Open in Phantom / Solflare / Backpack" browse links.
   - Old injected-only wallets (window.solana) still work as a fallback.

   API (window.PFWallet):
     await PFWallet.connect()            -> opens the picker, resolves { address, name } (rejects if the user closes it)
     await PFWallet.restore()            -> silent reconnect to the last wallet, resolves { address, name } or null
     await PFWallet.disconnect()
     PFWallet.address / PFWallet.name    -> current account (base58) and wallet name, or null
     PFWallet.on('change', fn)           -> fn({ address, name }) after connect / disconnect / account switch
     await PFWallet.signAndSendTransaction(tx)  -> { signature }   (tx: web3.js Transaction or VersionedTransaction)
     await PFWallet.signTransaction(tx)         -> signed tx bytes (Uint8Array)
     await PFWallet.signMessage(bytes)          -> { signature: Uint8Array }
     PFWallet.provider                    -> Phantom-shaped object (publicKey, connect, disconnect, signAndSendTransaction,
                                             signMessage, on) so older game code can switch with one line.
   No keys, no servers, no third-party account. Nothing is sent anywhere except to the wallet the user picks. */
(function () {
  if (window.PFWallet) return;
  var CHAIN = 'solana:mainnet', LS = 'pf-wallet', MWA = 'https://esm.sh/@solana-mobile/wallet-standard-mobile@0.7.1';
  var CONNECT = 'standard:connect', DISCONNECT = 'standard:disconnect', EVENTS = 'standard:events',
      SAS = 'solana:signAndSendTransaction', ST = 'solana:signTransaction', SM = 'solana:signMessage';

  // ---------- base58 ----------
  var B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  function b58(bytes) {
    var d = [], s = '', i, j, c, n;
    for (i = 0; i < bytes.length; i++) {
      for (j = 0, c = bytes[i]; j < d.length; j++) { n = d[j] * 256 + c; d[j] = n % 58; c = (n / 58) | 0; }
      while (c) { d.push(c % 58); c = (c / 58) | 0; }
    }
    for (i = 0; i < bytes.length && bytes[i] === 0; i++) s += '1';
    for (j = d.length - 1; j >= 0; j--) s += B58[d[j]];
    return s;
  }
  function b58dec(str) {
    var b = [], i, j, c, n;
    for (i = 0; i < str.length; i++) {
      c = B58.indexOf(str[i]); if (c < 0) throw new Error('bad base58');
      for (j = 0; j < b.length; j++) { n = b[j] * 58 + c; b[j] = n & 255; c = n >> 8; }
      while (c) { b.push(c & 255); c >>= 8; }
    }
    for (i = 0; i < str.length && str[i] === '1'; i++) b.push(0);
    return new Uint8Array(b.reverse());
  }

  // ---------- Wallet Standard discovery (same protocol as @wallet-standard/app) ----------
  var wallets = [];
  function isSolana(w) {
    return w && w.features && w.features[CONNECT] && (w.chains || []).some(function (c) { return c.indexOf('solana:') === 0; });
  }
  function register() {
    var added = [].slice.call(arguments).filter(function (w) { return isSolana(w) && wallets.indexOf(w) < 0; });
    wallets = wallets.concat(added); if (added.length) render();
    return function () { wallets = wallets.filter(function (w) { return added.indexOf(w) < 0; }); render(); };
  }
  var api = Object.freeze({ register: register });
  window.addEventListener('wallet-standard:register-wallet', function (e) { try { e.detail(api); } catch (_) {} });
  try { window.dispatchEvent(new CustomEvent('wallet-standard:app-ready', { detail: api })); } catch (_) {}
  try { var nw = navigator.wallets; if (Array.isArray(nw)) nw.forEach(function (cb) { try { cb(api); } catch (_) {} }); } catch (_) {}

  // Android Chrome: Mobile Wallet Adapter shows up as one more standard wallet
  var ua = navigator.userAgent || '', android = /Android/i.test(ua), ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var mobile = android || ios || /Mobi/i.test(ua);
  if (android && !/wv\)|; wv/i.test(ua)) {
    import(MWA).then(function (m) {
      m.registerMwa({ appIdentity: { name: 'Project Freedom', uri: location.origin, icon: 'favicon.png' }, chains: [CHAIN] });
    }).catch(function () {});
  }

  // Wallets that only inject a provider object (no Wallet Standard): wrap each one in the same shape.
  // Most of these also register through Wallet Standard; a wallet already found that way is not listed twice.
  var INJECTED = [
    ['Phantom', function () { return window.phantom && window.phantom.solana; }],
    ['Solflare', function () { return window.solflare; }],
    ['Backpack', function () { return window.backpack; }],
    ['Trust Wallet', function () { return (window.trustwallet && window.trustwallet.solana) || (window.trustWallet && window.trustWallet.solana); }],
    ['Binance Wallet', function () { return window.binancew3w && window.binancew3w.solana; }],
    ['OKX Wallet', function () { return window.okxwallet && window.okxwallet.solana; }],
    ['Coinbase Wallet', function () { return window.coinbaseSolana; }],
    ['Bitget Wallet', function () { return window.bitkeep && window.bitkeep.solana; }],
    ['Exodus', function () { return window.exodus && window.exodus.solana; }],
    ['Solana wallet', function () { return window.solana; }]
  ];
  var wrapped = [];
  function wrap(name, p) {
    var acct = function () { return p.publicKey ? { address: p.publicKey.toString(), publicKey: p.publicKey.toBytes ? p.publicKey.toBytes() : b58dec(p.publicKey.toString()) } : null; };
    var f = {};
    f[CONNECT] = { connect: function (o) { return Promise.resolve(p.connect(o && o.silent ? { onlyIfTrusted: true } : undefined)).then(function () { var a = acct(); return { accounts: a ? [a] : [] }; }); } };
    f[DISCONNECT] = { disconnect: function () { return p.disconnect ? p.disconnect() : Promise.resolve(); } };
    if (p.signAndSendTransaction) f[SAS] = { signAndSendTransaction: function (i) { return p.signAndSendTransaction(i._tx).then(function (r) { var s = r.signature || r; return [{ signature: typeof s === 'string' ? b58dec(s) : s }]; }); } };
    if (p.signMessage) f[SM] = { signMessage: function (i) { return p.signMessage(i.message, 'utf8').then(function (r) { return [{ signature: r.signature || r, signedMessage: i.message }]; }); } };
    return { name: name, icon: '', chains: [CHAIN], features: f, accounts: [], _legacy: p };
  }
  function legacy() {
    var seen = [], out = [], have = wallets.map(function (w) { return w.name.toLowerCase().split(' ')[0]; });
    INJECTED.forEach(function (c) {
      var p; try { p = c[1](); } catch (_) {}
      if (!p || typeof p.connect !== 'function' || seen.indexOf(p) >= 0) return;
      seen.push(p);
      var name = c[0] === 'Solana wallet' ? (p.isPhantom ? 'Phantom' : p.isSolflare ? 'Solflare' : p.isTrust || p.isTrustWallet ? 'Trust Wallet' : p.isExodus ? 'Exodus' : 'Solana wallet') : c[0];
      if (have.indexOf(name.toLowerCase().split(' ')[0]) >= 0) return;           // already listed via Wallet Standard
      if (out.some(function (w) { return w.name === name; })) return;
      var w = wrapped.filter(function (x) { return x._legacy === p; })[0] || wrap(name, p);
      if (wrapped.indexOf(w) < 0) wrapped.push(w);
      out.push(w);
    });
    return out;
  }
  function all() { return wallets.concat(legacy()); }

  // ---------- state ----------
  var cur = null, acc = null, offEvents = null, subs = [];
  function emit() { var s = { address: acc ? acc.address : null, name: cur ? cur.name : null }; subs.forEach(function (fn) { try { fn(s); } catch (_) {} }); }
  function use(w, accounts) {
    if (offEvents) { offEvents(); offEvents = null; }
    cur = w; acc = accounts && accounts[0] || null;
    try { acc ? localStorage.setItem(LS, w.name) : localStorage.removeItem(LS); } catch (_) {}
    if (w && w.features[EVENTS]) offEvents = w.features[EVENTS].on('change', function (ch) {
      if (ch.accounts) { acc = ch.accounts[0] || null; if (!acc) cur = null; emit(); }
    });
    emit(); return acc ? { address: acc.address, name: w.name } : null;
  }
  function connectTo(w, silent) {
    return w.features[CONNECT].connect(silent ? { silent: true } : undefined).then(function (r) {
      var a = (r && r.accounts && r.accounts.length ? r.accounts : w.accounts) || [];
      if (!a.length) { if (silent) return null; throw new Error('No account was shared by ' + w.name + '.'); }
      return use(w, a);
    });
  }
  function need(feature) {
    if (!cur || !acc) throw new Error('Connect a wallet first.');
    var f = cur.features[feature]; if (!f) throw new Error(cur.name + ' does not support ' + feature.split(':')[1] + '.');
    return f;
  }
  function txBytes(tx) {
    if (tx instanceof Uint8Array) return tx;
    return 'version' in tx ? tx.serialize() : tx.serialize({ requireAllSignatures: false, verifySignatures: false });
  }

  // ---------- picker (shadow DOM, so game CSS can't touch it) ----------
  var host, root, panel, pending = null, lastFocus = null;
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function build() {
    if (host) return;
    host = el('div'); host.setAttribute('data-pf-wallet', '');
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483600;display:none';
    root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    var st = el('style');
    st.textContent = ':host{all:initial}*{box-sizing:border-box;font-family:"Chakra Petch","Segoe UI",system-ui,sans-serif}' +
      '.bg{position:fixed;inset:0;background:rgba(3,2,8,.72);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:grid;place-items:center;padding:16px;animation:f .18s ease-out}' +
      '.d{width:min(380px,100%);max-height:calc(100vh - 32px);overflow:auto;background:#0a0912;border:1px solid rgba(255,255,255,.1);border-radius:18px;padding:18px;color:#eef;box-shadow:0 24px 70px rgba(0,0,0,.7),0 0 0 1px rgba(124,255,46,.08);animation:u .22s cubic-bezier(.2,.9,.3,1.2)}' +
      '@keyframes f{from{opacity:0}}@keyframes u{from{opacity:0;transform:translateY(10px) scale(.97)}}' +
      '.h{display:flex;align-items:center;justify-content:space-between;margin-bottom:4px}.h b{font-size:16px;letter-spacing:.12em;text-transform:uppercase}' +
      '.x{width:44px;height:44px;border:0;background:none;color:#9a9ab4;font-size:22px;cursor:pointer;border-radius:10px}.x:hover,.x:focus-visible{background:rgba(255,255,255,.06);color:#fff;outline:none}' +
      '.s{font-size:13px;color:#9a9ab4;margin:0 0 14px;line-height:1.45}' +
      '.w{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;padding:10px 12px;margin:6px 0;border:1px solid rgba(255,255,255,.09);border-radius:12px;background:rgba(255,255,255,.03);color:#eef;font-size:15px;font-weight:700;cursor:pointer;text-align:left;text-decoration:none}' +
      '.w:hover,.w:focus-visible{border-color:rgba(124,255,46,.6);background:rgba(124,255,46,.07);outline:none}' +
      '.w img,.w i{width:32px;height:32px;border-radius:8px;flex:none;display:grid;place-items:center;background:#1a1826;font-style:normal;font-size:16px}' +
      '.w span{flex:1}.w small{font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;color:#7CFF2E;font-weight:600}.w small.o{color:#9a9ab4}' +
      '.k{font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#6b6b88;margin:16px 0 4px}' +
      '.e{font-size:13px;color:#ff8a8a;margin-top:10px;min-height:1em}' +
      '.n{font-size:11.5px;color:#6b6b88;margin-top:14px;line-height:1.5}' +
      '.w[disabled]{opacity:.6;cursor:progress}' +
      '@media (prefers-reduced-motion:reduce){.bg,.d{animation:none}}';
    var bg = el('div', 'bg'); panel = el('div', 'd');
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-labelledby', 'pfw-t');
    bg.appendChild(panel); root.appendChild(st); root.appendChild(bg);
    bg.addEventListener('mousedown', function (e) { if (e.target === bg) close(); });
    root.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === 'Tab') {
        var f = panel.querySelectorAll('button,a'); if (!f.length) return;
        var a = f[0], z = f[f.length - 1], act = root.activeElement;
        if (e.shiftKey && act === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && act === z) { e.preventDefault(); a.focus(); }
      }
    });
    (document.body || document.documentElement).appendChild(host);
  }
  function browseLink(base) {
    var u = encodeURIComponent(location.href), r = encodeURIComponent(location.origin);
    return base + u + '?ref=' + r;
  }
  var STORES = [
    ['Phantom', 'https://phantom.app/ul/browse/', 'https://phantom.com/download'],
    ['Solflare', 'https://solflare.com/ul/v1/browse/', 'https://solflare.com/download'],
    ['Backpack', 'https://backpack.app/ul/v1/browse/', 'https://backpack.app/downloads'],
    ['Trust Wallet', null, 'https://trustwallet.com/download']
  ];
  // Trust Wallet's documented dApp-browser link (coin_id 501 = Solana); Phantom, Solflare, Backpack use /browse/<url>?ref=
  function openLink(s) {
    if (s[1]) return browseLink(s[1]);
    return 'https://link.trustwallet.com/open_url?coin_id=501&url=' + encodeURIComponent(location.href);
  }
  function render(err) {
    if (!panel || host.style.display === 'none') return;
    panel.textContent = '';
    var h = el('div', 'h'), t = el('b', '', 'Connect wallet'); t.id = 'pfw-t';
    var x = el('button', 'x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.onclick = close;
    h.appendChild(t); h.appendChild(x); panel.appendChild(h);
    var list = all();
    panel.appendChild(el('p', 's', list.length ? 'Pick the Solana wallet you want to use.' : mobile
      ? 'No wallet found in this browser. Open this game inside your wallet app:' : 'No Solana wallet found. Install one, then reload this page:'));
    list.forEach(function (w) {
      var b = el('button', 'w'); b.type = 'button';
      if (w.icon) { var im = el('img'); im.src = w.icon; im.alt = ''; b.appendChild(im); } else b.appendChild(el('i', '', '◎'));
      b.appendChild(el('span', '', /mobile wallet adapter/i.test(w.name) ? 'Wallet app on this phone' : w.name));
      b.appendChild(el('small', '', 'Detected'));
      b.onclick = function () {
        b.disabled = true;
        connectTo(w).then(function (r) { finish(r); }, function (e) { b.disabled = false; render(e && e.message ? friendly(e) : 'Connection was cancelled.'); });
      };
      panel.appendChild(b);
    });
    if (!list.length || mobile) {
      if (list.length) panel.appendChild(el('div', 'k', ios ? 'Or open in a wallet app' : 'Other wallet apps'));
      STORES.forEach(function (s) {
        var a = el('a', 'w'); a.href = mobile ? openLink(s) : s[2]; a.target = mobile ? '_self' : '_blank'; a.rel = 'noopener';
        a.appendChild(el('i', '', '↗')); a.appendChild(el('span', '', (mobile ? 'Open in ' : 'Get ') + s[0])); a.appendChild(el('small', 'o', mobile ? 'App' : 'Install'));
        panel.appendChild(a);
      });
    }
    if (mobile && !list.length) panel.appendChild(el('p', 'n', 'Binance, OKX, Bitget or another wallet app? Open this page in that app’s built-in browser and tap Connect again.'));
    panel.appendChild(el('div', 'e', typeof err === 'string' ? err : ''));
    panel.appendChild(el('p', 'n', 'Project Freedom never sees your keys. Your wallet asks you to approve every action.'));
    var first = panel.querySelector('.w') || x; if (!err) first.focus({ preventScroll: true });
  }
  function friendly(e) { return /reject|denied|cancel/i.test(e.message) ? 'You cancelled the request in your wallet.' : e.message; }
  function open() {
    build(); lastFocus = document.activeElement; host.style.display = 'block'; render();
    return new Promise(function (res, rej) { pending = { res: res, rej: rej }; });
  }
  function finish(r) { host.style.display = 'none'; var p = pending; pending = null; if (lastFocus && lastFocus.focus) lastFocus.focus(); if (p) p.res(r); }
  function close() { host.style.display = 'none'; var p = pending; pending = null; if (lastFocus && lastFocus.focus) lastFocus.focus(); if (p) p.rej(new Error('Wallet selection closed.')); }

  // ---------- public API ----------
  var PF = {
    get address() { return acc ? acc.address : null; },
    get name() { return cur && acc ? cur.name : null; },
    get wallets() { return all().map(function (w) { return w.name; }); },
    connect: function () {
      if (pending) return Promise.reject(new Error('Wallet picker is already open.'));
      var l = all();
      // inside a wallet's own browser there is exactly one wallet: skip the picker
      if (l.length === 1 && mobile && !/mobile wallet adapter/i.test(l[0].name)) return connectTo(l[0]);
      return open();
    },
    restore: function () {
      var name; try { name = localStorage.getItem(LS); } catch (_) {}
      if (!name) return Promise.resolve(null);
      return new Promise(function (res) { setTimeout(res, 400); }).then(function () {   // give extensions a moment to register
        var w = all().filter(function (x) { return x.name === name; })[0];
        return w ? connectTo(w, true).catch(function () { return null; }) : null;
      });
    },
    disconnect: function () {
      var w = cur; use(null, null);
      try { localStorage.removeItem(LS); } catch (_) {}
      return w && w.features[DISCONNECT] ? Promise.resolve(w.features[DISCONNECT].disconnect()).catch(function () {}) : Promise.resolve();
    },
    on: function (ev, fn) { if (ev === 'change') subs.push(fn); return function () { subs = subs.filter(function (f) { return f !== fn; }); }; },
    signAndSendTransaction: function (tx, options) {
      var f;
      try { f = need(SAS); } catch (e) { return Promise.reject(e); }
      return f.signAndSendTransaction({ account: acc, chain: CHAIN, transaction: txBytes(tx), options: options, _tx: tx })
        .then(function (r) { return { signature: b58(r[0].signature) }; });
    },
    signTransaction: function (tx) {
      var f;
      try { f = need(ST); } catch (e) { return Promise.reject(e); }
      return f.signTransaction({ account: acc, chain: CHAIN, transaction: txBytes(tx) }).then(function (r) { return r[0].signedTransaction; });
    },
    signMessage: function (bytes) {
      var f;
      try { f = need(SM); } catch (e) { return Promise.reject(e); }
      return f.signMessage({ account: acc, message: bytes }).then(function (r) { return { signature: r[0].signature }; });
    }
  };

  // Phantom-shaped provider for older game code (window.solana style)
  function pk() {
    if (!acc) return null;
    var a = acc.address, bytes = acc.publicKey ? new Uint8Array(acc.publicKey) : null;
    return { toString: function () { return a; }, toBase58: function () { return a; }, toJSON: function () { return a; },
      toBytes: function () { return bytes || b58dec(a); }, equals: function (o) { return o && o.toString() === a; } };
  }
  PF.provider = {
    isPFWallet: true,
    get publicKey() { return pk(); },
    get isConnected() { return !!acc; },
    connect: function (o) { return (o && o.onlyIfTrusted ? PF.restore().then(function (r) { if (!r) throw new Error('Not trusted yet.'); return r; }) : PF.connect()).then(function () { return { publicKey: pk() }; }); },
    disconnect: PF.disconnect,
    signAndSendTransaction: PF.signAndSendTransaction,
    signTransaction: PF.signTransaction,
    signMessage: function (bytes) { return PF.signMessage(bytes); },
    on: function (ev, fn) {
      if (ev === 'accountChanged') return PF.on('change', function (s) { fn(s.address ? pk() : null); });
      if (ev === 'disconnect') return PF.on('change', function (s) { if (!s.address) fn(); });
      if (ev === 'connect') return PF.on('change', function (s) { if (s.address) fn(pk()); });
    }
  };
  window.PFWallet = PF;
  try { window.dispatchEvent(new CustomEvent('pfwallet:ready')); } catch (_) {}
  PF.restore();   // silently reconnect the wallet used last time (no popup; wallets only allow this for sites already approved)
})();
