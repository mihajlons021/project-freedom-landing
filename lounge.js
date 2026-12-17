// Freedom Lounge: a private cinema on the bridge of a carrier. The room was modelled and lit in Blender; its light is baked
// in four gray layers (LED strips, neon, dusk from the window, the big screen), so here every layer gets its own live
// colour. The "screen" layer is tinted with the colours of the film that is playing: the film lights the room.
// To add a film: put <slug>.mp4, <slug>-p.mp4 (5 s silent preview) and <slug>.webp in /assets/pf/lounge/ and add a line to FILMS.
import * as T from '/assets/pf/lounge/three.module.min.js';

const A = '/assets/pf/lounge/', V = '?v=1';
const CUP_OVER = Date.now() > Date.UTC(2026, 11, 20, 22);          // the film names a date, so it explains itself afterwards
export const FILMS = [
  ['the-call', 'The Call', '8 fighters got the call. One gorilla who can\'t spell.' + (CUP_OVER ? ' Trailer for the cup on 20 Dec 2026.' : ''), 34, 'Film'],
  ['wrong-funeral', 'Wrong Funeral', 'Everybody came to bury us. Nobody checked the coffin.', 46, 'Film'],
  ['air-battle', 'Air Battle', 'Five worlds, five bombers and one very angry pilot.', 34, 'Game', 'https://airbattle.projectfreedom.fun/'],
  ['launchpad', '3 AM', 'A man, a fridge light and the worst drawing of a pigeon.', 38, 'Film'],
  ['pizza', 'The Last Slice', 'Everybody wants a slice. A robot wants all of them.', 32, 'Film'],
  ['pigeon', 'Who Is That Pigeon?', 'It stole the fries. Then it stole the internet.', 32, 'Film'],
  ['marko', 'Marko, 22', 'Full-time degen. For about a minute.', 36, 'Film'],
  ['rug-runner', 'Rug Runner', 'Stomp the pills, turn BOSS, outrun the rug.', 32, 'Game', 'https://rugrunner.projectfreedom.fun/'],
  ['memecoin-war', 'The Memecoin War', 'The sky was red. Then somebody put on sunglasses.', 34, 'Film'],
].map(([id, title, line, sec, kind, play]) => ({ id, title, line, sec, kind, play }));
const N = FILMS.length, $ = s => document.querySelector(s), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches, saver = !!navigator.connection?.saveData;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } } };
const time = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const seen = new Set(store.get('lounge_seen', []).filter(id => FILMS.some(f => f.id === id)));

// ---------- state ----------
let mode = 'door', cur = Math.max(0, FILMS.findIndex(f => f.id === new URLSearchParams(location.search).get('film'))), pos = cur, goal = cur, gl = null, nextTimer = 0;
const film = $('#film'), body = document.body;

// ---------- page ----------
function setMode(m) { mode = m; body.dataset.mode = m; music(); }

