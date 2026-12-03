import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Clark } from './clark.js';
import { NavGrid, PathTrack } from './nav.js';
import { drawSection, makePanel, updatePanel, PANEL_W, PANEL_H } from './panel.js';
import { PROFILE, SECTIONS, CLARK_LINES } from './content.js';

// ── Where each section lives in the level ─────────────────────
// probe: a point in the room; dir: which wall (from the probe) to pin the notice on.
const ROOMS = {
  about:      { probe: [-12.9, 8.0],  dir: [0, -1] },
  experience: { probe: [-25.0, 18.0], dir: [0, 1] },
  work:       { probe: [3.0, -3.0],   dir: [0, -1] },
  projects:   { probe: [23.5, -22.0], dir: [0, -1] },
  skills:     { probe: [28.0, 11.2],  dir: [1, 0] },
  contact:    { probe: [3.0, 18.0],   dir: [0, 1] },
};
const LOBBY = { x: 8.0, z: 18.0, face: [0, -1] }; // in front of the lift
const PANEL_CENTER_Y = 1.45;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = () => innerWidth <= 760;

// ── Renderer / scene ──────────────────────────────────────────
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8f8240);
scene.fog = new THREE.Fog(0xcfc07a, 14, 42);
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.05, 90);
camera.position.set(8, 1.6, 14.5);

// Clark is lit (the level is baked/unlit): warm fluorescent fill from above.
scene.add(new THREE.HemisphereLight(0xfff4c8, 0x8a7a3a, 2.1));
const key = new THREE.DirectionalLight(0xfff1c0, 1.6); key.position.set(2, 6, 3); scene.add(key); scene.add(key.target);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.32, 0.55, 0.88);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const useBloom = !(isMobile() || /Mobi|Android/i.test(navigator.userAgent));

// ── UI refs ───────────────────────────────────────────────────
const $ = (id) => document.getElementById(id);
const ui = {
  loader: $('loader'), fill: $('loader-fill'), text: $('loader-text'), enter: $('enter-btn'),
  menu: $('menu-list'), home: $('home-btn'), bubble: $('bubble'), bubbleText: $('bubble-text'),
  skip: $('skip-btn'), read: $('read-btn'), bright: $('bright'), sound: $('sound-btn'),
  reader: $('reader'), readerBody: $('reader-body'), readerClose: $('reader-close'), minimap: $('minimap'), clock: $('clock'),
};
$('brand-name').textContent = PROFILE.name;
$('brand-role').textContent = PROFILE.role;

SECTIONS.forEach((s, i) => {
  const li = document.createElement('li');
  li.innerHTML = `<button class="menu-item" type="button" data-id="${s.id}"><span class="menu-num">${String(i + 1).padStart(2, '0')}</span>${s.label}</button>`;
  ui.menu.appendChild(li);
});
ui.menu.addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) goTo(b.dataset.id); });
ui.home.addEventListener('click', () => goTo('lobby'));

// ── Loading ───────────────────────────────────────────────────
const loader = new GLTFLoader();
const progress = { level: [0, 29.2e6], clark: [0, 3.5e6] };
function onProg(key) {
  return (e) => {
    progress[key] = [e.loaded, e.total || progress[key][1]];
    const l = progress.level[0] + progress.clark[0], t = progress.level[1] + progress.clark[1];
    const pct = Math.min(99, Math.round((l / t) * 100));
    ui.fill.style.width = pct + '%'; ui.text.textContent = `${pct}%  ·  ${(l / 1e6).toFixed(1)} / ${(t / 1e6).toFixed(1)} MB`;
  };
}
const [levelGltf, clarkGltf] = await Promise.all([
  loader.loadAsync('models/backrooms.glb', onProg('level')),
  loader.loadAsync('models/captain-clark.glb', onProg('clark')),
]);

