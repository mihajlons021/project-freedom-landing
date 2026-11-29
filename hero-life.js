/* Hero "life" layer: makes parts of the still hero artwork move.
   - Flags wave: the flag area is redrawn in thin vertical strips, each shifted by a travelling sine wave
     (zero at the hoist, strongest at the fly end) with matching light/shadow on the fabric.
     Every strip is warped top / body / bottom so the canvas edges never move and the original flag is always covered.
   - Helicopter rotors spin: the painted blades are covered with sky copied from just above them,
     then four blades with motion-blur ghosts are drawn on a flat ellipse.
   All coordinates are pixels of the 2400x1340 artwork; canvases are placed in % so they follow the art at any size. */
(function () {
  var art = document.querySelector('#pf-hero .pfh-art'), img = art && art.querySelector('img');
  if (!art || !img || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var AW = 2400, AH = 1340, TAU = Math.PI * 2;

  var FLAGS = [
    // x,y,w,h: canvas area; hoist/end: x where the fabric starts/ends; amp: max lift (art px); waves; speed (cycles/s)
    { x: 762, y: 56, w: 552, h: 510, hoist: 764, end: 1270, amp: 12, waves: 1.55, speed: .55, shade: .30 },
    { x: 1229, y: 694, w: 92, h: 90, hoist: 1230, end: 1306, amp: 2.6, waves: 1.3, speed: .8, shade: .22 }
  ];
  var ROTORS = [
    // cx,cy: disc centre; rx,ry: disc radii; tilt (rad); patch: ellipse of sky that hides the painted blades (copied from dy above)
    { cx: 470, cy: 491, rx: 54, ry: 7, tilt: -.05, rps: 2.7, lw: 2.2, hub: [471, 496, 2.6],
      patch: { cx: 470, cy: 489, rx: 64, ry: 11, dy: -20 }, tail: { cx: 515, cy: 505, r: 8 } },
    { cx: 1097, cy: 565, rx: 79, ry: 7, tilt: -.02, rps: 2.4, lw: 2.6, hub: [1095, 571, 3],
      patch: { cx: 1097, cy: 564, rx: 88, ry: 11, dy: -22 } }
  ];

  function place(c, x, y, w, h) {
    c.className = 'pfh-live'; c.setAttribute('aria-hidden', 'true');
    c.style.left = x / AW * 100 + '%'; c.style.top = y / AH * 100 + '%';
    c.style.width = w / AW * 100 + '%'; c.style.height = h / AH * 100 + '%';
    // under the smoke/fire canvas, so explosions and haze still pass over the flags and rotors
    art.insertBefore(c, document.getElementById('pfh-spray')); return c;
  }
  function sstep(a, b, v) { var t = Math.min(Math.max((v - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); }

  var flags = [], rotors = [], ready = false;

  function build() {
    var ns = img.naturalWidth / AW; if (!ns) return;
    flags.forEach(function (f) { f.c.remove(); }); rotors.forEach(function (r) { r.c.remove(); });
    flags = FLAGS.map(function (F) { return makeFlag(F, ns); });
    rotors = ROTORS.map(function (R) { return makeRotor(R, ns); });
    ready = true; wake();
  }

  // ---------- flag ----------
  function makeFlag(F, ns) {
    var W = Math.round(F.w * ns), H = Math.round(F.h * ns);
    var src = document.createElement('canvas'); src.width = W; src.height = H;
    var sg = src.getContext('2d', { willReadFrequently: true });
    sg.drawImage(img, F.x * ns, F.y * ns, F.w * ns, F.h * ns, 0, 0, W, H);
    var px = sg.getImageData(0, 0, W, H).data;
    var sw = Math.max(2, Math.round(3 * ns)), n = Math.ceil(W / sw), cols = [];
    var A = F.amp * ns, margin = Math.round(10 * ns), lo = Math.ceil(A) + 3, hi = H - Math.ceil(A) - 3;
    for (var i = 0; i < n; i++) {
      // find the fabric (dark pixels) in this strip: first and last dark row
      var x = Math.min(i * sw + (sw >> 1), W - 1), top = -1, bot = -1;
      for (var y = 0; y < H; y++) {
        var k = (y * W + x) * 4, lum = .3 * px[k] + .59 * px[k + 1] + .11 * px[k + 2];
        if (lum < 56) { if (top < 0) top = y; bot = y; }
      }
      var ax = F.x + (i * sw + sw / 2) / ns;                    // strip centre in art px
      var d = Math.min(Math.max((ax - F.hoist) / (F.end - F.hoist), 0), 1);
      var fade = 1 - sstep(F.end - 4, F.x + F.w - 2, ax);        // no motion at the canvas' right edge
      var found = top >= 0; if (!found) { top = Math.round(H * .3); bot = Math.round(H * .7); }
      cols.push({ x: i * sw, w: Math.min(sw, W - i * sw), d: d, k: Math.pow(d, 1.35) * fade,
        s1: Math.max(lo, top - margin), s2: Math.min(hi, bot + margin), top: top, bot: bot, fab: found && ax >= F.hoist && ax <= F.end + 2 });
    }
    var c = place(document.createElement('canvas'), F.x, F.y, F.w, F.h); c.width = W; c.height = H;
    var f = { F: F, c: c, src: src, cols: cols, A: A };
    if (glFlag(f, px, W, H, ns)) return f;
    // 2D fallback: wider strips keep it cheap
    f.g = c.getContext('2d'); f.cols = cols.filter(function (_, i) { return i % 2 === 0; });
    f.cols.forEach(function (c) { c.w = Math.min(sw * 2, W - c.x); });
    return f;
  }

  // WebGL path: one textured quad, the wave and shading are computed per pixel on the GPU
  var VS = 'attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  var FS = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n' +
    'uniform sampler2D T,C;uniform vec4 P;uniform vec3 Q;uniform float cyc,px;varying vec2 uv;' +
    'void main(){float u=uv.x,v=uv.y;vec4 c=texture2D(C,vec2(u,.5));' +
    'float d=clamp((u-P.x)/(P.y-P.x),0.,1.),k=pow(d,1.35)*(1.-smoothstep(P.y-.008,P.z,u));' +
    'float ph=6.2831853*(Q.x*d-cyc),o=P.w*k*(sin(ph)+.25*sin(2.3*ph+1.1));' +
    'float s1=c.r,s2=c.g,sv=v<s1+o?v*s1/(s1+o):(v<s2+o?v-o:s2+(v-s2-o)*(1.-s2)/(1.-s2-o));' +
    'vec4 col=texture2D(T,vec2(u,sv));' +
    'if(c.a>c.b&&k>0.){float m=smoothstep(c.b+o,c.b+o+px,v)*(1.-smoothstep(c.a+o-px,c.a+o,v));' +
    'float sl=cos(ph)*k,a=min(abs(sl)*Q.z,.35)*m;' +
    'col.rgb=sl>0.?col.rgb*(1.-a):mix(col.rgb,vec3(.745,.745,.843),a*.45);}' +
    'gl_FragColor=vec4(col.rgb,1.);}';
  function glFlag(f, px, W, H, ns) {
    var gl = f.c.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
    if (!gl) return false;
    function sh(type, src) { var o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; }
    var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS); if (!vs || !fs) return false;
    var pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
    gl.useProgram(pr);
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    function tex(unit, w, h, data, el) {
      var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); });
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (el) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    }
    // per-column fabric data (one texel per pixel column): r=s1 g=s2 b=top a=bottom, as fractions of the height
    var F = f.F, A = f.A, margin = 10 * ns, lo = A + 3, hi = H - A - 3, cd = new Uint8Array(W * 4);
    for (var x = 0; x < W; x++) {
      var top = -1, bot = -1;
      for (var y = 0; y < H; y++) { var k = (y * W + x) * 4; if (.3 * px[k] + .59 * px[k + 1] + .11 * px[k + 2] < 56) { if (top < 0) top = y; bot = y; } }
      var ax = F.x + (x + .5) / ns, fab = top >= 0 && ax >= F.hoist && ax <= F.end + 2;
      var t0 = top < 0 ? H * .3 : top, b0 = top < 0 ? H * .7 : bot;
      cd[x * 4] = Math.round(Math.max(lo, t0 - margin) / H * 255); cd[x * 4 + 1] = Math.round(Math.min(hi, b0 + margin) / H * 255);
      cd[x * 4 + 2] = fab ? Math.round(top / H * 255) : 0; cd[x * 4 + 3] = fab ? Math.round(bot / H * 255) : 0;
    }
    tex(0, W, H, null, f.src); tex(1, W, 1, cd);
    gl.uniform1i(gl.getUniformLocation(pr, 'T'), 0); gl.uniform1i(gl.getUniformLocation(pr, 'C'), 1);
    gl.uniform4f(gl.getUniformLocation(pr, 'P'), (F.hoist - F.x) / F.w, (F.end - F.x) / F.w, (F.w - 2) / F.w, A / H);
    gl.uniform3f(gl.getUniformLocation(pr, 'Q'), F.waves, F.speed, F.shade);
    gl.uniform1f(gl.getUniformLocation(pr, 'px'), 1.5 / H);
    gl.viewport(0, 0, W, H);
    f.gl = gl; f.uc = gl.getUniformLocation(pr, 'cyc');
    return true;
  }
  function drawFlag(f, t) {
    if (f.gl) { f.gl.uniform1f(f.uc, (f.F.speed * t) % 1); f.gl.drawArrays(f.gl.TRIANGLE_STRIP, 0, 4); return; }
    var g = f.g, F = f.F, src = f.src, H = src.height, w = F.waves, sp = F.speed;
    for (var i = 0; i < f.cols.length; i++) {
      var c = f.cols[i], ph = TAU * (w * c.d - sp * t);
      var o = f.A * c.k * (Math.sin(ph) + .25 * Math.sin(2.3 * ph + 1.1));
      // top margin is stretched/squashed, fabric moves rigidly, bottom margin absorbs the rest
      g.drawImage(src, c.x, 0, c.w, c.s1, c.x, 0, c.w, c.s1 + o);
      g.drawImage(src, c.x, c.s1, c.w, c.s2 - c.s1, c.x, c.s1 + o, c.w, c.s2 - c.s1);
      g.drawImage(src, c.x, c.s2, c.w, H - c.s2, c.x, c.s2 + o, c.w, H - c.s2 - o);
      if (c.fab && c.k > 0) {
        // light from above: fabric sloping down to the right gets darker, rising gets a sheen
        var sl = Math.cos(ph) * c.k, a = Math.min(Math.abs(sl) * F.shade, .35);
        if (a > .01) {
          g.fillStyle = sl > 0 ? 'rgba(0,0,0,' + a.toFixed(3) + ')' : 'rgba(190,190,215,' + (a * .45).toFixed(3) + ')';
          g.fillRect(c.x, c.top + o, c.w, c.bot - c.top);
        }
      }
    }
  }

  // ---------- rotor ----------
  function makeRotor(R, ns) {
    var P = R.patch, x0 = Math.min(P.cx - P.rx, R.cx - R.rx) - 6, x1 = Math.max(P.cx + P.rx, R.cx + R.rx, R.tail ? R.tail.cx + R.tail.r : 0) + 6;
    var y0 = Math.min(P.cy - P.ry, R.cy - R.ry) - 6, y1 = Math.max(P.cy + P.ry, R.cy + R.ry, R.tail ? R.tail.cy + R.tail.r : 0) + 6;
    var c = place(document.createElement('canvas'), x0, y0, x1 - x0, y1 - y0);
    var r = { R: R, c: c, g: c.getContext('2d'), x0: x0, y0: y0, w: x1 - x0, h: y1 - y0, ns: ns };
    size(r); return r;
  }
  function size(r) {
    // render at screen resolution (thin blades need it), capped at 2x the art
    var css = r.c.clientWidth || r.w, dpr = Math.min(devicePixelRatio || 1, 2);
    var s = Math.min(Math.max(css * dpr / r.w, .5), 2);
    r.s = s; r.c.width = Math.round(r.w * s); r.c.height = Math.round(r.h * s);
    // sky patch: inside the patch ellipse, every pixel that is darker than the sky dy above it (= a painted blade)
    // is replaced by that sky pixel; everything else is left transparent, so there is no visible seam.
    var P = r.R.patch, ns = r.ns, bw = Math.round(r.w * ns), bh = Math.round(r.h * ns);
    var bc = document.createElement('canvas'); bc.width = bw; bc.height = bh;
    var bg = bc.getContext('2d', { willReadFrequently: true });
    bg.drawImage(img, r.x0 * ns, r.y0 * ns, r.w * ns, r.h * ns, 0, 0, bw, bh);
    var here = bg.getImageData(0, 0, bw, bh);
    bg.clearRect(0, 0, bw, bh);
    bg.drawImage(img, r.x0 * ns, (r.y0 + P.dy) * ns, r.w * ns, r.h * ns, 0, 0, bw, bh);
    var up = bg.getImageData(0, 0, bw, bh), o = bg.createImageData(bw, bh), a = here.data, u = up.data, d = o.data;
    for (var y = 0; y < bh; y++) for (var x = 0; x < bw; x++) {
      var ex = ((x + .5) / ns + r.x0 - P.cx) / P.rx, ey = ((y + .5) / ns + r.y0 - P.cy) / P.ry, e = ex * ex + ey * ey;
      if (e > 1) continue;
      var k = (y * bw + x) * 4, l0 = .3 * a[k] + .59 * a[k + 1] + .11 * a[k + 2], l1 = .3 * u[k] + .59 * u[k + 1] + .11 * u[k + 2];
      var m = Math.min(Math.max((l1 - l0 - 6) / 18, 0), 1) * (1 - sstep(.75, 1, e));
      if (m <= 0) continue;
      d[k] = u[k]; d[k + 1] = u[k + 1]; d[k + 2] = u[k + 2]; d[k + 3] = Math.round(255 * m);
    }
    bg.putImageData(o, 0, 0);
    var pc = document.createElement('canvas'); pc.width = r.c.width; pc.height = r.c.height;
    var pg = pc.getContext('2d'); pg.filter = 'blur(' + (.6 * s).toFixed(2) + 'px)'; pg.drawImage(bc, 0, 0, pc.width, pc.height);
    r.patch = pc;
  }
  function drawRotor(r, t) {
    var g = r.g, R = r.R, s = r.s;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, r.c.width, r.c.height); g.drawImage(r.patch, 0, 0);
    g.setTransform(s, 0, 0, s, -r.x0 * s, -r.y0 * s);
    // faint blur disc
    g.save(); g.translate(R.cx, R.cy); g.rotate(R.tilt); g.scale(R.rx, R.ry);
    g.fillStyle = 'rgba(25,27,32,.13)'; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore();
    var th = TAU * R.rps * t, ct = Math.cos(R.tilt), st = Math.sin(R.tilt);
    g.lineCap = 'round';
    for (var gh = 4; gh >= 0; gh--) {                          // motion-blur ghosts behind each blade
      g.strokeStyle = 'rgba(20,22,26,' + (gh ? .16 * (1 - gh / 5) : .62).toFixed(3) + ')';
      g.lineWidth = R.lw * (gh ? 1.6 : 1);
      g.beginPath();
      for (var b = 0; b < 4; b++) {
        var a = th + b * TAU / 4 - gh * .16, ex = R.rx * Math.cos(a), ey = R.ry * Math.sin(a);
        g.moveTo(R.cx, R.cy); g.lineTo(R.cx + ex * ct - ey * st, R.cy + ex * st + ey * ct);
      }
      g.stroke();
    }
    var h = R.hub; g.fillStyle = '#16181c'; g.beginPath(); g.ellipse(h[0], h[1], h[2] * 1.4, h[2], 0, 0, TAU); g.fill();
    g.fillRect(h[0] - h[2] * .45, R.cy, h[2] * .9, h[1] - R.cy + h[2]);  // mast between hub and blades
    if (R.tail) {                                                  // tail rotor: small disc facing us
      var T = R.tail, ta = TAU * R.rps * 1.9 * t;
      g.fillStyle = 'rgba(25,27,32,.12)'; g.beginPath(); g.arc(T.cx, T.cy, T.r, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(20,22,26,.55)'; g.lineWidth = 1.3; g.beginPath();
      g.moveTo(T.cx - Math.cos(ta) * T.r, T.cy - Math.sin(ta) * T.r); g.lineTo(T.cx + Math.cos(ta) * T.r, T.cy + Math.sin(ta) * T.r);
      g.moveTo(T.cx - Math.sin(ta) * T.r, T.cy + Math.cos(ta) * T.r); g.lineTo(T.cx + Math.sin(ta) * T.r, T.cy - Math.cos(ta) * T.r);
      g.stroke();
    }
  }

  // ---------- loop: only while the hero is visible; 30 fps on touch devices ----------
  var on = true, raf = 0, last = 0, step = matchMedia('(pointer: coarse)').matches ? 1000 / 30 - 2 : 0;
  var prev = 0, avg = 16;
  function frame(now) {
    raf = 0; if (!on || document.hidden) { prev = 0; return; }
    // slow device: if frames keep arriving late, draw the life layer less often (never more than the page can afford)
    if (prev) { avg = avg * .95 + Math.min(now - prev, 200) * .05; if (avg > 40) step = Math.max(step, 1000 / 12 - 2); }
    prev = now;
    if (now - last >= step) {
      last = now; var t = now / 1000;
      for (var i = 0; i < flags.length; i++) drawFlag(flags[i], t);
      for (var j = 0; j < rotors.length; j++) drawRotor(rotors[j], t);
    }
    wake();
  }
  function wake() { if (ready && !raf) raf = requestAnimationFrame(frame); }
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { on = es[0].isIntersecting; wake(); }).observe(art);
  document.addEventListener('visibilitychange', wake);
  var rt; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { rotors.forEach(size); }, 200); });

  function start() { (img.decode ? img.decode() : Promise.resolve()).catch(function () {}).then(build); }
  if (img.complete && img.naturalWidth) start();
  img.addEventListener('load', start);                     // also re-builds if srcset swaps to the larger image
})();