// ---- room music: our own track, very quiet, silent while a film is on ----
const MUSIC = .195, LEAD = .5, BAR32 = 32 * 4 * 60 / 88;          // the file has half a second of the loop on both ends, so the joint is never heard
let ac = null, amp = null, tune = store.get('lounge_music', true), loading = false;
function music() {
  const b = $('#tune'); b.setAttribute('aria-pressed', tune);
  if (!ac) return;
  const on = tune && mode === 'lounge' && !document.hidden;
  if (on) { if (ac.state !== 'running') ac.resume().catch(() => {}); if (!loading) load(); }
  amp.gain.cancelScheduledValues(ac.currentTime); amp.gain.setTargetAtTime(on ? MUSIC : 0, ac.currentTime, on ? .9 : .25);
  if (document.hidden || !tune) setTimeout(() => { if (document.hidden || !tune) ac.suspend().catch(() => {}); }, 1200);
}
async function load() {
  loading = true;
  try {
    const r = await fetch(A + 'room.mp3?v=2'); if (!r.ok) throw 0; const d = await r.arrayBuffer();
    const buf = await new Promise((ok, no) => ac.decodeAudioData(d, ok, no)), s = ac.createBufferSource();
    s.buffer = buf; s.loop = true; s.loopStart = LEAD; s.loopEnd = LEAD + BAR32; s.connect(amp); s.start(0, LEAD);
  } catch { loading = false; }                                   // no music is fine, the room still works
}
function unlock() { if (ac) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { ac = new C(); amp = ac.createGain(); amp.gain.value = 0; amp.connect(ac.destination); } catch { ac = null; } }
function label() {
  const f = FILMS[cur];
  $('#title').textContent = f.title; $('#line').textContent = f.line; $('#meta').textContent = `${f.kind} · ${time(f.sec)}${seen.has(f.id) ? ' · Seen' : ''}`;
  $('#play').hidden = $('#w-play').hidden = !f.play; if (f.play) $('#play').href = $('#w-play').href = f.play;
  $('#w-title').textContent = f.title; $('#count').textContent = `${seen.size} of ${N} seen`;
  document.querySelectorAll('#list li').forEach((li, i) => { li.classList.toggle('on', i === cur); li.classList.toggle('seen', seen.has(FILMS[i].id)); });
  const t = $('#title'); t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
}
function go(i) {                                   // i may run past the ends: the rail is a circle
  clearNext(); goal += ((i - goal) % N + N + N / 2) % N - N / 2; goal = Math.round(goal); cur = ((goal % N) + N) % N;
  label(); gl?.preview();
}
function watch(i = cur) {
  if (i !== cur) go(i); closeList(); clearNext(); setMode('watch');
  const f = FILMS[cur]; if (film.dataset.id !== f.id) { film.dataset.id = f.id; film.src = A + f.id + '.mp4' + V; $('#bar').value = 0; }
  film.muted = store.get('lounge_mute', false); film.play().catch(() => { film.muted = true; mute(); film.play().catch(() => {}); });
  history.replaceState(null, '', '?film=' + f.id); document.title = f.title + ' · Freedom Lounge'; mute(); poke(); $('#w-pause').focus({ preventScroll: true });
}
function leave() { film.pause(); clearNext(); setMode('lounge'); history.replaceState(null, '', location.pathname); document.title = 'Freedom Lounge · Project Freedom'; label(); gl?.preview(); $('#watch').focus({ preventScroll: true }); }
// film volume: one slider for all films, remembered; the ear hears the square as even steps
let vol = clamp01(store.get('lounge_vol', 100)); function clamp01(v) { return Math.max(0, Math.min(100, Number(v) || 0)); }
film.volume = .5; const canVol = Math.abs(film.volume - .5) < .01; $('#vol').hidden = !canVol;      // iPhones allow only their own volume buttons
function setVol(v) { vol = clamp01(v); store.set('lounge_vol', vol); film.muted = vol === 0; store.set('lounge_mute', film.muted); mute(); poke(); }
function mute() { if (canVol) film.volume = (vol / 100) ** 2; const sh = film.muted ? 0 : vol; $('#vol').value = sh; $('#vol').style.setProperty('--p', sh + '%'); $('#w-mute').setAttribute('aria-pressed', film.muted); $('#w-mute').setAttribute('aria-label', film.muted ? 'Sound on' : 'Sound off'); }
function clearNext() { clearInterval(nextTimer); nextTimer = 0; $('#next').hidden = true; }
film.addEventListener('ended', () => {
  if (mode !== 'watch') return;
  const full = seen.size < N; seen.add(FILMS[cur].id); store.set('lounge_seen', [...seen]); label();
  if (full && seen.size === N) { toast('Full house. You have seen every film, the gold lights are yours.'); lights('gold'); }
  let n = 6; const f = FILMS[(cur + 1) % N]; $('#next-t').textContent = f.title; $('#next').hidden = false; poke(1e6);
  const tick = () => { n--; $('#next-n').textContent = n; if (n <= 0) watch((cur + 1) % N); }; tick(); nextTimer = setInterval(tick, 1000);
});
film.addEventListener('timeupdate', () => { if (film.duration && !dragging) $('#bar').value = film.currentTime / film.duration * 1000; $('#w-time').textContent = `${time(film.currentTime)} / ${time(film.duration || FILMS[cur].sec)}`; $('#bar').style.setProperty('--p', $('#bar').value / 10 + '%'); });
film.addEventListener('play', () => body.classList.remove('paused')); film.addEventListener('pause', () => body.classList.add('paused'));
film.addEventListener('waiting', () => body.classList.add('wait')); for (const e of ['playing', 'pause', 'error']) film.addEventListener(e, () => body.classList.remove('wait'));
film.addEventListener('error', () => { if (mode === 'watch') toast('This film did not load. Check your connection and try again.'); film.dataset.id = ''; });
const toggle = () => { if (film.ended) clearNext(); film.paused ? film.play().catch(() => {}) : film.pause(); poke(); };
let dragging = false; $('#bar').addEventListener('pointerdown', () => { dragging = true; }); addEventListener('pointerup', () => { dragging = false; });
$('#bar').addEventListener('input', e => { clearNext(); if (film.duration) film.currentTime = e.target.value / 1000 * film.duration; e.target.style.setProperty('--p', e.target.value / 10 + '%'); poke(); });
let idle = 0; function poke(ms = 2600) { body.classList.remove('still'); clearTimeout(idle); idle = setTimeout(() => { if (mode === 'watch' && !film.paused) body.classList.add('still'); }, ms); }
for (const e of ['pointermove', 'pointerdown', 'keydown', 'focusin']) addEventListener(e, () => { if (!nextTimer) poke(); }, { passive: true });
let toastT = 0; function toast(s) { const t = $('#toast'); t.textContent = s; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 4200); }
async function share() {
  const f = FILMS[cur], url = location.origin + '/lounge?film=' + f.id;
  if (navigator.share && touch) { try { await navigator.share({ title: f.title, text: `${f.title}, now showing in the Freedom Lounge`, url }); } catch { /* closed */ } return; }
  try { await navigator.clipboard.writeText(url); toast('Link copied. Send it to a friend.'); } catch { prompt('Copy this link', url); }
}
function full() {
  if (document.fullscreenElement) return document.exitFullscreen();
  if (document.documentElement.requestFullscreen) return document.documentElement.requestFullscreen().catch(() => {});
  film.webkitEnterFullscreen?.();                  // iPhone
}
const LIGHTS = { storm: [[.62, .2, 1], [.36, 1, .12]], red: [[1, .05, .1], [1, .28, .05]], ice: [[.15, .5, 1], [.5, .95, 1]], off: [[.05, .04, .09], [.03, .06, .03]], gold: [[1, .62, .16], [1, .82, .3]] };
const LN = { storm: 'Storm', red: 'Red alert', ice: 'Ice', off: 'Lights off', gold: 'Full house' };
let light = store.get('lounge_light', 'storm'); if (!LIGHTS[light] || (light === 'gold' && seen.size < N)) light = 'storm';
function lights(k) { light = k; store.set('lounge_light', k); $('#l-name').textContent = LN[k]; body.dataset.light = k; }
$('#tune').onclick = () => { tune = !tune; store.set('lounge_music', tune); unlock(); music(); }; document.addEventListener('visibilitychange', music);
$('#lights').onclick = () => { const ks = Object.keys(LIGHTS).filter(k => k !== 'gold' || seen.size === N); lights(ks[(ks.indexOf(light) + 1) % ks.length]); };
const openList = () => { $('#prog').classList.add('on'); $('#prog').inert = false; $('#b-list').setAttribute('aria-expanded', 'true'); $('#prog-x').focus(); }, closeList = () => { if (!$('#prog').classList.contains('on')) return; $('#prog').classList.remove('on'); $('#prog').inert = true; $('#b-list').setAttribute('aria-expanded', 'false'); };
FILMS.forEach((f, i) => {
  const li = document.createElement('li'), a = document.createElement('a'); a.href = '?film=' + f.id;
  a.innerHTML = `<img src="${A}${f.id}.webp${V}" alt="" width="90" height="160" loading="lazy"><span><b></b><i></i><small>${f.kind} · ${time(f.sec)}</small></span>`; a.querySelector('b').textContent = f.title; a.querySelector('i').textContent = f.line;
  a.onclick = e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); watch(i); }; li.append(a); $('#list').append(li);
});
$('#prog').inert = true; $('#b-list').onclick = () => $('#prog').classList.contains('on') ? closeList() : openList(); $('#prog-x').onclick = () => { closeList(); $('#b-list').focus(); };
$('#enter').onclick = () => { unlock(); setMode('lounge'); if (new URLSearchParams(location.search).get('film')) setTimeout(watch, reduce ? 0 : 900); else { gl?.preview(); $('#watch').focus({ preventScroll: true }); } if (new URLSearchParams(location.search).get('film')) { film.src = A + FILMS[cur].id + '.mp4' + V; film.dataset.id = FILMS[cur].id; film.play().then(() => { if (mode !== 'watch') film.pause(); }).catch(() => {}); } };
$('#watch').onclick = () => watch(); $('#prev').onclick = () => go(goal - 1); $('#nxt').onclick = () => go(goal + 1);
$('#share').onclick = $('#w-share').onclick = share; $('#w-pause').onclick = toggle; $('#w-back').onclick = leave; $('#w-next').onclick = () => watch((cur + 1) % N); $('#w-full').onclick = full;
$('#vol').oninput = e => setVol(e.target.value);
$('#w-mute').onclick = () => { film.muted = !film.muted; if (!film.muted && vol === 0) vol = 50, store.set('lounge_vol', vol); store.set('lounge_mute', film.muted); mute(); }; $('#next-go').onclick = () => watch((cur + 1) % N); $('#next-no').onclick = () => { clearNext(); poke(); };
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || mode === 'door') return; const k = e.key, btn = e.target.closest?.('button,a,input');
  if (k === 'Escape') { if ($('#prog').classList.contains('on')) { closeList(); $('#b-list').focus(); } else if (mode === 'watch') leave(); return; }
  if ($('#prog').classList.contains('on')) return;
  if (mode === 'lounge') { if (k === 'ArrowLeft') go(goal - 1); else if (k === 'ArrowRight') go(goal + 1); else if (k === ' ' && !btn) { e.preventDefault(); watch(); } return; }
  if (canVol && (k === 'ArrowUp' || k === 'ArrowDown') && e.target.type !== 'range') { e.preventDefault(); setVol((film.muted ? 0 : vol) + (k === 'ArrowUp' ? 10 : -10)); return; }
  if (k === ' ' && !btn) { e.preventDefault(); toggle(); } else if (k === 'm') $('#w-mute').click(); else if (k === 'f') full();
  else if ((k === 'ArrowRight' || k === 'ArrowLeft') && e.target.id !== 'bar' && film.duration) { clearNext(); film.currentTime = clamp(film.currentTime + (k === 'ArrowRight' ? 5 : -5), 0, film.duration - .1); }
});
addEventListener('pagehide', () => film.pause());