// ── Level ─────────────────────────────────────────────────────
const level = levelGltf.scene;
scene.add(level);
const litMaterials = [];   // [material, baseColor, gain]
const wallMeshes = [];     // used for camera collision and placing notices
level.traverse((o) => {
  if (!o.isMesh) return;
  const m = o.material;
  const name = m.name || '';
  const gain = name === 'light' ? 2.4 : name === 'Lightsurround' ? 1.3 : 1;
  litMaterials.push([m, m.color.clone(), gain]);
  if (m.map) m.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  if (/Walls|Columns|Lift/.test(name)) wallMeshes.push(o);
});
level.updateMatrixWorld(true);
let brightness = parseFloat(ui.bright.value);
let flicker = 1;
function applyLights() {
  for (const [m, base, gain] of litMaterials) m.color.copy(base).multiplyScalar(brightness * flicker * gain);
  scene.background.setRGB(0.62, 0.57, 0.3).multiplyScalar(brightness * flicker);
}
applyLights();
ui.bright.addEventListener('input', () => { brightness = parseFloat(ui.bright.value); applyLights(); });

// ── Clark ─────────────────────────────────────────────────────
const clark = new Clark(clarkGltf);
scene.add(clark.root);
clark.position.set(LOBBY.x, 0, LOBBY.z);
clark.heading = clark.targetHeading = Math.atan2(LOBBY.face[0], LOBBY.face[1]);

// ── Navigation ────────────────────────────────────────────────
const nav = new NavGrid(0.45);

// ── Stations (one wall notice per section) ────────────────────
const ray = new THREE.Raycaster();
const UP = new THREE.Vector3(0, 1, 0);
const stations = {};
SECTIONS.forEach((section, i) => {
  const r = ROOMS[section.id];
  if (!r) return;
  const origin = new THREE.Vector3(r.probe[0], PANEL_CENTER_Y, r.probe[1]);
  const dir = new THREE.Vector3(r.dir[0], 0, r.dir[1]).normalize();
  ray.set(origin, dir); ray.far = 30;
  const hit = ray.intersectObjects(wallMeshes, false)[0];
  const point = hit ? hit.point.clone() : origin.clone().addScaledVector(dir, 3);
  const normal = dir.clone().negate();                     // into the room
  // how deep the room is in front of the wall (for camera distance)
  ray.set(point.clone().addScaledVector(normal, 0.05), normal);
  const back = ray.intersectObjects(wallMeshes, false)[0];
  const depth = back ? back.distance : 10;
  const right = normal.clone().negate().cross(UP).normalize();   // viewer's right when facing the wall
  const center = new THREE.Vector3(point.x, PANEL_CENTER_Y, point.z);

  const holder = new THREE.Group();
  holder.position.copy(point).addScaledVector(normal, 0.03).setY(PANEL_CENTER_Y + PANEL_H / 2);
  holder.lookAt(holder.position.clone().add(normal));
  const panel = makePanel(drawSection(section, i, PROFILE), renderer);
  holder.add(panel);
  scene.add(holder);

  let stand = center.clone().addScaledVector(normal, 0.6).addScaledVector(right, -(PANEL_W / 2 + 0.7));
  if (!nav.walkable(stand.x, stand.z)) { const c = nav.center(nav.nearestFree(stand.x, stand.z)); stand.set(c.x, 0, c.z); }
  stand.y = 0;
  stations[section.id] = { section, index: i, center, normal, right, depth, panel, stand };
});
stations.lobby = { stand: new THREE.Vector3(LOBBY.x, 0, LOBBY.z), lobby: true };

// ── State ─────────────────────────────────────────────────────
let state = 'intro';          // intro | walking | presenting
let current = 'lobby';
let target = null;
let track = null, travelled = 0, travelSpeed = 0;
let bubbleTimer = 0, walkLineIdx = 0;
const camPos = camera.position.clone();
const camLook = new THREE.Vector3(LOBBY.x, 1.2, LOBBY.z);
const pointer = { x: 0, y: 0 };

function setActive(id, going) {
  document.querySelectorAll('.menu-item[data-id]').forEach((b) => {
    b.classList.toggle('active', b.dataset.id === id && !going);
    b.classList.toggle('going', b.dataset.id === id && going);
  });
}

function say(text, hold = 0) { ui.bubbleText.textContent = text; ui.bubble.hidden = !text; bubbleTimer = hold; }

