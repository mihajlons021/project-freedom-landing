/* DegenSafe guardian: a purple and a green triangle (the DegenSafe mark split in two) orbit the soldier's head in 3D,
   passing behind and in front of him. Hover, click, Enter/Space or scrolling it into view on touch makes him
   throw the four protection cards out of his hand; they fly toward the viewer and land in the grid.
   The cards are normal HTML, so they stay readable for screen readers and search engines whatever the animation does. */
(function () {
  var gd = document.getElementById('guardian'); if (!gd) return;
  var stage = gd.querySelector('.gd-stage'), soldier = gd.querySelector('.gd-soldier'), cards = [].slice.call(gd.querySelectorAll('.gd-card'));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // cards simply stay visible
  gd.classList.add('js');

  // ---------- orbiting triangles ----------
  function tri(color, id) {
    var d = document.createElement('div'); d.className = 'gd-tri'; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = '<svg viewBox="-10 -10 120 110"><defs><filter id="' + id + '" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter></defs>' +
      '<polygon points="0,0 100,0 50,88" fill="none" stroke="' + color + '" stroke-width="16" stroke-linejoin="miter" opacity=".55" filter="url(#' + id + ')"/>' +
      '<polygon points="0,0 100,0 50,88" fill="none" stroke="' + color + '" stroke-width="9" stroke-linejoin="miter"/>' +
      '<polygon points="0,0 100,0 50,88" fill="none" stroke="#fff" stroke-width="1.6" stroke-linejoin="miter" opacity=".55"/></svg>';
    stage.appendChild(d); return d;
  }
  var T = [tri('#9b30ff', 'gdBlurP'), tri('#7CFF2E', 'gdBlurG')];
  var ang = 0, boost = 0, raf = 0, on = false, last = 0;
  // centre the orbit on the head: final art gives data-head="x,y" (% of the stage), the placeholder uses its .gd-head group
  var head = null;
  function placeHead() {
    var sr = stage.getBoundingClientRect(), dh = stage.getAttribute('data-head'), x, y;
    if (dh) { var p = dh.split(','); x = sr.width * p[0] / 100; y = sr.height * p[1] / 100; }
    else { var h = gd.querySelector('.gd-head'); if (!h) return; var r = h.getBoundingClientRect(); x = r.left - sr.left + r.width / 2; y = r.top - sr.top + r.height * .45; }
    head = { x: x, y: y };
    T.forEach(function (t) { t.style.left = x + 'px'; t.style.top = y + 'px'; });
  }
  addEventListener('resize', function () { head = null; });
  function frame(now) {
    raf = 0; if (!on || document.hidden) return;
    var dt = last ? Math.min(now - last, 50) : 16; last = now;
    boost *= .965;
    ang += dt * (.0011 + boost * .006);
    var W = stage.clientWidth, R = W * .30, RZ = W * .40;
    if (!head) placeHead();
    for (var i = 0; i < 2; i++) {
      var a = ang + i * Math.PI, x = Math.cos(a) * R, z = Math.sin(a) * RZ, y = Math.sin(a) * W * .045 + Math.sin(ang * 1.7 + i) * W * .012;
      var spin = (a * 57.3 * 1.2) % 360, s = 1 + boost * .25;
      T[i].style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,' + z.toFixed(1) + 'px) rotateY(' + spin.toFixed(1) + 'deg) rotateZ(' + (Math.sin(a) * 12).toFixed(1) + 'deg) scale(' + s.toFixed(3) + ')';
      T[i].style.zIndex = z > 0 ? 3 : 1;                       // in front of / behind the soldier
      T[i].style.opacity = (.62 + .38 * (z / RZ + 1) / 2).toFixed(3);
    }
    raf = requestAnimationFrame(frame);
  }
  function wake() { if (!raf && on) { last = 0; raf = requestAnimationFrame(frame); } }

  // ---------- the throw ----------
  var thrown = false, busy = false;
  function handPoint() {
    // placeholder art: the hand is the last path of .gd-arm; final art: data-hand="x,y" in % of the stage
    var dh = stage.getAttribute('data-hand'), sr = stage.getBoundingClientRect();
    if (dh) { var p = dh.split(','); return { x: sr.left + sr.width * p[0] / 100, y: sr.top + sr.height * p[1] / 100 }; }
    var h = gd.querySelector('.gd-arm path:last-child');
    if (h) { var r = h.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    return { x: sr.left + sr.width * .7, y: sr.top + sr.height * .4 };
  }
  function burst(p) {
    var sr = stage.getBoundingClientRect(), b = document.createElement('div');
    b.style.cssText = 'position:absolute;z-index:5;pointer-events:none;width:180px;height:180px;margin:-90px 0 0 -90px;border-radius:50%;left:' + (p.x - sr.left) + 'px;top:' + (p.y - sr.top) + 'px;' +
      'background:radial-gradient(circle,rgba(255,255,255,.95) 0 6%,rgba(124,255,46,.65) 14%,rgba(155,48,255,.35) 34%,transparent 62%);mix-blend-mode:screen';
    stage.appendChild(b);
    b.animate([{ transform: 'scale(.1)', opacity: 1 }, { transform: 'scale(1.6)', opacity: 0 }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = function () { b.remove(); };
    for (var k = 0; k < 14; k++) {                                 // shards: tiny triangles in the two brand colours
      var s = document.createElement('i'), c = k % 2 ? '#7CFF2E' : '#9b30ff', ang = Math.random() * 6.283, dist = 60 + Math.random() * 120;
      s.style.cssText = 'position:absolute;z-index:5;pointer-events:none;width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:9px solid ' + c + ';filter:drop-shadow(0 0 6px ' + c + ');left:' + (p.x - sr.left) + 'px;top:' + (p.y - sr.top) + 'px';
      stage.appendChild(s);
      s.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: 'translate(' + Math.cos(ang) * dist + 'px,' + Math.sin(ang) * dist + 'px) rotate(' + (Math.random() * 720 - 360) + 'deg)', opacity: 0 }],
        { duration: 700 + Math.random() * 400, easing: 'cubic-bezier(.1,.7,.3,1)' }).onfinish = (function (e) { return function () { e.remove(); }; })(s);
    }
  }
  function throwCards() {
    if (busy) return; busy = true; boost = 1; wake();
    gd.classList.add('throw');
    setTimeout(function () {
      var p = handPoint(); burst(p);
      cards.forEach(function (c, i) {
        var r = c.getBoundingClientRect(), dx = p.x - (r.left + r.width / 2), dy = p.y - (r.top + r.height / 2);
        if (!thrown) {
          var rz = (i % 2 ? 1 : -1) * (20 + i * 9);
          c.animate([
            { transform: 'translate3d(' + dx + 'px,' + dy + 'px,-300px) rotateY(180deg) rotateZ(' + rz + 'deg) scale(.12)', opacity: 0 },
            { transform: 'translate3d(' + dx * .45 + 'px,' + (dy * .45 - 90) + 'px,260px) rotateY(70deg) rotateZ(' + rz / 2 + 'deg) scale(1.08)', opacity: 1, offset: .55 },
            { transform: 'none', opacity: 1 }
          ], { duration: 900, delay: i * 120, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
        }
        setTimeout(function () { c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); }, (thrown ? 0 : 750) + i * 120);
      });
      if (!thrown) { thrown = true; gd.classList.add('thrown'); stage.setAttribute('aria-expanded', 'true'); }
      setTimeout(function () { gd.classList.remove('throw'); busy = false; }, 900);
    }, 220);
  }

  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (fine) stage.addEventListener('mouseenter', throwCards);
  stage.addEventListener('click', throwCards);
  stage.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); throwCards(); } });

  // visibility: orbit only while on screen; on touch screens throw when the guardian is well in view;
  // on desktop throw anyway after a few seconds so nobody misses the cards
  var autoT = 0;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      var e = es[0]; on = e.isIntersecting; wake();
      clearTimeout(autoT);
      if (e.intersectionRatio > .5 && !thrown) autoT = setTimeout(throwCards, fine ? 3500 : 450);
    }, { threshold: [0, .5, .8] }).observe(stage);
  } else { on = true; wake(); gd.classList.add('thrown'); thrown = true; }
  document.addEventListener('visibilitychange', wake);
})();