// ---------- the room ----------
async function room() {
  const cv = $('#gl'), R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
  R.outputColorSpace = T.LinearSRGBColorSpace; R.setClearColor(0x020106); R.info.autoReset = true;           // the shaders do their own tone mapping and gamma
  const small = Math.min(innerWidth, innerHeight) < 700, scene = new T.Scene(), cam = new T.PerspectiveCamera(48, 1, .1, 90), mir = new T.PerspectiveCamera(); mir.matrixAutoUpdate = false; mir.matrixWorldAutoUpdate = false;
  const best = Math.min(devicePixelRatio || 1, small ? 2 : 1.6); let dpr = best, ups = 0, good = 0;
  const get = (u, t) => fetch(A + u + V).then(r => { if (!r.ok) throw new Error(u); return t ? r.json() : r.arrayBuffer(); });
  let done = 0; const step = () => { done++; $('#load').style.setProperty('--p', Math.min(1, done / 24)); };
  const img = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => { step(); ok(i); }; i.onerror = () => no(new Error(u)); i.src = A + u + V; });
  const tex = (i, gray) => { const t = new T.Texture(i); if (gray) t.format = T.RedFormat; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = gray ? 4 : 8; t.needsUpdate = true; return t; };
  const LAY = ['strip', 'neon', 'window', 'screen'];
  const [meta, bin, sea, ...maps] = await Promise.all([get('room.json', 1), get('room.bin'), img('sea.webp'), ...['room', 'props', 'floor'].flatMap(k => LAY.map(l => img(`${k}_${l}.webp`)))]); step(); step();
  await document.fonts.load('80px Anton').catch(() => {});

  const C3 = () => new T.Vector3();
  const U = { cA: { value: C3() }, cB: { value: C3() }, cW: { value: new T.Vector3(.55, .34, .62) }, s0: { value: C3() }, s1: { value: C3() }, s2: { value: C3() }, time: { value: 0 }, dim: { value: 1 }, flash: { value: 0 } };
  const COMMON = `uniform vec3 cA,cB,cW,s0,s1,s2;uniform float time,dim,flash;
    vec3 tone(vec3 c){c*=1.15;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}`;
  const VS = 'varying vec2 vUv;varying vec3 vP;void main(){vUv=uv;vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}';
  const BAKE = `uniform sampler2D m0,m1,m2,m3;uniform vec4 k;varying vec2 vUv;varying vec3 vP;
    vec3 lit(){float a=texture2D(m0,vUv).r,b=texture2D(m1,vUv).r,w=texture2D(m2,vUv).r,s=texture2D(m3,vUv).r;
      vec3 sc=mix(s2,mix(s1,s0,smoothstep(2.4,5.2,vP.y)),smoothstep(0.,2.6,vP.y+.4));
      return a*a*k.x*cA+b*b*k.y*cB+w*w*k.z*(cW*dim+flash*vec3(.7,.75,1.))+s*s*k.w*sc;}`;
  const mk = (fs, u = {}, o = {}) => new T.ShaderMaterial({ uniforms: { ...U, ...u }, vertexShader: VS, fragmentShader: COMMON + fs, side: T.DoubleSide, ...o });
  const geo = k => { const m = meta[k], g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(bin, m.p[0], m.p[1]), 3)); g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(bin, m.u[0], m.u[1]), 2, true)); g.setIndex(new T.BufferAttribute(new Uint32Array(bin, m.i[0], m.i[1]), 1)); return g; };
  const baked = (k, o) => { const q = maps.slice(o, o + 4).map(i => tex(i, true)); return { m0: { value: q[0] }, m1: { value: q[1] }, m2: { value: q[2] }, m3: { value: q[3] }, k: { value: new T.Vector4(...LAY.map(l => meta.scale[k][l])) } }; };
  const add = (g, m, p = scene) => { const o = new T.Mesh(g, m); p.add(o); return o; };
  const roomM = add(geo('room'), mk(BAKE + 'void main(){gl_FragColor=vec4(tone(lit()*vec3(.95,.97,1.05)),1.);}', baked('room', 0)));
  const props = add(geo('props'), mk(BAKE + 'void main(){gl_FragColor=vec4(tone(lit()*1.25),1.);}', baked('props', 4)));
  const neon = n => mk(`void main(){vec3 c=${n};float m=max(c.r,max(c.g,c.b));gl_FragColor=vec4(tone(c*2.6+m*.5*smoothstep(.1,.6,m)),1.);}`);
  add(geo('neonA'), neon('cA')); add(geo('neonB'), neon('cB'));
  // the Strait outside: moving water, lightning, blinking mast lights
  const seaM = add(new T.PlaneGeometry(74, 41.3), mk(`uniform sampler2D map;varying vec2 vUv;void main(){vec2 u=vUv;float w=smoothstep(.37,.1,u.y);u.x+=w*.004*sin(u.y*190.+time*1.7)+w*.002*sin(u.x*90.-time);u.y+=w*.0035*sin(u.x*70.+u.y*120.+time*1.3);
      vec3 c=pow(texture2D(map,u).rgb,vec3(2.2));float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,.8)*vec3(.72,.6,1.)*(.42+.6*dim);float sky=smoothstep(.36,.6,vUv.y);
      c+=flash*sky*(.25+noise(vUv*vec2(9.,6.)+3.))*vec3(.55,.5,.95)*(.25+l*2.);
      float rain=pow(noise(vec2(vUv.x*420.+vUv.y*30.,vUv.y*14.+time*9.)),9.);c+=rain*.05*(1.+flash*5.);gl_FragColor=vec4(tone(c),1.);}`, { map: { value: tex(sea) } }));
  seaM.position.set(7.5, 8.6, -34);
  // wet floor: the room rendered once more from below, blurred by the distance from the camera and by puddles
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 0 }), res = { value: new T.Vector2(1, 1) };
  const floor = add(geo('floor'), mk(`uniform sampler2D refl;uniform vec2 res;` + BAKE + `void main(){vec3 base=lit();vec2 q=gl_FragCoord.xy/res;float n=noise(vP.xz*1.1)*.65+noise(vP.xz*3.7)*.35,wet=smoothstep(.32,.66,n);
      float d=distance(vP,cameraPosition);vec2 rip=(vec2(noise(vP.xz*26.),noise(vP.xz*26.+7.))-.5)*.012*(1.2-wet);vec2 r=vec2(.0022,.011)*(2.3-1.7*wet);float a=hash(gl_FragCoord.xy)*6.28;vec3 c=vec3(0.);
      for(int i=0;i<8;i++){float t=(float(i)+.5)/8.;float g=a+float(i)*2.4;vec2 o=vec2(cos(g),sin(g))*sqrt(t)*r*(9./d+.35);vec3 s=texture2D(refl,q+rip+o).rgb;c+=pow(s,vec3(2.2));}c/=8.;
      float cosv=abs(normalize(cameraPosition-vP).y),f=mix(.26,.95,pow(1.-cosv,3.))*(.45+.55*wet);gl_FragColor=vec4(tone(base*.9+c*f*1.25),1.);}`, { refl: { value: rt.texture }, res, ...baked('floor', 8) }));

  // ---------- screens on the rail ----------
  const SW = 2.5875, SH = 4.6, TOP = 5.25, RR = 7.2, ST = 24 * Math.PI / 180, screens = [];
  const card = (f, i) => {                                           // poster with title, drawn here so it is always sharp
    const c = document.createElement('canvas'); c.width = small ? 576 : 720; c.height = c.width / 9 * 16; const x = c.getContext('2d'), w = c.width, h = c.height, t = tex(c);
    t.draw = im => { x.fillStyle = '#0b0714'; x.fillRect(0, 0, w, h); if (im) x.drawImage(im, 0, 0, w, h); const g = x.createLinearGradient(0, h * .5, 0, h); g.addColorStop(0, 'rgba(5,3,10,0)'); g.addColorStop(.75, 'rgba(5,3,10,.88)'); g.addColorStop(1, 'rgba(5,3,10,.97)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.textBaseline = 'alphabetic'; let s = w * .185; const words = f.title.toUpperCase().split(' '), lines = []; let l = ''; for (const q of words) { const z = l ? l + ' ' + q : q; if (z.length > 10 && l) { lines.push(l); l = q; } else l = z; } lines.push(l);
      x.font = `${s}px Anton`; const mw = Math.max(...lines.map(q => x.measureText(q).width)); s = Math.min(s * (w * .86) / mw, w * .25); x.font = `${s}px Anton`;
      let y = h * .925 - (lines.length - 1) * s * 1.06; lines.forEach((q, j) => { x.fillStyle = j === lines.length - 1 ? '#7CFF2E' : '#fff'; x.fillText(q, w * .07, y); y += s * 1.06; });
      x.fillStyle = 'rgba(255,255,255,.78)'; x.font = `600 ${w * .042}px "Chakra Petch",sans-serif`; x.fillText(`${f.kind}  ·  ${time(f.sec)}`, w * .07, h * .965); t.needsUpdate = true; };
    t.draw(null); img(f.id + '.webp').then(t.draw).catch(() => {}); return t;
  };
  const box = new T.BoxGeometry(1, 1, 1), halo = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.45, '#555'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return tex(c); })();
  const frameFS = `uniform float on;varying vec2 vUv;varying vec3 vP;void main(){vec3 c=vec3(.012,.011,.018)+cA*.05*smoothstep(3.,5.5,vP.y)+s1*.03;gl_FragColor=vec4(tone(c),1.);}`;
  const ring = `uniform sampler2D map;uniform float bright,mixv,hov;uniform sampler2D vid;varying vec2 vUv;void main(){vec3 p=texture2D(map,vUv).rgb,v=texture2D(vid,vUv).rgb;vec3 c=mix(p,v,mixv)*bright;vec2 e=min(vUv,1.-vUv)*vec2(9.,16.);float b=smoothstep(.16,.05,min(e.x,e.y));c=mix(c,vec3(.49,1.,.18),b*hov);gl_FragColor=vec4(c,1.);}`;
  const black = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
  FILMS.forEach((f, i) => {
    const g = new T.Group(); scene.add(g); const u = { map: { value: card(f, i) }, vid: { value: black }, bright: { value: .5 }, mixv: { value: 0 }, hov: { value: 0 } };
    const h = add(new T.PlaneGeometry(SW * 2.5, SH * 1.75), mk('uniform sampler2D map;uniform vec3 col;varying vec2 vUv;void main(){gl_FragColor=vec4(col*pow(texture2D(map,vUv).r,1.6),1.);}', { map: { value: halo }, col: { value: C3() } }, { blending: T.AdditiveBlending, depthWrite: false, transparent: true }), g); h.position.z = -.35;
    const fr = add(box, mk(frameFS, { on: { value: 0 } }), g); fr.scale.set(SW + .12, SH + .12, .14); fr.position.z = -.08;
    for (const s of [-1, 1]) { const arm = add(box, fr.material, g); arm.scale.set(.07, .75, .07); arm.position.set(s * SW * .32, SH / 2 + .34, -.08); }
    const face = add(new T.PlaneGeometry(SW, SH), mk(ring, u), g); face.userData.i = i; screens.push({ g, u, h, face, rel: 9 });
  });
  // dust in the light of the screen
  const DN = small ? 160 : 340, dp = new Float32Array(DN * 3); for (let i = 0; i < DN; i++) { dp[i * 3] = (Math.random() - .5) * 11; dp[i * 3 + 1] = Math.random() * 5.6; dp[i * 3 + 2] = Math.random() * 11 - 4.6; }
  const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(dp, 3));
  const dust = new T.Points(dg, new T.ShaderMaterial({ uniforms: { ...U, px: { value: 1 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'uniform float time,px;varying float a;void main(){vec3 p=position;p.x+=sin(time*.13+position.y*3.)*.5;p.y=mod(p.y+time*.035+sin(time*.2+position.x*4.)*.2,5.6);p.z+=cos(time*.1+position.x*2.)*.4;vec4 v=viewMatrix*vec4(p,1.);a=(.35+.65*fract(position.x*7.3))*smoothstep(9.,2.,distance(p,vec3(0.,2.9,-4.6)));gl_PointSize=px*(1.+fract(position.z*5.))*9./-v.z;gl_Position=projectionMatrix*v;}',
    fragmentShader: 'uniform vec3 s1,cA;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4((s1*1.5+cA*.05)*a*smoothstep(.5,.05,d),1.);}' })); dust.frustumCulled = false; scene.add(dust);

  // ---------- film textures and the light they throw ----------
  const pv = document.createElement('video'); pv.muted = pv.loop = pv.playsInline = true; pv.setAttribute('playsinline', ''); pv.preload = 'auto';
  const vt = v => { const t = new T.VideoTexture(v); t.colorSpace = T.NoColorSpace; t.minFilter = t.magFilter = T.LinearFilter; return t; }; const ft = vt(film), pt = vt(pv);
  const sc = document.createElement('canvas'); sc.width = 6; sc.height = 12; const sx = sc.getContext('2d', { willReadFrequently: true }), tgt = [C3(), C3(), C3()]; let sampled = 0;
  const lin = x => Math.pow(x / 255, 2.2);
  function sample(src) {
    try { sx.drawImage(src, 0, 0, 6, 12); const d = sx.getImageData(0, 0, 6, 12).data; for (let b = 0; b < 3; b++) { let r = 0, g = 0, l = 0; for (let y = b * 4; y < b * 4 + 4; y++) for (let x = 0; x < 6; x++) { const o = (y * 6 + x) * 4; r += lin(d[o]); g += lin(d[o + 1]); l += lin(d[o + 2]); } tgt[b].set(r / 24, g / 24, l / 24); const m = (tgt[b].x + tgt[b].y + tgt[b].z) / 3; tgt[b].set(...[tgt[b].x, tgt[b].y, tgt[b].z].map(q => Math.max(0, m + (q - m) * 1.45))); } } catch { /* frame not ready */ }
  }
  let pvT = 0; const preview = () => { clearTimeout(pvT); pv.pause(); pv.dataset.ok = ''; if (mode !== 'lounge' || reduce || saver) return; pvT = setTimeout(() => { pv.src = A + FILMS[cur].id + '-p.mp4' + V; pv.dataset.id = FILMS[cur].id; pv.play().then(() => { pv.dataset.ok = 1; }).catch(() => {}); }, 650); };

  // ---------- camera and input ----------
  const P = new T.Vector3(0, 4.3, 8.6), L = new T.Vector3(0, 3.4, -5), tp = C3(), tl = C3(), mouse = { x: 0, y: 0, sx: 0, sy: 0 }; let fov = 48, hov = -1;
  function shot() {
    const asp = cam.aspect, tall = asp < .8; fov = tall ? 58 : 48; const th = Math.tan(fov * Math.PI / 360);
    if (mode === 'watch') { const pad = tall ? 1.0 : 1.16, d = Math.max(SH * pad / 2 / th, SW * (tall ? 1.02 : 1.1) / 2 / (th * asp)); tp.set(mouse.sx * .12, 2.95 + mouse.sy * .06, -5.05 + d); tl.set(0, tall ? 2.95 - Math.max(0, d * th - SH / 2) * .32 : 2.95, -5.2); }
    else if (mode === 'door') { tp.set(Math.sin(U.time.value * .12) * 1.2, 4.1, 8.5); tl.set(0, 2.9, -5); }
    else if (tall) { tp.set(mouse.sx * .3, 2.5, 7.4); tl.set(0, 1.95, -5); }
    else { tp.set(mouse.sx * .75, 2.5 + mouse.sy * .25, 7.5); tl.set(mouse.sx * .25, 2.22, -5); }
  }
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = 1 - e.clientY / innerHeight * 2; } }, { passive: true });
  const ray = new T.Raycaster(), pick = e => { ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, cam); return ray.intersectObjects(screens.filter(s => s.g.visible).map(s => s.face))[0]?.object.userData.i ?? -1; };
  let down = null; cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, g: goal, m: false, t: performance.now() }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!down) { hov = mode === 'lounge' && e.pointerType === 'mouse' ? pick(e) : -1; cv.style.cursor = hov >= 0 ? 'pointer' : ''; return; } const dx = e.clientX - down.x; if (Math.abs(dx) > 9) down.m = true; if (down.m && mode === 'lounge') pos = down.g - dx / innerWidth * (cam.aspect < .8 ? 1.5 : 3.2); });
  const up = e => { if (!down) return; const q = down, dx = e.clientX - q.x, v = dx / Math.max(1, performance.now() - q.t); down = null;
    if (mode === 'lounge') { if (q.m) { const to = Math.abs(v) > .35 ? q.g - Math.sign(dx) : Math.round(pos); go(to); } else if (e.type === 'pointerup') { const i = pick(e); if (i === cur) watch(); else if (i >= 0) go(i); } }
    else if (mode === 'watch' && e.type === 'pointerup') { if (q.m && Math.abs(dx) > 60 && touch) watch(((cur - Math.sign(dx)) % N + N) % N); else if (!q.m) { if (touch && body.classList.contains('still')) poke(); else toggle(); } } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  let wheel = 0; cv.addEventListener('wheel', e => { if (mode !== 'lounge') return; const n = performance.now(); if (n - wheel < 320 || Math.abs(e.deltaX + e.deltaY) < 12) return; wheel = n; go(goal + Math.sign(e.deltaX + e.deltaY)); }, { passive: true });

  function size() { const w = innerWidth, h = innerHeight; R.setPixelRatio(dpr); R.setSize(w, h, false); cam.aspect = w / h; const bw = R.domElement.width, bh = R.domElement.height; res.value.set(bw, bh); rt.setSize(Math.round(bw * .4), Math.round(bh * .4)); dust.material.uniforms.px.value = dpr; }
  addEventListener('resize', size); size();
  const col = [new T.Vector3(...LIGHTS[light][0]), new T.Vector3(...LIGHTS[light][1])], vec = C3();
  let fwd = 2.3, part = 1, last = performance.now(), slow = 0, frames = 0, nextFlash = 5, fl = 0, stopped = false;
  function frame(now) {
    if (stopped) return; requestAnimationFrame(frame); if (document.hidden) { last = now; return; }
    const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; const t = U.time.value += dt, w = mode === 'watch';
    frames++; if (frames > 40 && raw < .5) { slow = slow * .95 + raw * .05; if (slow > .034 && dpr > .8 && frames % 45 === 0) { dpr = Math.max(.8, dpr * .82); size(); good = 0; } else if (slow < .019 && dpr < best && ups < 3) { if (++good > 240) { dpr = Math.min(best, dpr * 1.2); ups++; good = 0; size(); } } }
    for (const k of ['x', 'y']) mouse['s' + k] = damp(mouse['s' + k], touch || reduce ? Math.sin(t * (k === 'x' ? .21 : .17)) * (reduce ? 0 : .5) : mouse[k], 3, dt);
    shot(); const k = reduce ? 60 : w ? 2.6 : 2.1; P.x = damp(P.x, tp.x, k, dt); P.y = damp(P.y, tp.y, k, dt); P.z = damp(P.z, tp.z, k, dt); L.x = damp(L.x, tl.x, k, dt); L.y = damp(L.y, tl.y, k, dt); L.z = tl.z; cam.fov = damp(cam.fov, fov, k, dt); cam.position.copy(P); cam.lookAt(L); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    if (!down?.m) pos = damp(pos, goal, reduce ? 60 : 5.2, dt);
    // lights
    const D = w ? (film.paused ? .45 : .13) : mode === 'door' ? .8 : 1; U.dim.value = damp(U.dim.value, w ? .35 : 1, 1.8, dt); const set = LIGHTS[light]; [U.cA, U.cB].forEach((u, i) => { vec.set(...set[i]); col[i].lerp(vec, 1 - Math.exp(-2.5 * dt)); const fk = i === 0 && light === 'red' && !reduce ? .55 + .45 * Math.sin(t * 2.6) : 1; const b = D * fk * (i ? .9 : 1); vec.copy(col[i]).multiplyScalar(b); u.value.lerp(vec, 1 - Math.exp(-3 * dt)); });
    if (!reduce && !w) { nextFlash -= dt; if (nextFlash < 0) { fl = .5 + Math.random() * .5; nextFlash = 7 + Math.random() * 13; } } fl = Math.max(0, fl - dt * 1.9); U.flash.value = fl * fl * (w ? .25 : .9);
    // screens
    const filmOn = film.readyState >= 2 && film.dataset.id === FILMS[cur].id && w, prevOn = !w && pv.dataset.ok && pv.readyState >= 2 && pv.dataset.id === FILMS[cur].id;
    part = damp(part, w ? 1.75 : 1, reduce ? 60 : 1.9, dt);     // the other screens draw apart like a curtain
    fwd = damp(fwd, w ? 0 : 2.3, reduce ? 60 : 2.4, dt);      // the chosen screen slides out on its rail, and back into place for watching
    screens.forEach((s, i) => {
      let r = ((i - pos) % N + N + N / 2) % N - N / 2; s.rel = r; const a = Math.abs(r), act = clamp(1 - a, 0, 1), an = r * ST * part, sz = .78 + .22 * act; s.g.visible = a < N / 2 - .35 && Math.abs(an) < 1.75; const rad = RR - act * fwd;
      s.g.position.set(Math.sin(an) * rad, TOP - SH * sz / 2, 2 - Math.cos(an) * rad); s.g.rotation.y = -an; s.g.scale.setScalar(sz);
      const on = i === cur; s.u.hov.value = damp(s.u.hov.value, (hov === i && !on) ? 1 : 0, 10, dt); const b = mode === 'door' ? (on ? .3 : .12) : on ? 1 : w ? .1 : clamp(.62 - a * .09, .2, .6) + s.u.hov.value * .35; s.u.bright.value = damp(s.u.bright.value, b, 4, dt);
      const vid = on && (filmOn || prevOn); if (vid) s.u.vid.value = filmOn ? ft : pt; s.u.mixv.value = vid ? damp(s.u.mixv.value, 1, 5, dt) : on ? damp(s.u.mixv.value, 0, 9, dt) : 0;
      const hc = s.h.material.uniforms.col.value; if (on) hc.copy(U.s1.value).multiplyScalar(.42); else hc.lerp(vec.copy(U.cA.value).multiplyScalar(w ? .0 : .1), 1 - Math.exp(-4 * dt));
    });
    if (now - sampled > (w ? 90 : 140)) { sampled = now; if (filmOn) sample(film); else if (prevOn) sample(pv); else sample(screens[cur].u.map.value.image); }
    const gain = (w ? 3.2 : 1.5) * clamp(1.15 - Math.abs(pos - goal), .25, 1); [U.s0, U.s1, U.s2].forEach((u, i) => { vec.copy(tgt[i]).multiplyScalar(gain); u.value.lerp(vec, 1 - Math.exp(-9 * dt)); });
    // reflection, then the picture
    mir.projectionMatrix.copy(cam.projectionMatrix); mir.projectionMatrixInverse.copy(cam.projectionMatrixInverse); mir.matrixWorld.makeScale(1, -1, 1).multiply(cam.matrixWorld); mir.matrixWorldInverse.copy(mir.matrixWorld).invert();
    floor.visible = dust.visible = false; if (frames % 2 || slow < .02) { R.setRenderTarget(rt); R.render(scene, mir); R.setRenderTarget(null); } floor.visible = dust.visible = true; R.render(scene, cam);
  }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); stopped = true; plain(); });
  R.compile(scene, cam); requestAnimationFrame(frame);
  gl = { preview, get stats() { return { calls: R.info.render, dpr, slow, pos, P: P.toArray() }; } }; window.__lounge = gl; body.classList.add('ready');
}
function plain() { body.classList.add('plain', 'ready'); }                // no WebGL: the same page with a normal player and the programme
label(); lights(light); setMode('door');
const asked = new URLSearchParams(location.search).get('film'); if (asked && FILMS[cur].id === asked) { $('#enter').textContent = `Watch ${FILMS[cur].title}`; }
room().catch(e => { console.warn('lounge: plain mode,', e.message); plain(); });