function goTo(id) {
  const st = stations[id];
  if (!st || (id === current && state !== 'walking') || (id === target && state === 'walking')) return;
  if (stations[current]?.panel) stations[current].panel.userData.target = 0;
  clark.pointTarget = 0; clark.waveTarget = 0;
  ui.read.hidden = true;
  if (ui.reader.open) ui.reader.close();
  target = id;
  const pts = nav.findPath({ x: clark.position.x, z: clark.position.z }, { x: st.stand.x, z: st.stand.z });
  track = new PathTrack(pts);
  travelled = 0;
  travelSpeed = THREE.MathUtils.clamp(track.length / 7, 2.1, 4.6);
  state = 'walking';
  current = null;
  setActive(id, true);
  ui.skip.hidden = track.length < 4;
  say(id === 'lobby' ? 'Back to the lift we go!' : `${CLARK_LINES.walking[0]} To ${st.section.label}!`, 3);
  walkLineIdx = 0;
  history.replaceState(null, '', id === 'lobby' ? location.pathname : '#' + id);
  sfx.click();
}

function arrive() {
  state = 'presenting';
  current = target; target = null;
  clark.speed = 0;
  ui.skip.hidden = true;
  setActive(current, false);
  const st = stations[current];
  if (st.lobby) {
    clark.faceTowards(LOBBY.x + LOBBY.face[0], LOBBY.z + LOBBY.face[1]);
    clark.waveTarget = 1; setTimeout(() => (clark.waveTarget = 0), 1600);
    say(CLARK_LINES.lobby, 0);
    return;
  }
  // stand angled between the visitor and the notice, then point at it
  const toViewer = st.normal.clone();
  const toPanel = st.center.clone().sub(clark.position).setY(0).normalize();
  const face = toViewer.multiplyScalar(0.55).add(toPanel.multiplyScalar(0.45));
  clark.faceTowards(clark.position.x + face.x, clark.position.z + face.z);
  setTimeout(() => {
    if (current !== st.section.id) return;
    clark.uniforms.uSide.value = clark.sideToward(st.center.x, st.center.z);
    clark.pointTarget = 1;
    st.panel.userData.target = 1;
    sfx.unroll();
  }, 380);
  say(st.section.clarkSays, 0);
  ui.read.hidden = false;
}

ui.skip.addEventListener('click', () => { if (state === 'walking' && track) travelled = Math.max(travelled, track.length - 0.6); });

