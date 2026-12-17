/* Project Freedom hub: a HOME button (straight back to projectfreedom.fun) plus the games launcher, shared by every game.
   Include with <script src="https://www.projectfreedom.fun/pf-hub.js" defer data-pos="br"></script>
   On phones, tablets and low landscape screens it is ONE 50px button (HOME is the first row of its menu), so games only
   have to keep one corner of about 70px free. Wider screens also show the HOME button next to it.
   data-pos: br (default) | bl | tr | tl.  data-x / data-y: extra offset in px. Renders in a shadow root, so game CSS can't touch it. */
(function () {
  if (window.__pfHub) return; window.__pfHub = 1;
  var me = document.currentScript || document.querySelector('script[src*="pf-hub.js"]');
  var pos = (me && me.dataset.pos) || 'br', ox = +((me && me.dataset.x) || 0), oy = +((me && me.dataset.y) || 0);
  var HUB = 'https://www.projectfreedom.fun/';
  var GAMES = [
    ['airbattle', 'Air Battle', 'Arcade shooter · NEW'],
    ['rugrunner', 'Rug Runner', 'Arcade runner'],
    ['battleship', 'Battleship War', 'Naval strategy'],
    ['poker', "Texas Hold'em", 'Poker tournament'],
    ['ludo', 'Freedom Ludo', 'Board classic'],
    ['fantasy', 'Football Manager', 'Career mode'],
    ['associations', 'Associations', 'Word duel'],
    ['bets', 'Freedom Bets', 'Peer-to-peer'],
  ];
  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h5v-6h4v6h5V9.5"/></svg>';
  var here = location.hostname.split('.')[0];
  var v = pos[0] === 't' ? 'top' : 'bottom', h = pos[1] === 'l' ? 'left' : 'right';
  var host = document.createElement('div'); host.setAttribute('data-pf-hub', '');
  host.style.cssText = 'position:fixed;z-index:2147483000;' + v + ':calc(' + (16 + oy) + 'px + env(safe-area-inset-' + v + ',0px));' + h + ':calc(' + (16 + ox) + 'px + env(safe-area-inset-' + h + ',0px))';
  var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
  var open = v === 'bottom' ? 'bottom:58px' : 'top:58px';
  root.innerHTML = '<style>' +
    ':host{all:initial}*{box-sizing:border-box;font-family:"Chakra Petch","Segoe UI",system-ui,sans-serif}' +
    '.b{width:50px;height:50px;border-radius:14px;border:1px solid rgba(124,255,46,.55);background:rgba(7,6,13,.86);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);' +
    'display:grid;place-items:center;cursor:pointer;padding:0;box-shadow:0 0 0 0 rgba(124,255,46,.5),0 6px 22px rgba(0,0,0,.5);transition:transform .2s,box-shadow .3s;animation:pf-pulse 3.2s ease-out 1.2s 3}' +
    '.b:hover{transform:translateY(-2px);box-shadow:0 0 18px rgba(124,255,46,.45),0 6px 22px rgba(0,0,0,.5)}.b:focus-visible{outline:2px solid #7CFF2E;outline-offset:3px}' +
    '.b img{width:40px;height:40px;border-radius:10px;display:block;object-fit:cover}' +
    '@keyframes pf-pulse{0%{box-shadow:0 0 0 0 rgba(124,255,46,.55),0 6px 22px rgba(0,0,0,.5)}70%{box-shadow:0 0 0 14px rgba(124,255,46,0),0 6px 22px rgba(0,0,0,.5)}100%{box-shadow:0 0 0 0 rgba(124,255,46,0),0 6px 22px rgba(0,0,0,.5)}}' +
    '.p{position:absolute;' + open + ';' + h + ':0;width:min(290px,calc(100vw - 32px));background:rgba(9,8,16,.96);border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:10px;' +
    'box-shadow:0 18px 50px rgba(0,0,0,.6);transform-origin:' + v + ' ' + h + ';opacity:0;transform:scale(.92) translateY(' + (v === 'bottom' ? '8px' : '-8px') + ');pointer-events:none;transition:opacity .18s,transform .22s cubic-bezier(.2,.9,.3,1.2)}' +
    '.p.on{opacity:1;transform:none;pointer-events:auto}' +
    '.h{display:flex;align-items:center;justify-content:space-between;padding:6px 8px 10px;color:#9a9ab4;font-size:10.5px;font-weight:600;letter-spacing:.2em;text-transform:uppercase}' +
    '.h b{color:#7CFF2E;font-weight:600}' +
    'a{display:grid;grid-template-columns:30px 1fr auto;align-items:center;gap:10px;padding:9px 8px;border-radius:10px;color:#eef;text-decoration:none;min-height:44px}' +
    'a:hover,a:focus-visible{background:rgba(255,255,255,.06);outline:none}' +
    'a .n{font:600 11px "Chakra Petch",monospace;color:#6b6b88}a .t{display:flex;flex-direction:column;line-height:1.15}a .t b{font-size:14px;font-weight:700;letter-spacing:.02em}a .t small{font-size:11px;color:#8e8ea8}' +
    'a .go{color:#7CFF2E;font-size:12px;opacity:0;transform:translateX(-4px);transition:.2s}a:hover .go{opacity:1;transform:none}' +
    'a.cur{background:rgba(124,255,46,.08)}a.cur .n{color:#7CFF2E}a.cur .go{opacity:1;transform:none;color:#9a9ab4}' +
    '.f{display:block;text-align:center;margin-top:6px;padding:11px;border-radius:10px;background:#7CFF2E;color:#06070a;font-weight:700;font-size:12px;letter-spacing:.16em;text-transform:uppercase;grid-template-columns:none}' +
    '.f:hover{background:#9bff5c}' +
    '.r{display:flex;align-items:center;gap:8px;flex-direction:' + (h === 'right' ? 'row' : 'row-reverse') + ';}' +
    '.home{height:50px;display:inline-flex;align-items:center;gap:8px;padding:0 16px 0 13px;border-radius:14px;border:1px solid rgba(124,255,46,.55);background:rgba(7,6,13,.86);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);color:#7CFF2E;font:700 13px "Chakra Petch","Segoe UI",system-ui,sans-serif;letter-spacing:.14em;text-decoration:none;box-shadow:0 6px 22px rgba(0,0,0,.5);transition:transform .2s,box-shadow .3s;grid-template-columns:none;min-height:0}' +
    '.home:hover{transform:translateY(-2px);background:rgba(7,6,13,.86);box-shadow:0 0 18px rgba(124,255,46,.45),0 6px 22px rgba(0,0,0,.5)}.home:focus-visible{outline:2px solid #7CFF2E;outline-offset:3px;background:rgba(7,6,13,.86)}' +
    '.home svg{width:20px;height:20px;flex:none}.b .cap{display:none}.mh{display:none}' +
    '.p{max-height:calc(100vh - 92px);max-height:calc(100dvh - 92px);overflow-y:auto;overscroll-behavior:contain}' +
    '@media (max-width:900px),(max-height:500px){.r .home{display:none}.b{align-content:center;gap:1px}.b img{width:29px;height:29px;border-radius:8px}' +
    '.b .cap{display:block;color:#7CFF2E;font-size:10px;font-weight:700;letter-spacing:.06em;line-height:1.1}' +
    '.mh{display:flex;align-items:center;justify-content:center;gap:8px;min-height:46px;margin-bottom:4px;background:#7CFF2E;color:#06070a;font-weight:700;font-size:13px;letter-spacing:.14em}' +
    '.mh:hover,.mh:focus-visible{background:#9bff5c}.mh svg{width:19px;height:19px}.f{display:none}}' +
    '@media (prefers-reduced-motion:reduce){.b{animation:none}.p{transition:none}}' +
    '</style>' +
    '<div class="r"><a class="home" href="' + HUB + '" aria-label="Home: leave the game and go to Project Freedom">' +
    ICON + '<span class="ht">HOME</span></a>' +
    '<button class="b" type="button" aria-haspopup="true" aria-expanded="false" aria-label="Home and Project Freedom games menu">' +
    '<img src="' + HUB + 'assets/pf/skull.jpg" alt="" width="40" height="40"><span class="cap" aria-hidden="true">HOME</span></button></div>' +
    '<nav class="p" aria-label="Project Freedom games"><div class="h"><span>Project Freedom</span><b>Free play</b></div>' +
    '<a class="mh" href="' + HUB + '">' + ICON + '<span>HOME</span></a>' +
    GAMES.map(function (g, i) {
      var cur = g[0] === here;
      return '<a href="' + (g[3] || 'https://' + g[0] + '.projectfreedom.fun/') + '"' + (cur ? ' class="cur" aria-current="page"' : '') + '><span class="n">0' + (i + 1) + '</span><span class="t"><b>' + g[1] + '</b><small>' + (cur ? 'You are here' : g[2]) + '</small></span><span class="go">' + (cur ? '●' : '▶') + '</span></a>';
    }).join('') +
    '<a class="me" href="' + HUB + 'lounge"><span class="n" aria-hidden="true">🎬</span><span class="t"><b>Freedom Lounge</b><small>All our films in one cinema</small></span><span class="go">▸</span></a>' +
    '<a class="f" href="' + HUB + '">All games ▸</a></nav>';
  var btn = root.querySelector('.b'), panel = root.querySelector('.p');
  function set(on) { panel.classList.toggle('on', on); btn.setAttribute('aria-expanded', String(on)); if (on) { var a = [].filter.call(panel.querySelectorAll('a:not(.cur)'), function (x) { return x.offsetParent !== null; })[0]; a && a.focus({ preventScroll: true }); } }
  btn.addEventListener('click', function (e) { e.stopPropagation(); set(!panel.classList.contains('on')); });
  document.addEventListener('click', function (e) { if (!host.contains(e.target)) set(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && panel.classList.contains('on')) { set(false); btn.focus(); } });
  (document.body ? Promise.resolve() : new Promise(function (r) { document.addEventListener('DOMContentLoaded', r); })).then(function () { document.body.appendChild(host); });
})();
