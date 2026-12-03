// Draws a portfolio section onto a canvas and turns it into a paper notice
// that "unrolls" onto a backrooms wall.
import * as THREE from 'three';

export const PANEL_W = 2.5;   // metres
export const PANEL_H = 1.5625;
const CW = 2048, CH = 1280;

const INK = '#2a2412', MUTED = '#6d6143', ACCENT = '#b8860b', PAPER = '#f4edd3';
const MONO = '"Courier New", Courier, monospace';
const SANS = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

function wrap(g, text, maxW) {
  const words = text.split(/\s+/); const lines = []; let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (g.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}
function para(g, text, x, y, maxW, lh) { for (const l of wrap(g, text, maxW)) { g.fillText(l, x, y); y += lh; } return y; }

function chip(g, text, x, y) {
  g.font = `600 34px ${SANS}`;
  const w = g.measureText(text).width + 44;
  g.fillStyle = 'rgba(184,134,11,0.16)'; g.strokeStyle = 'rgba(120,90,10,0.55)'; g.lineWidth = 2.5;
  g.beginPath(); g.roundRect(x, y, w, 58, 29); g.fill(); g.stroke();
  g.fillStyle = INK; g.fillText(text, x + 22, y + 41);
  return w;
}
function chips(g, tags, x, y, maxW) {
  let cx = x;
  for (const t of tags) {
    g.font = `600 34px ${SANS}`;
    const w = g.measureText(t).width + 44;
    if (cx + w > x + maxW) { cx = x; y += 74; }
    cx += chip(g, t, cx, y) + 16;
  }
  return y + 74;
}

export function drawSection(section, index, profile) {
  const c = document.createElement('canvas'); c.width = CW; c.height = CH;
  const g = c.getContext('2d');

  // paper with grain, stains and a vignette
  g.fillStyle = PAPER; g.fillRect(0, 0, CW, CH);
  const img = g.getImageData(0, 0, CW, CH); const d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n * 0.8; }
  g.putImageData(img, 0, 0);
  const v = g.createRadialGradient(CW / 2, CH / 2, CH * 0.45, CW / 2, CH / 2, CW * 0.62);
  v.addColorStop(0, 'rgba(90,70,20,0)'); v.addColorStop(1, 'rgba(90,70,20,0.28)');
  g.fillStyle = v; g.fillRect(0, 0, CW, CH);
  g.strokeStyle = 'rgba(60,45,10,0.35)'; g.lineWidth = 4; g.strokeRect(40, 40, CW - 80, CH - 80);

  const L = 110, R = CW - 110, W = R - L;
  // header strip
  g.fillStyle = INK; g.font = `bold 34px ${MONO}`;
  g.fillText(`LEVEL 0  ·  ROOM ${String(index + 1).padStart(2, '0')}  ·  ${section.label.toUpperCase()}`, L, 120);
  g.textAlign = 'right'; g.fillStyle = MUTED; g.fillText(profile.name.toUpperCase(), R, 120); g.textAlign = 'left';
  g.fillStyle = ACCENT; g.fillRect(L, 142, W, 6);

  // title
  g.fillStyle = INK; g.font = `bold 120px ${SERIF}`; g.fillText(section.title, L, 278);
  g.fillStyle = MUTED; g.font = `italic 46px ${SERIF}`; g.fillText(section.subtitle || '', L, 344);

  let y = 430;
  g.fillStyle = INK;
  if (section.paragraphs) {
    g.font = `44px ${SANS}`;
    for (const p of section.paragraphs) { y = para(g, p, L, y, W, 60) + 22; }
  }
  if (section.items) {
    const cols = 2, gap = 80, colW = (W - gap) / cols;
    const rows = Math.ceil(section.items.length / cols);
    const rowH = Math.min(330, (CH - 140 - y) / rows); y += 20;
    section.items.forEach((it, i) => {
      const x = L + (i % cols) * (colW + gap), iy = y + Math.floor(i / cols) * rowH;
      g.fillStyle = ACCENT; g.fillRect(x, iy - 34, 12, 40);
      g.fillStyle = INK; g.font = `bold 56px ${SANS}`; g.fillText(it.heading, x + 30, iy);
      g.fillStyle = MUTED; g.font = `bold 34px ${MONO}`; g.fillText(it.meta, x + 30, iy + 54);
      g.fillStyle = INK; g.font = `42px ${SANS}`; para(g, it.text, x + 30, iy + 118, colW - 30, 56);
    });
  }
  if (section.groups) {
    const cols = 2, gap = 80, colW = (W - gap) / cols;
    section.groups.forEach((gr, i) => {
      const x = L + (i % cols) * (colW + gap), iy = y + Math.floor(i / cols) * 330;
      g.fillStyle = ACCENT; g.fillRect(x, iy - 34, 12, 40);
      g.fillStyle = INK; g.font = `bold 50px ${SANS}`; g.fillText(gr.heading, x + 30, iy);
      chips(g, gr.tags, x + 30, iy + 34, colW - 30);
    });
  }
  if (section.links) {
    y += 10;
    for (const l of section.links) {
      g.fillStyle = MUTED; g.font = `bold 38px ${MONO}`; g.fillText(l.label.toUpperCase(), L, y);
      g.fillStyle = INK; g.font = `bold 58px ${SANS}`; g.fillText(l.value, L + 360, y + 4);
      g.fillStyle = 'rgba(60,45,10,0.25)'; g.fillRect(L, y + 34, W, 2);
      y += 112;
    }
  }
  if (section.tags) chips(g, section.tags, L, Math.max(y + 10, CH - 230), W);

  // footer
  g.fillStyle = MUTED; g.font = `28px ${MONO}`;
  g.fillText('IF YOU ARE READING THIS, YOU HAVE NO-CLIPPED OUT OF REALITY. STAY CALM.', L, CH - 72);

  // tape
  const tape = (x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(230,220,170,0.75)'; g.fillRect(-110, -32, 220, 64); g.restore(); };
  tape(70, 60, -0.6); tape(CW - 70, 60, 0.6); tape(70, CH - 60, 0.6); tape(CW - 70, CH - 60, -0.6);
  return c;
}

export function makePanel(canvas, renderer) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  // Geometry pivots on its top edge so scaling Y "unrolls" it downward.
  const geo = new THREE.PlaneGeometry(PANEL_W, PANEL_H, 1, 1).translate(0, -PANEL_H / 2, 0);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, toneMapped: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.y = 0.001;
  mesh.visible = false;
  mesh.userData.show = 0; mesh.userData.target = 0;
  return mesh;
}

export function updatePanel(mesh, dt) {
  const u = mesh.userData;
  u.show += (u.target - u.show) * Math.min(1, dt * (u.target ? 3.2 : 6));
  const e = u.show;
  mesh.visible = e > 0.005;
  mesh.scale.y = Math.max(0.001, 1 - Math.pow(1 - e, 3));
  mesh.material.opacity = Math.min(1, e * 2.5);
  // slight paper flutter while unrolling
  mesh.rotation.x = (1 - e) * 0.25;
}