// ── Reader (accessible text version) ──────────────────────────
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function openReader() {
  const s = stations[current]?.section; if (!s) return;
  let h = `<h2>${esc(s.title)}</h2><p class="sub">${esc(s.subtitle || '')}</p>`;
  (s.paragraphs || []).forEach((p) => (h += `<p>${esc(p)}</p>`));
  (s.items || []).forEach((it) => (h += `<h3>${esc(it.heading)}</h3><p class="meta">${esc(it.meta)}</p><p>${esc(it.text)}</p>`));
  (s.groups || []).forEach((g) => (h += `<h3>${esc(g.heading)}</h3><ul class="tags">${g.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`));
  (s.links || []).forEach((l) => (h += `<p><span class="meta">${esc(l.label)}</span><br><a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.value)}</a></p>`));
  if (s.tags) h += `<ul class="tags">${s.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
  ui.readerBody.innerHTML = h;
  ui.reader.showModal();
}
ui.read.addEventListener('click', openReader);
ui.readerClose.addEventListener('click', () => ui.reader.close());
ui.reader.addEventListener('click', (e) => { if (e.target === ui.reader) ui.reader.close(); });
// Clicking the notice itself opens the readable version too.
canvas.addEventListener('click', (e) => {
  const st = stations[current]; if (!st?.panel) return;
  const ndc = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera); ray.far = 50;
  if (ray.intersectObject(st.panel, false).length) openReader();
});

// ── Sound: fluorescent hum + footsteps (Web Audio, no files) ──
const sfx = (() => {
  let ctx = null, master = null, on = false;
  function init() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    const hum = ctx.createGain(); hum.gain.value = 0.05; hum.connect(master);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(hum);
    [[60, 'sawtooth', 0.5], [120, 'sawtooth', 0.35], [180, 'square', 0.08], [119.4, 'sine', 0.4]].forEach(([f, type, g]) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
      const gg = ctx.createGain(); gg.gain.value = g; o.connect(gg).connect(lp); o.start();
    });
  }
  function noise(dur, freq, gain) {
    if (!ctx || !on) return;
    const n = ctx.sampleRate * dur, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const s = ctx.createBufferSource(); s.buffer = b;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = gain;
    s.connect(f).connect(g).connect(master); s.start();
  }
  return {
    init,
    toggle() { init(); on = !on; ctx.resume(); master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.15); return on; },
    step: () => noise(0.12, 500 + Math.random() * 300, 0.55),
    unroll: () => noise(0.45, 2600, 0.18),
    click: () => noise(0.05, 3000, 0.15),
  };
})();
clark.onStep = () => sfx.step();
ui.sound.addEventListener('click', () => {
  const on = sfx.toggle();
  ui.sound.textContent = on ? '🔊 Hum' : '🔇 Hum';
  ui.sound.setAttribute('aria-pressed', String(on));
});

// ── Minimap ───────────────────────────────────────────────────
const MAP = { x0: -31.5, z0: -26, size: 63 };
const mapBase = document.createElement('canvas');
mapBase.width = mapBase.height = 220;
{
  const g = mapBase.getContext('2d'); const s = 220 / MAP.size;
  g.fillStyle = 'rgba(230,210,122,0.85)';
  for (let i = 0; i < nav.n * nav.n; i++) {
    if (nav.dist[i] > 0) continue;
    const c = nav.center(i);
    g.fillRect((c.x - MAP.x0) * s, (c.z - MAP.z0) * s, Math.max(1, nav.cell * s), Math.max(1, nav.cell * s));
  }
}
const mapCtx = ui.minimap.getContext('2d');
const toMap = (x, z) => [((x - MAP.x0) / MAP.size) * 220, ((z - MAP.z0) / MAP.size) * 220];
function drawMinimap() {
  const g = mapCtx; g.clearRect(0, 0, 220, 220); g.drawImage(mapBase, 0, 0);
  if (state === 'walking' && track) {
    g.strokeStyle = 'rgba(255,90,60,0.9)'; g.lineWidth = 2; g.setLineDash([4, 4]); g.beginPath();
    track.pts.forEach((p, i) => { const [x, y] = toMap(p.x, p.z); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.setLineDash([]);
  }
  g.font = 'bold 11px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [id, st] of Object.entries(stations)) {
    const [x, y] = toMap(st.stand.x, st.stand.z);
    g.fillStyle = id === current || id === target ? '#fff6c9' : 'rgba(30,26,12,0.9)';
    g.beginPath(); g.arc(x, y, 8, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#e6d27a'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = id === current || id === target ? '#241f0e' : '#e6d27a';
    g.fillText(st.lobby ? '⇩' : String(st.index + 1), x, y + 0.5);
  }
  const [cx, cy] = toMap(clark.position.x, clark.position.z);
  g.save(); g.translate(cx, cy); g.rotate(-clark.heading + Math.PI);
  g.fillStyle = '#ff5a3c'; g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 5); g.lineTo(-5, 5); g.closePath(); g.fill(); g.restore();
}
ui.minimap.addEventListener('click', (e) => {
  const r = ui.minimap.getBoundingClientRect();
  const mx = ((e.clientX - r.left) / r.width) * 220, my = ((e.clientY - r.top) / r.height) * 220;
  let best = null, bd = 1e9;
  for (const [id, st] of Object.entries(stations)) { const [x, y] = toMap(st.stand.x, st.stand.z); const d = Math.hypot(x - mx, y - my); if (d < bd) { bd = d; best = id; } }
  if (best && bd < 30) goTo(best);
});

// ── Camera ────────────────────────────────────────────────────
const tmpV = new THREE.Vector3();
function framing(st) {
  const aspect = innerWidth / innerHeight;
  const vfov = THREE.MathUtils.degToRad(presentFov());
  const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
  const mobile = isMobile();
  const menuPx = mobile ? 0 : 290;
  const needW = (mobile ? PANEL_W + 0.25 : PANEL_W + 2.1) * innerWidth / (innerWidth - menuPx);
  const needH = PANEL_H + (mobile ? 0.9 : 0.75);
  let D = Math.max(needW / 2 / Math.tan(hfov / 2), needH / 2 / Math.tan(vfov / 2));
  D = THREE.MathUtils.clamp(D, 1.6, st.depth - 0.3);
  const visibleW = 2 * D * Math.tan(hfov / 2);
  const contentCenter = st.center.clone().addScaledVector(st.right, mobile ? 0 : -0.85);
  const look = contentCenter.clone().addScaledVector(st.right, -visibleW * (menuPx / 2) / innerWidth);
  if (mobile) look.y -= 0.25; // leave room for the bottom menu
  const pos = look.clone().addScaledVector(st.normal, D);
  pos.y = PANEL_CENTER_Y + 0.05;
  return { pos, look };
}

function cameraTargets() {
  const p = clark.position;
  if (state === 'walking') {
    const fwd = new THREE.Vector3(Math.sin(clark.heading), 0, Math.cos(clark.heading));
    const head = new THREE.Vector3(p.x, 1.55, p.z);
    const want = head.clone().addScaledVector(fwd, -3.1).setY(2.1);
    return { pos: collide(head, want), look: new THREE.Vector3(p.x, 1.2, p.z).addScaledVector(fwd, 1.6) };
  }
  const st = stations[current];
  if (st && !st.lobby) return framing(st);
  // lobby / intro: in front of Clark, looking at him and the lift
  const face = new THREE.Vector3(LOBBY.face[0], 0, LOBBY.face[1]);
  const dist = isMobile() && innerWidth < innerHeight ? 4.4 : 3.3;
  const pos = new THREE.Vector3(p.x, 1.62, p.z).addScaledVector(face, dist);
  if (!isMobile()) pos.addScaledVector(new THREE.Vector3(-face.z, 0, face.x), 0.9);
  return { pos, look: new THREE.Vector3(p.x, 1.15, p.z).addScaledVector(new THREE.Vector3(-face.z, 0, face.x), isMobile() ? 0 : 0.55) };
}

function collide(from, to) {
  tmpV.subVectors(to, from); const L = tmpV.length(); tmpV.normalize();
  ray.set(from, tmpV); ray.far = L + 0.3;
  const h = ray.intersectObjects(wallMeshes, false)[0];
  if (h) return from.clone().addScaledVector(tmpV, Math.max(0.4, h.distance - 0.3));
  return to;
}

addEventListener('pointermove', (e) => { pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = (e.clientY / innerHeight) * 2 - 1; });

// ── Resize ────────────────────────────────────────────────────
const baseFov = () => (innerWidth < innerHeight ? 68 : 58);
const presentFov = () => (innerWidth < innerHeight ? 60 : 44);
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize); resize();

// ── Loop ──────────────────────────────────────────────────────
const clock = new THREE.Clock();
let t = 0, flickerTimer = 6 + Math.random() * 6, flickerT = -1, started = 0;
function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  t += dt;

  // walking along the path
  if (state === 'walking' && track) {
    const remaining = track.length - travelled;
    const ease = Math.min(1, 0.35 + travelled / 1.2) * Math.min(1, 0.3 + remaining / 1.6);
    const v = travelSpeed * ease;
    travelled = Math.min(track.length, travelled + v * dt);
    const p = track.at(travelled), ahead = track.at(travelled + 0.9);
    clark.position.set(p.x, 0, p.z);
    if (Math.hypot(ahead.x - p.x, ahead.z - p.z) > 0.05) clark.faceTowards(ahead.x, ahead.z);
    clark.speed = v;
    bubbleTimer -= dt;
    if (bubbleTimer <= 0) { walkLineIdx = (walkLineIdx + 1) % CLARK_LINES.walking.length; say(CLARK_LINES.walking[walkLineIdx], 3.5); }
    if (remaining < 0.02) arrive();
  }
  clark.update(dt, t);
  key.position.set(clark.position.x + 2, 6, clark.position.z + 3); key.target.position.copy(clark.position);

  for (const st of Object.values(stations)) if (st.panel) updatePanel(st.panel, dt);

  // camera
  const { pos, look } = cameraTargets();
  if (state !== 'walking' && !reduceMotion) {
    const r = new THREE.Vector3().subVectors(look, pos).normalize().cross(UP).normalize();
    pos.addScaledVector(r, pointer.x * 0.22).add(new THREE.Vector3(0, -pointer.y * 0.1, 0));
  }
  const k = 1 - Math.exp(-dt * (state === 'walking' ? 3.2 : 2.2));
  camPos.lerp(pos, k); camLook.lerp(look, 1 - Math.exp(-dt * 4));
  if (state === 'walking') camPos.copy(collide(new THREE.Vector3(clark.position.x, 1.55, clark.position.z), camPos));
  camPos.y = Math.min(camPos.y, 2.45);
  camera.position.copy(camPos);
  if (!reduceMotion) camera.position.y += Math.sin(t * 1.7) * 0.008; // handheld camcorder drift
  camera.lookAt(camLook);
  const wantFov = state === 'presenting' && stations[current]?.panel ? presentFov() : baseFov();
  if (Math.abs(camera.fov - wantFov) > 0.01) { camera.fov += (wantFov - camera.fov) * (1 - Math.exp(-dt * 2.5)); camera.updateProjectionMatrix(); }

  // fluorescent flicker
  if (!reduceMotion) {
    flickerTimer -= dt;
    if (flickerTimer <= 0) { flickerT = 0; flickerTimer = 7 + Math.random() * 10; }
    if (flickerT >= 0) {
      flickerT += dt;
      flicker = flickerT > 0.6 ? 1 : 1 - (Math.sin(flickerT * 70) > 0.2 ? 0.28 : 0) * (1 - flickerT / 0.6);
      if (flickerT > 0.6) flickerT = -1;
      applyLights();
    }
  }

  // speech bubble follows Clark's head
  if (!ui.bubble.hidden) {
    const h = clark.headPosition.project(camera);
    const visible = h.z < 1 && Math.abs(h.x) < 1.1 && Math.abs(h.y) < 1.1;
    ui.bubble.style.opacity = visible ? 1 : 0;
    const x = THREE.MathUtils.clamp((h.x * 0.5 + 0.5) * innerWidth, 160, innerWidth - 160);
    const y = THREE.MathUtils.clamp((-h.y * 0.5 + 0.5) * innerHeight - 10, 120, innerHeight);
    ui.bubble.style.left = x + 'px'; ui.bubble.style.top = y + 'px';
  }

  if (started) {
    const s = Math.floor((performance.now() - started) / 1000);
    ui.clock.textContent = [s / 3600, (s / 60) % 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
  }
  drawMinimap();
  if (useBloom) composer.render(); else renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

// Warm up shaders, then let the visitor in.
renderer.compile(scene, camera);
camera.position.copy(cameraTargets().pos); camPos.copy(camera.position);
tick();
ui.fill.style.width = '100%'; ui.text.textContent = 'Ready.';
ui.enter.hidden = false; ui.enter.focus();
ui.enter.addEventListener('click', () => {
  ui.loader.classList.add('gone');
  started = performance.now();
  sfx.init();
  clark.waveTarget = 1; setTimeout(() => (clark.waveTarget = 0), 1800);
  say(CLARK_LINES.intro, 0);
  const deep = location.hash.slice(1);
  if (stations[deep] && deep !== 'lobby') setTimeout(() => goTo(deep), 1400);
});
addEventListener('keydown', (e) => {
  if (ui.reader.open) return;
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= SECTIONS.length) goTo(SECTIONS[n - 1].id);
  if (e.key === '0' || e.key === 'Escape') goTo('lobby');
});

window.__app = { goTo, stations, clark, get state() { return state; }, enter: () => ui.enter.click(), skip: () => ui.skip.click() };
window.__ready = true;
