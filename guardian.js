/* DegenSafe guardian: the DegenSafe mark (an inverted triangle, purple on the left, green on the right) spins as one piece
   around a vertical axis through the middle of the soldier's head. The half that swings toward the viewer is drawn in front
   of him, the other half behind his head. Hover, click, Enter/Space, or scrolling it into view on touch makes him throw the
   four protection cards out of his hand; they fly toward the viewer and land in the grid.
   The cards are normal HTML, so they stay readable for screen readers and search engines whatever the animation does. */
(function () {
  var gd = document.getElementById('guardian'); if (!gd) return;
  var stage = gd.querySelector('.gd-stage'), cards = [].slice.call(gd.querySelectorAll('.gd-card'));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // cards simply stay visible
  gd.classList.add('js');

  // ---------- the emblem: two halves of one triangle, both hinged on the head axis ----------
  // each half is its own element so it can sit in front of or behind the soldier as it turns
  function half(side, color, id) {
    var d = document.createElement('div'); d.className = 'gd-half'; d.setAttribute('aria-hidden', 'true');
    // left half: from the apex-top centre to the top-left corner, down to the bottom point; right half mirrored
    var pts = side === 'l' ? '50,0 0,0 50,88' : '0,0 50,0 0,88';
    var vb = side === 'l' ? '-8 -8 58 104' : '0 -8 58 104';
    d.innerHTML = '<svg viewBox="' + vb + '" preserveAspectRatio="none"><defs><filter id="' + id + '" x="-60%" y="-30%" width="220%" height="160%"><feGaussianBlur stdDeviation="4.5"/></filter></defs>' +
      '<polyline points="' + pts + '" fill="none" stroke="' + color + '" stroke-width="13" stroke-linejoin="miter" opacity=".6" filter="url(#' + id + ')"/>' +
      '<polyline points="' + pts + '" fill="none" stroke="' + color + '" stroke-width="7" stroke-linejoin="miter"/>' +
      '<polyline points="' + pts + '" fill="none" stroke="#fff" stroke-width="1.3" stroke-linejoin="miter" opacity=".5"/></svg>';
    d.style.transformOrigin = side === 'l' ? '100% 50%' : '0% 50%';
    stage.appendChild(d); return d;
  }
  var L = half('l', '#9b30ff', 'gdBlurP'), R = half('r', '#7CFF2E', 'gdBlurG');
  var ang = 0, boost = 0, raf = 0, on = false, last = 0, placed = false;

  // data-head="x,y": centre of the head in % of the stage; the emblem is centred there
  function place() {
    var W = stage.clientWidth, H = stage.clientHeight, p = (stage.getAttribute('data-head') || '50,30').split(',');
    var cx = W * p[0] / 100, cy = H * p[1] / 100, w = W * .29, h = w * 96 / 58;   // each half: 29% of the stage wide
    [L, R].forEach(function (e, i) {
      e.style.width = w + 'px'; e.style.height = h + 'px';
      e.style.left = (i ? cx : cx - w) + 'px'; e.style.top = (cy - h * .43) + 'px';
    });
    placed = true;
  }
  addEventListener('resize', function () { placed = false; wake(); });

  function frame(now) {
    raf = 0; if (!on || document.hidden) return;
    if (!placed) place();
    var dt = last ? Math.min(now - last, 50) : 16; last = now;
    boost *= .97;
    ang += dt * (.0016 + boost * .012);                       // ~0.25 turn per second, faster after a throw
    var s = Math.sin(ang), c = Math.cos(ang), tilt = Math.sin(now * .0007) * 4, sc = 1 + boost * .08;
    var t = 'rotateZ(' + tilt.toFixed(2) + 'deg) rotateY(' + (ang * 57.2958 % 360).toFixed(2) + 'deg) scale(' + sc.toFixed(3) + ')';
    L.style.transform = t; R.style.transform = t;
    // rotateY(+a) brings points left of the axis toward the viewer when sin(a) > 0
    L.style.zIndex = s > 0 ? 3 : 1; R.style.zIndex = s > 0 ? 1 : 3;
    var lit = (.72 + .28 * Math.abs(c)).toFixed(3);            // a little dimmer when edge-on
    L.style.opacity = s > 0 ? 1 : lit * .85; R.style.opacity = s > 0 ? lit * .85 : 1;
    raf = requestAnimationFrame(frame);
  }
  function wake() { if (!raf && on) { last = 0; raf = requestAnimationFrame(frame); } }

  // ---------- the throw ----------
  var thrown = false, busy = false;
  function handPoint() {
    // data-hand="x,y": the open palm in the throw image, in % of the stage
    var dh = stage.getAttribute('data-hand'), sr = stage.getBoundingClientRect();
    if (dh) { var p = dh.split(','); return { x: sr.left + sr.width * p[0] / 100, y: sr.top + sr.height * p[1] / 100 }; }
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
