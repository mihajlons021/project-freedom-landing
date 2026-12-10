/* DegenSafe guardian.
   - A soft, smoky DegenSafe mark (inverted triangle, purple half / green half) turns slowly around the vertical axis
     through the soldier's head. It is drawn as drifting glow particles on two canvases: the half turned away from you
     behind the soldier, the half turned toward you in front of him (fainter, so his mask stays visible).
   - He holds a glowing glass cube. Hover / click / Enter / Space (or scrolling it into view on touch) and he throws it
     at you: the cube spins toward the viewer, bursts open, and the four protection cards come out of it.
   The cards are normal HTML, readable for screen readers and search engines whatever the animation does. */
(function () {
  var gd = document.getElementById('guardian'); if (!gd) return;
  var stage = gd.querySelector('.gd-stage'), soldier = gd.querySelector('.gd-soldier');
  var cards = [].slice.call(gd.querySelectorAll('.gd-card'));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // cards simply stay visible
  gd.classList.add('js');
  var PU = [155, 48, 255], GN = [124, 255, 46], TAU = Math.PI * 2, R = Math.random;
  function pct(attr, def) { var p = (stage.getAttribute(attr) || def).split(','); return [+p[0] / 100, +p[1] / 100]; }

  // ======================= smoky triangle =======================
  function mkCanvas(z) { var c = document.createElement('canvas'); c.className = 'gd-fog'; c.style.zIndex = z; c.setAttribute('aria-hidden', 'true'); return c; }
  var back = mkCanvas(1), front = mkCanvas(3);
  stage.insertBefore(back, soldier); soldier.after(front);
  var bg = back.getContext('2d'), fg = front.getContext('2d');
  function sprite(rgb, core) {
    var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(' + (core ? '255,255,255' : rgb) + ',1)'); r.addColorStop(.25, 'rgba(' + rgb + ',.55)'); r.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c;
  }
  var SP = { p: sprite(PU.join(',')), g: sprite(GN.join(',')), pc: sprite(PU.join(','), 1), gc: sprite(GN.join(','), 1) };
  // triangle in head space (units = stage width): top-left, top-right, bottom point
  var V = [[-.28, -.23], [.28, -.23], [0, .28]];
  var P = [];                                   // particles that live on the three edges
  for (var e = 0; e < 3; e++) for (var k = 0; k < 64; k++)
    P.push({ e: e, u: R(), v: (.012 + R() * .02) * (R() < .5 ? 1 : -1), off: R() * TAU, amp: .004 + R() * .012, dz: (R() - .5) * .03,
      s: .028 + R() * .05, a: .18 + R() * .3, tw: R() * TAU, core: R() < .12 });
  var wisps = [];                               // smoke curling off the edges
  var W = 0, H = 0, DPR = 1, head = [0, 0], ang = .6, boost = 0, on = false, raf = 0, last = 0;
  function size() {
    W = stage.clientWidth; H = stage.clientHeight; DPR = Math.min(devicePixelRatio || 1, 1.5);
    [back, front].forEach(function (c) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); });
    var h = pct('data-head', '50,30.5'); head = [W * h[0], H * h[1]];
  }
  function project(x, y, z) {                   // rotate around the vertical head axis, then perspective
    var c = Math.cos(ang), s = Math.sin(ang), xr = x * c + z * s, zr = -x * s + z * c, k = 2.4 / (2.4 - zr);
    return [head[0] + xr * W * k, head[1] + y * W * k, zr, k];
  }
  function edgePoint(e, u) { var a = V[e], b = V[(e + 1) % 3]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, b[0] - a[0], b[1] - a[1]]; }
  function drawFog(t, dt) {
    bg.setTransform(1, 0, 0, 1, 0, 0); fg.setTransform(1, 0, 0, 1, 0, 0);
    bg.clearRect(0, 0, back.width, back.height); fg.clearRect(0, 0, front.width, front.height);
    bg.setTransform(DPR, 0, 0, DPR, 0, 0); fg.setTransform(DPR, 0, 0, DPR, 0, 0);
    bg.globalCompositeOperation = fg.globalCompositeOperation = 'lighter';
    // edge-on, the whole mark collapses into one line over his face: keep that line soft
    var glow = (1 + boost * 1.4) * (.38 + .62 * Math.abs(Math.cos(ang)));
    for (var i = 0; i < P.length; i++) {
      var p = P[i]; p.u = (p.u + p.v * dt * .001 * (1 + boost * 3) + 1) % 1;
      var ep = edgePoint(p.e, p.u), len = Math.hypot(ep[2], ep[3]), nx = -ep[3] / len, ny = ep[2] / len;
      var o = Math.sin(t * .0009 + p.off) * p.amp + Math.sin(t * .0021 + p.off * 3) * p.amp * .5;
      var x = ep[0] + nx * o, y = ep[1] + ny * o, z = p.dz + Math.sin(t * .0013 + p.off) * .01;
      var q = project(x, y, z), inFront = q[2] > 0, g = inFront ? fg : bg;
      var a = p.a * (.75 + .25 * Math.sin(t * .003 + p.tw)) * (inFront ? .42 : .85) * glow;
      var spr = p.core ? (x < 0 ? SP.pc : SP.gc) : (x < 0 ? SP.p : SP.g), r = p.s * W * q[3] * (p.core ? .45 : 1);
      g.globalAlpha = Math.min(a, 1); g.drawImage(spr, q[0] - r, q[1] - r, r * 2, r * 2);
      if (!p.core && R() < .0025 * (1 + boost * 6) && wisps.length < 60)
        wisps.push({ x: x, y: y, z: z, vx: (R() - .5) * .006, vy: -.004 - R() * .01, l: 1, dl: .004 + R() * .004, s: p.s * 1.4, pu: x < 0 });
    }
    for (var j = wisps.length - 1; j >= 0; j--) {
      var w = wisps[j]; w.l -= w.dl * dt / 16; if (w.l <= 0) { wisps.splice(j, 1); continue; }
      w.x += w.vx * dt / 16 * .1; w.y += w.vy * dt / 16 * .1; w.s += .0004 * dt / 16;
      var qw = project(w.x, w.y, w.z), gw = qw[2] > 0 ? fg : bg, rw = w.s * W * qw[3];
      gw.globalAlpha = .16 * w.l * (qw[2] > 0 ? .5 : 1); gw.drawImage(w.pu ? SP.p : SP.g, qw[0] - rw, qw[1] - rw, rw * 2, rw * 2);
    }
    bg.globalAlpha = fg.globalAlpha = 1;
  }

  // ======================= the cube =======================
  var cube = document.createElement('div'); cube.className = 'gd-cube'; cube.setAttribute('aria-hidden', 'true');
  cube.innerHTML = '<b class="gd-cube-glow"></b><div class="gd-cube-in">' + ['ft', 'bk', 'rt', 'lt', 'tp', 'bt'].map(function (f) { return '<i class="gd-f gd-' + f + '"></i>'; }).join('') + '</div>';
  gd.appendChild(cube);
  var faces = [].slice.call(cube.querySelectorAll('.gd-f')), cubeIn = cube.querySelector('.gd-cube-in');
  function stagePt(attr, def) {                  // point in % of the stage -> px inside .gd
    var p = pct(attr, def), sr = stage.getBoundingClientRect(), gr = gd.getBoundingClientRect();
    return [sr.left - gr.left + sr.width * p[0], sr.top - gr.top + sr.height * p[1]];
  }
  function cubeSize() { return Math.max(34, Math.min(64, stage.clientWidth * .1)); }
  function park() {                              // cube resting in his hand
    var p = stagePt('data-cube', '16.5,91'), c = cubeSize();
    cube.style.setProperty('--c', c + 'px');
    cube.style.transform = 'translate3d(' + p[0] + 'px,' + p[1] + 'px,0)';
  }

  // ======================= the throw =======================
  var thrown = false, busy = false;
  function flash(x, y, big) {
    var b = document.createElement('div'); b.className = 'gd-flash';
    b.style.left = x + 'px'; b.style.top = y + 'px'; b.style.setProperty('--r', (big ? 360 : 160) + 'px'); gd.appendChild(b);
    b.animate([{ transform: 'scale(.15)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }], { duration: big ? 900 : 500, easing: 'cubic-bezier(.15,.8,.25,1)' }).onfinish = function () { b.remove(); };
  }
  function throwCube() {
    if (busy) return; busy = true;
    var gr = gd.getBoundingClientRect(), from = stagePt('data-cube', '16.5,91'), palm = stagePt('data-hand', '29,62');
    // it bursts right in front of him (chest height), toward the viewer; on phones a bit lower, above the cards
    var to = stagePt('data-burst', matchMedia('(max-width:900px)').matches ? '50,78' : '50,52');
    gd.classList.add('throw'); boost = 1; wake();
    var T = function (p, s) { return 'translate3d(' + p[0] + 'px,' + p[1] + 'px,0) scale(' + s + ')'; };
    var mid = [(palm[0] + to[0]) / 2, Math.min(palm[1], to[1]) - stage.clientHeight * .12];
    cube.classList.add('fly');
    var fly = cube.animate([
      { transform: T(from, 1), offset: 0 },
      { transform: T(palm, 1.15), offset: .22, easing: 'cubic-bezier(.5,0,.75,0)' },
      { transform: T(mid, 2.1), offset: .62, easing: 'cubic-bezier(.25,.6,.4,1)' },
      { transform: T(to, 2.8), offset: 1 }
    ], { duration: 980, fill: 'forwards' });
    // the spin is on the inner box: slow while carried, a hard tumble once it leaves his hand
    cubeIn.animate([
      { transform: 'rotateX(-22deg) rotateY(0deg)' },
      { transform: 'rotateX(-40deg) rotateY(50deg)', offset: .22 },
      { transform: 'rotateX(-250deg) rotateY(380deg) rotateZ(40deg)', offset: .62 },
      { transform: 'rotateX(-400deg) rotateY(620deg) rotateZ(70deg)' }
    ], { duration: 980, fill: 'forwards', easing: 'linear' });
    setTimeout(function () { flash(palm[0], palm[1], false); }, 215);
    fly.onfinish = function () { burst(to); };
    setTimeout(function () { gd.classList.remove('throw'); }, 900);
  }
  function burst(at) {
    flash(at[0], at[1], true);
    gd.classList.add('shake'); setTimeout(function () { gd.classList.remove('shake'); }, 380);
    // the six glass panes fly apart along their own normals
    var dirs = { ft: [0, 0, 1], bk: [0, 0, -1], rt: [1, 0, 0], lt: [-1, 0, 0], tp: [0, -1, 0], bt: [0, 1, 0] };
    faces.forEach(function (f) {
      var d = dirs[f.className.split('gd-')[2]], base = getComputedStyle(f).transform;
      f.animate([{ transform: base, opacity: 1 },
        { transform: 'translate3d(' + d[0] * 120 + 'px,' + d[1] * 120 + 'px,' + d[2] * 120 + 'px) ' + base + ' rotateX(' + (R() * 160 - 80) + 'deg) rotateZ(' + (R() * 160 - 80) + 'deg)', opacity: 0 }],
        { duration: 650, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'forwards' });
    });
    cube.querySelector('.gd-cube-glow').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' });
    // the four cards come out of the cube
    var gr = gd.getBoundingClientRect();
    cards.forEach(function (c, i) {
      var r = c.getBoundingClientRect(), dx = at[0] + gr.left - (r.left + r.width / 2), dy = at[1] + gr.top - (r.top + r.height / 2);
      var rz = (i % 2 ? 1 : -1) * (8 + i * 5);
      c.animate([
        { transform: 'translate3d(' + dx + 'px,' + dy + 'px,180px) rotateX(' + (i < 2 ? 60 : -60) + 'deg) rotateZ(' + rz + 'deg) scale(.08)', opacity: 0, filter: 'brightness(3)' },
        { transform: 'translate3d(' + dx * .25 + 'px,' + dy * .25 + 'px,90px) rotateX(' + (i < 2 ? 12 : -12) + 'deg) rotateZ(' + rz / 3 + 'deg) scale(1.06)', opacity: 1, filter: 'brightness(1.6)', offset: .6 },
        { transform: 'none', opacity: 1, filter: 'brightness(1)' }
      ], { duration: 820, delay: 40 + i * 70, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
      setTimeout(function () { c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); }, 700 + i * 70);
    });
    if (!thrown) { thrown = true; gd.classList.add('thrown'); stage.setAttribute('aria-expanded', 'true'); }
    // a new cube forms in his hand
    setTimeout(function () {
      // drop the throw animations only; the CSS idle spin and glow pulse keep running
      cube.getAnimations({ subtree: true }).forEach(function (a) { if (!(window.CSSAnimation && a instanceof CSSAnimation)) a.cancel(); });
      cube.classList.remove('fly'); park();
      cube.animate([{ opacity: 0, filter: 'blur(6px) brightness(3)' }, { opacity: 1, filter: 'none' }], { duration: 700, easing: 'ease-out' });
      busy = false;
    }, 1500);
  }

  // ======================= rim light follows the mark =======================
  // purple half sits on screen-left while cos(angle) > 0; as it turns, the colours slide across the uniform
  var lastT = -1, lastAt = 0;
  function mix(a, b, t) { return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ',' + Math.round(a[1] + (b[1] - a[1]) * t) + ',' + Math.round(a[2] + (b[2] - a[2]) * t) + ')'; }
  function tint() {
    var now = performance.now(); if (now - lastAt < 90) return; lastAt = now;   // colours drift slowly: ~11 updates a second is plenty
    var t = Math.round((1 - Math.cos(ang)) / 2 * 30) / 30;      // 0 = purple left / green right, 1 = swapped
    if (t === lastT) return; lastT = t;
    soldier.style.setProperty('--tl', mix(PU, GN, t)); soldier.style.setProperty('--tr', mix(GN, PU, t));
  }

  // ======================= loop & triggers =======================
  function frame(now) {
    raf = 0; if (!on || document.hidden) return;
    var dt = last ? Math.min(now - last, 50) : 16; last = now;
    boost *= .975; ang += dt * (.00075 + boost * .004);          // ~one turn every 8 s, quicker right after a throw
    drawFog(now, dt);
    tint();
    raf = requestAnimationFrame(frame);
  }
  function wake() { if (!raf && on) { last = 0; raf = requestAnimationFrame(frame); } }
  var rt; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { size(); if (!busy) park(); }, 120); });
  size(); park();
  var img = soldier.querySelector('img'); if (img && !img.complete) img.addEventListener('load', function () { size(); park(); });

  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (fine) stage.addEventListener('mouseenter', throwCube);
  else { var hs = stage.querySelector('.gd-hint span'); if (hs) hs.textContent = 'Tap the guardian'; }
  stage.addEventListener('click', throwCube);
  stage.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); throwCube(); } });
  var autoT = 0;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      var e = es[0]; on = e.isIntersecting; if (on) { size(); if (!busy) park(); } wake();
      clearTimeout(autoT);
      if (e.intersectionRatio > .5 && !thrown) autoT = setTimeout(throwCube, fine ? 3500 : 600);
    }, { threshold: [0, .5, .8] }).observe(stage);
  } else { on = true; wake(); gd.classList.add('thrown'); thrown = true; }
  document.addEventListener('visibilitychange', wake);
})();
