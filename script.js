/* ==========================================================
   La Red de Luz · Sergio Ontiveros, Asesor Empresarial MEGA
   Vanilla JS + Canvas 2D + CSS 3D · sin librerías externas
   ========================================================== */

// Número de WhatsApp (único lugar donde vive). Formato: 52 + 10 dígitos.
const WHATSAPP_NUMBER = "526613555871";

(() => {
'use strict';

const root = document.documentElement;
root.classList.add('js-on');

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const easeOut = k => 1 - Math.pow(1 - k, 3);
const easeInOut = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;

/* ---------- Estado global de scroll (valor suavizado) ---------- */
const S = { y: window.scrollY, sm: window.scrollY, vel: 0, vh: innerHeight, vw: innerWidth };
const tickers = [];

/* ---------- WhatsApp ---------- */
const hasWA = /^\d{10,15}$/.test(WHATSAPP_NUMBER);
if (!hasWA) root.classList.add('no-wa');
const waUrl = t => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(t)}`;
function bindWA(el, text) {
  if (!hasWA || !el) return;
  el.setAttribute('href', waUrl(text));
  el.setAttribute('target', '_blank');
  el.setAttribute('rel', 'noopener');
}
function openWA(text) {
  if (!hasWA) return;
  const w = window.open(waUrl(text), '_blank', 'noopener');
  if (!w) location.href = waUrl(text);
}
$$('[data-wa]').forEach(a => { const t = a.dataset.wa; if (t) bindWA(a, t); });

/* ---------- Cargador ---------- */
const loader = $('#loader');
const loaderNum = $('#loaderNum');
const hero = $('.hero');
const t0 = performance.now();
let loaderDone = false;
function startHero() { hero && hero.classList.add('hero-ready'); }
function loaderTick() {
  if (loaderDone) return;
  const k = clamp((performance.now() - t0) / 1600);
  if (loaderNum) loaderNum.textContent = String(Math.round(1000 * easeOut(k))).padStart(3, '0');
  requestAnimationFrame(loaderTick);
}
function hideLoader() {
  if (loaderDone) return;
  loaderDone = true;
  if (loaderNum) loaderNum.textContent = '1000';
  if (loader) { loader.classList.add('out'); setTimeout(() => { loader.style.display = 'none'; }, 520); }
  startHero();
}
loaderTick();
const afterLoad = () => setTimeout(hideLoader, Math.max(0, 1100 - (performance.now() - t0)));
if (document.readyState === 'complete') afterLoad(); else window.addEventListener('load', afterLoad, { once: true });
setTimeout(hideLoader, 1900);
setTimeout(startHero, 3200);

/* ---------- H1 palabra por palabra ---------- */
(function splitH1() {
  const h1 = $('#h1'); if (!h1) return;
  const nodes = Array.from(h1.childNodes); h1.textContent = '';
  let i = 0;
  nodes.forEach(n => {
    if (n.nodeType === 3) {
      n.textContent.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) { h1.appendChild(document.createTextNode(' ')); return; }
        const prevEl = h1.lastChild;
        if (/^[,.;:]/.test(part) && prevEl && prevEl.nodeType === 1) { const pc = document.createElement('span'); pc.className = 'pc'; pc.textContent = part; prevEl.appendChild(pc); return; }
        const s = document.createElement('span'); s.className = 'hw'; s.style.setProperty('--i', i++); s.textContent = part; h1.appendChild(s);
      });
    } else { n.classList.add('hw'); n.style.setProperty('--i', i++); h1.appendChild(n); }
  });
})();

/* ---------- Medidor del hero (cicla 200 → 1000) ---------- */
(function coreGauge() {
  const arc = $('#coreArc'), num = $('#coreNum'), flash = $('#coreFlash');
  if (!arc || !num) return;
  const vals = [200, 300, 500, 1000], D = 2200, TW = 1500;
  const c1 = [20, 71, 230], c2 = [34, 211, 238];
  let step = 0, start = performance.now(), prev = 0, flashed = false, shown = 0;
  function paint(v) {
    const f = clamp(v / 1000);
    arc.style.strokeDasharray = `${(f * 75).toFixed(2)} 100`;
    arc.style.stroke = `rgb(${c1.map((c, i) => Math.round(lerp(c, c2[i], f))).join(',')})`;
    num.textContent = Math.round(v);
  }
  if (reduce) { paint(1000); return; }
  function loop(now) {
    if (S.sm < hero.offsetHeight * 1.1 && !document.hidden) {
      const el = now - start, k = clamp(el / TW);
      shown = lerp(prev, vals[step], easeOut(k));
      paint(shown);
      if (step === 3 && k >= 1 && !flashed) { flashed = true; if (flash) { flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go'); } }
      if (el >= (step === 3 ? 2900 : D)) { prev = shown; step = (step + 1) % 4; start = now; flashed = false; }
    } else { start = now - (shown === vals[step] ? D / 2 : 0); }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();

/* ---------- Motor de canvas: filamentos, malla, partículas ---------- */
function makeField(canvas, mode, getTarget) {
  if (!canvas) return { resize() {} };
  const ctx = canvas.getContext('2d');
  if (!ctx) return { resize() {} };
  let w = 0, h = 0, dpr = 1, fils = [], parts = [], lines = [], t = 0, vis = true, last = performance.now();
  const ptr = { x: -9999, y: -9999 };
  const mob = () => innerWidth < 768;

  function mk(f, first) {
    if (mode === 'hero') {
      f.x = Math.random() * w; f.y = first ? Math.random() * h : -Math.random() * 240;
      f.len = 50 + Math.random() * 170; f.sp = .7 + Math.random() * 2.6; f.a = .25 + Math.random() * .6;
    } else {
      const side = Math.random();
      if (side < .7) { f.sx = Math.random() * w; f.sy = -10; }
      else if (side < .85) { f.sx = -10; f.sy = Math.random() * h * .7; }
      else { f.sx = w + 10; f.sy = Math.random() * h * .7; }
      f.u = first ? Math.random() : 0; f.sp = .0035 + Math.random() * .006; f.a = .3 + Math.random() * .6;
    }
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();
    w = r.width; h = r.height;
    canvas.width = Math.max(1, Math.round(w * dpr)); canvas.height = Math.max(1, Math.round(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const nf = mode === 'hero' ? (mob() ? 60 : 140) : (mob() ? 26 : 56);
    fils = Array.from({ length: nf }, () => { const f = {}; mk(f, true); return f; });
    parts = mode === 'hero' ? Array.from({ length: mob() ? 45 : 90 }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35 })) : [];
    lines = Array.from({ length: mob() ? 6 : 10 }, (_, i) => ({ x: (i + .5) / (mob() ? 6 : 10) * w, d: Array.from({ length: 3 }, () => Math.random()) }));
    if (reduce) draw();
  }

  function drawHero() {
    // líneas finas con puntos que pulsan
    ctx.lineWidth = 1;
    lines.forEach((l, i) => {
      ctx.strokeStyle = 'rgba(123,231,255,.07)';
      ctx.beginPath(); ctx.moveTo(l.x, 0); ctx.lineTo(l.x, h * .72); ctx.stroke();
      l.d.forEach((d, j) => {
        const r = 1.6 + Math.sin(t * 2 + i * 1.7 + j) * 1.1;
        ctx.fillStyle = `rgba(34,211,238,${.35 + Math.sin(t * 2 + i + j) * .25})`;
        ctx.beginPath(); ctx.arc(l.x, h * (.12 + d * .55), Math.max(.4, r), 0, 6.283); ctx.fill();
      });
    });
    // malla en perspectiva
    const rows = 16, cols = 56, y0 = h * .62, y1 = h * 1.0;
    ctx.lineWidth = .8;
    for (let r = 0; r < rows; r++) {
      const z = r / (rows - 1), zz = Math.pow(z, 1.6);
      const y = y0 + (y1 - y0) * zz, amp = 4 + z * 24, spread = w * (.9 + z * 1.6);
      const cr = Math.round(lerp(34, 20, z)), cg = Math.round(lerp(211, 71, z)), cb = Math.round(lerp(238, 230, z));
      const al = .2 + z * .65;
      ctx.beginPath();
      const pts = [];
      for (let c = 0; c < cols; c++) {
        const x = w / 2 + (c / (cols - 1) - .5) * spread;
        const yo = (Math.sin(c * .35 + t * 1.1 + r * .5) + Math.sin(c * .17 - t * .7 + r * .3)) * amp * .5;
        pts.push(x, y - yo);
        c === 0 ? ctx.moveTo(x, y - yo) : ctx.lineTo(x, y - yo);
      }
      ctx.strokeStyle = `rgba(${cr},${cg},${cb},${al * .28})`; ctx.stroke();
      ctx.fillStyle = `rgba(${cr},${cg},${cb},${al})`;
      const rad = .6 + z * 1.5;
      for (let c = 0; c < cols; c++) { const px = pts[c * 2], py = pts[c * 2 + 1]; if (px > -4 && px < w + 4) ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2); }
    }
    // partículas con enlaces
    const R = 110;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h * .8) p.vy *= -1;
      const dx = p.x - ptr.x, dy = p.y - ptr.y, dd = dx * dx + dy * dy;
      if (dd < 14400 && dd > 1) { const d = Math.sqrt(dd), f = (120 - d) / 120 * 1.6; p.x += dx / d * f; p.y += dy / d * f; }
      ctx.fillStyle = 'rgba(123,231,255,.7)';
      ctx.beginPath(); ctx.arc(p.x, p.y, 1.4, 0, 6.283); ctx.fill();
      for (let j = i + 1; j < parts.length; j++) {
        const q = parts[j], ex = p.x - q.x, ey = p.y - q.y, d2 = ex * ex + ey * ey;
        if (d2 < R * R) { ctx.strokeStyle = `rgba(34,211,238,${(1 - Math.sqrt(d2) / R) * .22})`; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
      }
    }
    // filamentos cayendo
    ctx.lineWidth = 1.3;
    fils.forEach(f => {
      f.y += f.sp;
      if (f.y - f.len > h) mk(f, false);
      const g = ctx.createLinearGradient(0, f.y - f.len, 0, f.y);
      g.addColorStop(0, 'rgba(20,71,230,0)'); g.addColorStop(1, `rgba(34,211,238,${f.a})`);
      ctx.strokeStyle = g; ctx.beginPath(); ctx.moveTo(f.x, f.y - f.len); ctx.lineTo(f.x, f.y); ctx.stroke();
      ctx.fillStyle = `rgba(190,245,255,${Math.min(1, f.a + .2)})`; ctx.beginPath(); ctx.arc(f.x, f.y, 1.7, 0, 6.283); ctx.fill();
    });
  }

  function drawConverge() {
    const tg = getTarget ? getTarget(canvas) : { x: w / 2, y: h / 2 };
    const pulse = .22 + Math.sin(t * 2) * .08;
    const rg = ctx.createRadialGradient(tg.x, tg.y, 0, tg.x, tg.y, 180);
    rg.addColorStop(0, `rgba(34,211,238,${pulse})`); rg.addColorStop(1, 'rgba(34,211,238,0)');
    ctx.fillStyle = rg; ctx.fillRect(tg.x - 180, tg.y - 180, 360, 360);
    ctx.lineWidth = 1.2;
    fils.forEach(f => {
      f.u += f.sp; if (f.u > 1.06) mk(f, false);
      const pos = u => { const uu = clamp(u); return [f.sx + (tg.x - f.sx) * uu * uu, f.sy + (tg.y - f.sy) * uu]; };
      let prev = pos(f.u);
      ctx.fillStyle = `rgba(190,245,255,${f.a})`; ctx.beginPath(); ctx.arc(prev[0], prev[1], 1.8, 0, 6.283); ctx.fill();
      for (let k = 1; k <= 7; k++) {
        const cur = pos(f.u - k * .02);
        ctx.strokeStyle = `rgba(34,211,238,${f.a * (1 - k / 8)})`;
        ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(cur[0], cur[1]); ctx.stroke(); prev = cur;
      }
    });
  }

  function draw() { ctx.clearRect(0, 0, w, h); mode === 'hero' ? drawHero() : drawConverge(); }

  function loop(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
    if (vis && !document.hidden) draw();
    requestAnimationFrame(loop);
  }
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { vis = es[0].isIntersecting; }, { rootMargin: '80px' }).observe(canvas);
  window.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; }, { passive: true });
  resize();
  if (reduce) { t = 2; draw(); } else requestAnimationFrame(loop);
  return { resize };
}
const heroField = makeField($('#heroCanvas'), 'hero');
const ctaField = makeField($('#ctaCanvas'), 'converge', cv => {
  const b = $('#fSubmit'), r = cv.getBoundingClientRect();
  if (!b || !b.offsetParent) return { x: r.width / 2, y: r.height / 2 };
  const br = b.getBoundingClientRect();
  return { x: br.left - r.left + br.width / 2, y: br.top - r.top + br.height / 2 };
});

/* ---------- Núcleo 3D: oscilación + puntero ---------- */
(function core3d() {
  const core = $('#core'); if (!core) return;
  const tgt = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  window.addEventListener('pointermove', e => { tgt.x = (e.clientX / innerWidth - .5) * 2; tgt.y = (e.clientY / innerHeight - .5) * 2; }, { passive: true });
  if (reduce) { core.style.transform = 'rotateX(-4deg) rotateY(6deg)'; return; }
  let t = 0;
  tickers.push(() => {
    if (S.sm > hero.offsetHeight * 1.1) return;
    t += .016;
    cur.x = lerp(cur.x, tgt.x, .06); cur.y = lerp(cur.y, tgt.y, .06);
    const ry = Math.sin(t * .6) * 8 + cur.x * 10, rx = Math.cos(t * .45) * 6 - cur.y * 10;
    core.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
  });
})();

/* ---------- Revelados ---------- */
const revealEls = $$('.reveal, .reveal-h');
(function stagger() {
  const seen = new Map();
  revealEls.forEach(el => {
    const p = el.parentElement, n = seen.get(p) || 0; seen.set(p, n + 1);
    if (el.classList.contains('reveal') && n) el.style.setProperty('--d', Math.min(n * .08, .4) + 's');
  });
})();
$$('[data-count]').forEach(el => { el.dataset.final = el.dataset.count; if (!reduce) el.textContent = '0'; });
function countUp(el) {
  const to = +el.dataset.final, dur = 1600, t1 = performance.now();
  if (reduce) { el.textContent = to; return; }
  (function step(now) {
    const k = clamp((now - t1) / dur); el.textContent = Math.round(to * easeOut(k));
    if (k < 1) requestAnimationFrame(step);
  })(t1);
}
function show(el) {
  if (el.classList.contains('in')) return;
  el.classList.add('in');
  $$('[data-count]', el).forEach(countUp);
}
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } }), { threshold: .08, rootMargin: '0px 0px -5% 0px' });
  revealEls.forEach(el => io.observe(el));
}
function geomSweep() {
  revealEls.forEach(el => {
    if (el.classList.contains('in')) return;
    const r = el.getBoundingClientRect();
    if (r.top < innerHeight * .95) show(el);
  });
}
let sweepQueued = false;
function queueSweep() { if (sweepQueued) return; sweepQueued = true; requestAnimationFrame(() => { sweepQueued = false; geomSweep(); }); }
window.addEventListener('scroll', queueSweep, { passive: true });
window.addEventListener('resize', queueSweep);
setTimeout(geomSweep, 2000); setTimeout(geomSweep, 4500);
window.addEventListener('load', () => setTimeout(geomSweep, 600));

/* ---------- Manifiesto: palabras que se encienden ---------- */
(function manifesto() {
  const sec = $('#manifiesto'), txt = $('.manif-text'); if (!sec || !txt) return;
  const words = txt.textContent.trim().split(/\s+/); txt.textContent = '';
  const spans = words.map((w, i) => { const s = document.createElement('span'); s.className = 'mw'; s.textContent = w; txt.appendChild(s); txt.appendChild(document.createTextNode(' ')); return s; });
  if (reduce) { spans.forEach(s => { s.style.opacity = 1; }); return; }
  const n = spans.length; let lastQ = -1;
  tickers.push(() => {
    const r = sec.getBoundingClientRect(); if (r.bottom < -50 || r.top > S.vh + 50) return;
    const p = progress(sec), q = clamp((p - .06) / .68) * n;
    if (Math.abs(q - lastQ) < .01) return; lastQ = q;
    spans.forEach((s, i) => { s.style.opacity = (.16 + .84 * clamp(q - i)).toFixed(3); });
  });
})();
function progress(el) {
  const r = el.getBoundingClientRect(), top = r.top + S.y, range = Math.max(1, r.height - S.vh);
  return clamp((S.sm - top) / range);
}

/* ---------- Cinta marquee ---------- */
(function marquee() {
  const m = $('#marquee'), tr = $('#marqueeTrack'); if (!m || !tr || reduce) return;
  m.classList.add('js-marq');
  let x = 0, half = tr.scrollWidth / 2;
  window.addEventListener('resize', () => { half = tr.scrollWidth / 2; });
  tickers.push(() => {
    if (S.sm > hero.offsetHeight * 1.2) return;
    if (!half) half = tr.scrollWidth / 2;
    x -= .7 + Math.min(14, Math.abs(S.vel) * 1.2);
    if (-x >= half) x += half;
    const sk = clamp(S.vel * .5, -12, 12);
    tr.style.transform = `translate3d(${x.toFixed(1)}px,0,0) skewX(${(-sk).toFixed(2)}deg)`;
  });
})();

/* ---------- Header, progreso, hilo conductor ---------- */
(function chrome() {
  const header = $('#header'), bar = $('#progress'), dot = $('#threadDot'), lab = $('#threadLabel'), thread = $('#thread');
  const secs = $$('[data-name]'), links = $$('.nav-desktop a');
  const idMap = { paquetes: 'paquetes', streaming: 'streaming', movil: 'movil', empresas: 'empresas', cobertura: 'cobertura', faq: 'faq' };
  let lastY = window.scrollY, n = 0, current = null;
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (!$('#menu') || $('#menu').hidden) {
      if (y > lastY + 6 && y > 240) header.classList.add('hide'); else if (y < lastY - 6 || y < 120) header.classList.remove('hide');
    }
    lastY = y;
  }, { passive: true });
  tickers.push(() => {
    const max = Math.max(1, document.documentElement.scrollHeight - S.vh), p = clamp(S.sm / max);
    bar.style.transform = `scaleX(${p.toFixed(4)})`;
    if (dot) dot.style.transform = `translateY(${(p * (S.vh - 12)).toFixed(1)}px)`;
    if (++n % 6) return;
    let act = secs[0];
    secs.forEach(s => { if (s.getBoundingClientRect().top < S.vh * .5) act = s; });
    if (act !== current) {
      current = act;
      if (lab) lab.textContent = act.dataset.name;
      if (thread) thread.classList.toggle('light-ctx', act.classList.contains('light') || act.classList.contains('movil') || act.classList.contains('armar') && false);
      links.forEach(a => a.classList.toggle('act', a.getAttribute('href') === '#' + act.id && !!idMap[act.id]));
    }
  });
})();

/* ---------- Menú móvil ---------- */
(function mobileMenu() {
  const burger = $('#burger'), menu = $('#menu'); if (!burger || !menu) return;
  const focusables = () => [burger, ...$$('a', menu)];
  function set(open) {
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) { menu.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => menu.classList.add('open'))); $('a', menu).focus(); }
    else { menu.classList.remove('open'); setTimeout(() => { if (burger.getAttribute('aria-expanded') === 'false') menu.hidden = true; }, 350); }
  }
  burger.addEventListener('click', () => set(burger.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  document.addEventListener('keydown', e => {
    if (menu.hidden) return;
    if (e.key === 'Escape') { set(false); burger.focus(); }
    if (e.key === 'Tab') {
      const f = focusables(), i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });
  addEventListener('resize', () => { if (innerWidth >= 1024 && !menu.hidden) set(false); });
})();

/* ---------- Botones magnéticos ---------- */
if (fine && !reduce) $$('.magnetic').forEach(b => {
  b.addEventListener('pointermove', e => {
    const r = b.getBoundingClientRect();
    b.style.transform = `translate(${clamp((e.clientX - r.left - r.width / 2) / r.width * 16, -8, 8).toFixed(1)}px,${clamp((e.clientY - r.top - r.height / 2) / r.height * 16, -8, 8).toFixed(1)}px)`;
  });
  b.addEventListener('pointerleave', () => { b.style.transform = ''; });
});

/* ---------- Configurador de velocidad ---------- */
(function configurator() {
  const gauge = $('#cgauge'); if (!gauge) return;
  const VALS = [200, 300, 500, 1000], F = [.18, .45, .72, 1];
  const PACKS = {
    doble: { name: 'Doble Pack', desc: 'Internet simétrico + telefonía fija', prices: { 200: 350, 300: 450, 500: 650, 1000: 850 }, flyer: 0,
      incl: v => ['Internet simétrico de ' + v + ' megas', 'Telefonía fija incluida'].concat(v === 1000 ? ['Mega Navegación Segura', 'Mega Control Parental'] : []) },
    triple: { name: 'Triple Pack + Streaming+', desc: 'Internet + Xview+ + Streaming+', prices: { 200: 700, 300: 800, 500: 1000, 1000: 1200 }, flyer: 4,
      incl: v => ['Internet simétrico de ' + v + ' megas', 'Xview+: +120 canales y +30 mil horas de series y películas', 'Streaming+: Amazon Prime, Netflix, HBO Max y Disney+'].concat(v === 1000 ? ['Navegación Segura', 'Control Parental'] : []) }
  };
  const st = { pack: 'doble', idx: 0 };
  const stops = $$('.stop', gauge), arc = $('#cArc'), num = $('#cNum'), odo = $('#cOdo'), sr = $('#cPriceSr');
  const seg = $('.seg:not(.seg-2)'), tabs = $$('[data-pack]', seg), incl = $('#cIncl'), cta = $('#cCta'), ctaT = $('#cCtaT'), flyer = $('#cFlyer'), packName = $('#cPack');
  const c1 = [20, 71, 230], c2 = [34, 211, 238];
  stops.forEach((s, i) => {
    const a = (135 + 270 * F[i]) * Math.PI / 180;
    s.style.left = (50 + 44 * Math.cos(a)) + '%'; s.style.top = (50 + 44 * Math.sin(a)) + '%';
  });
  function setOdo(str) {
    if (odo.dataset.s !== undefined && odo.dataset.len !== String(str.length)) odo.textContent = '';
    if (!odo.children.length) {
      odo.dataset.len = str.length;
      str.split('').forEach(ch => {
        const d = document.createElement('span'); d.className = 'od';
        if (/\d/.test(ch)) { const col = document.createElement('span'); col.className = 'od-col'; for (let i = 0; i < 10; i++) { const s = document.createElement('span'); s.textContent = i; col.appendChild(s); } d.appendChild(col); }
        else { d.className = 'od sep'; d.textContent = ch; }
        odo.appendChild(d);
      });
    }
    odo.dataset.s = str;
    requestAnimationFrame(() => { let k = 0; str.split('').forEach((ch, i) => { if (/\d/.test(ch)) { const col = odo.children[i].firstChild; col.style.transform = `translateY(${-(+ch)}em)`; } }); });
  }
  function render() {
    const P = PACKS[st.pack], v = VALS[st.idx], price = P.prices[v];
    tabs.forEach(t => t.setAttribute('aria-selected', t.dataset.pack === st.pack));
    seg.classList.toggle('right', st.pack === 'triple');
    packName.textContent = P.name + ' · ' + P.desc;
    num.textContent = v;
    const f = F[st.idx];
    arc.style.strokeDasharray = `${(f * 75).toFixed(2)} 100`;
    arc.style.stroke = `rgb(${c1.map((c, i) => Math.round(lerp(c, c2[i], f))).join(',')})`;
    stops.forEach((s, i) => { const on = i === st.idx; s.setAttribute('aria-checked', on); s.tabIndex = on ? 0 : -1; });
    const txt = price.toLocaleString('en-US');
    setOdo(txt); sr.textContent = txt + ' pesos al mes por 6 meses';
    incl.innerHTML = '';
    P.incl(v).forEach((t, k) => { const li = document.createElement('li'); li.textContent = t; li.style.setProperty('--k', k); incl.appendChild(li); });
    ctaT.textContent = 'Quiero el de ' + v + ' megas';
    bindWA(cta, `Hola Sergio, vi tu página y quiero el paquete ${P.name} de ${v} megas ($${txt} al mes por 6 meses). Mi zona: `);
    flyer.dataset.flyer = P.flyer;
  }
  function fromPointer(e) {
    const r = gauge.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    let rel = (Math.atan2(dy, dx) * 180 / Math.PI - 135 + 720) % 360;
    if (rel > 270) rel = rel < 315 ? 270 : 0;
    const f = rel / 270;
    let best = 0; F.forEach((x, i) => { if (Math.abs(x - f) < Math.abs(F[best] - f)) best = i; });
    if (best !== st.idx) { st.idx = best; render(); }
  }
  let down = false;
  gauge.addEventListener('pointerdown', e => { down = true; try { gauge.setPointerCapture(e.pointerId); } catch (_) {} fromPointer(e); });
  gauge.addEventListener('pointermove', e => { if (down) fromPointer(e); });
  const up = () => { down = false; };
  gauge.addEventListener('pointerup', up); gauge.addEventListener('pointercancel', up);
  stops.forEach((s, i) => {
    s.addEventListener('click', () => { st.idx = i; render(); });
    s.addEventListener('keydown', e => {
      let n = st.idx;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') n = Math.min(3, n + 1);
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') n = Math.max(0, n - 1);
      else return;
      e.preventDefault(); st.idx = n; render(); stops[n].focus();
    });
  });
  tabs.forEach(t => t.addEventListener('click', () => { st.pack = t.dataset.pack; render(); }));
  render();
})();

/* ---------- Tarjetas apiladas (profundidad) ---------- */
(function stack() {
  const cards = $$('.scard'); if (cards.length < 2 || reduce) return;
  const ins = cards.map(c => $('.scard-in', c));
  tickers.push(() => {
    const host = $('#stack').getBoundingClientRect();
    if (host.bottom < -100 || host.top > S.vh + 100) return;
    cards.forEach((c, i) => {
      let d = 0;
      if (i < cards.length - 1) {
        const nr = cards[i + 1].getBoundingClientRect(), ch = c.offsetHeight;
        d = clamp(1 - (nr.top - (88 + (i + 1) * 18)) / (ch * .85));
      }
      ins[i].style.setProperty('--depth', d.toFixed(3));
    });
  });
})();

/* ---------- Streaming+: tarjeta 3D + fichas con parallax ---------- */
(function streaming() {
  const card = $('#stCard'), vis = $('.st-visual'), fichas = $$('.ficha'), sec = $('#streaming');
  if (!card || !vis) return;
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 }, par = { x: 0, y: 0, tx: 0, ty: 0 };
  if (fine) {
    card.addEventListener('pointermove', e => {
      const r = card.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      tilt.tx = (px - .5) * 18; tilt.ty = -(py - .5) * 14;
      card.style.setProperty('--mx', px * 100 + '%'); card.style.setProperty('--my', py * 100 + '%');
    });
    card.addEventListener('pointerleave', () => { tilt.tx = 0; tilt.ty = 0; });
    sec.addEventListener('pointermove', e => { const r = sec.getBoundingClientRect(); par.tx = (e.clientX - r.left) / r.width - .5; par.ty = (e.clientY - r.top) / r.height - .5; });
  }
  tickers.push(() => {
    const r = vis.getBoundingClientRect(); if (r.bottom < -50 || r.top > S.vh + 50) return;
    const q = clamp((S.vh - r.top) / (S.vh * .95)), sRY = reduce ? 0 : -24 * (1 - easeInOut(q));
    tilt.x = lerp(tilt.x, tilt.tx, .12); tilt.y = lerp(tilt.y, tilt.ty, .12);
    card.style.setProperty('--ry', (sRY + tilt.x).toFixed(2) + 'deg');
    card.style.setProperty('--rx', tilt.y.toFixed(2) + 'deg');
    par.x = lerp(par.x, par.tx, .08); par.y = lerp(par.y, par.ty, .08);
    fichas.forEach(f => { const d = +f.dataset.depth || 10; f.style.transform = `translate(${(par.x * d * 2).toFixed(1)}px,${(par.y * d * 2).toFixed(1)}px)`; });
  });
})();

/* ---------- Empresas: scroll-expand ---------- */
(function expand() {
  const sec = $('#empresas'), fig = $('#expFig'); if (!sec || !fig) return;
  const mob = () => innerWidth < 768;
  function apply(e) {
    const s0 = mob() ? .72 : .46, s = lerp(s0, 1, e);
    fig.style.setProperty('--s', s.toFixed(4));
    fig.style.setProperty('--br', (lerp(36, 0, e) / s).toFixed(1) + 'px');
    sec.style.setProperty('--p', e.toFixed(3));
    sec.classList.toggle('open', e > .6);
  }
  if (reduce) { apply(1); return; }
  apply(0);
  tickers.push(() => {
    const r = sec.getBoundingClientRect(); if (r.bottom < -100 || r.top > S.vh + 100) return;
    apply(easeInOut(clamp(progress(sec) / .75)));
  });
  // respaldo: si el script de scroll fallara, la sección se ve completa
  setTimeout(() => { if (!sec.classList.contains('open') && progress(sec) > .8) apply(1); }, 3000);
})();

/* ---------- Cloud 1 / Cloud 2 ---------- */
(function cloud() {
  const card = $('#cloudCard'), steps = $$('#cSteps .step'); if (!card) return;
  const seg = $('.seg-2'), tabs = $$('[data-cloud]', seg), cta = $('#clCta'), ctaT = $('#clCtaT');
  let idx = 0;
  function render() {
    const s = steps[idx], n = +s.dataset.c;
    card.classList.toggle('two', n === 2); seg.classList.toggle('right', n === 2);
    tabs.forEach(t => t.setAttribute('aria-selected', +t.dataset.cloud === n));
    steps.forEach((x, i) => { x.classList.toggle('on', i === idx); x.setAttribute('aria-checked', i === idx); });
    ctaT.textContent = 'Quiero el Cloud ' + n;
    bindWA(cta, `Hola Sergio, quiero el Triple Pack empresarial Cloud ${n} con ${s.dataset.v} megas ($${s.dataset.p} al mes por 6 meses). Mi zona: `);
  }
  steps.forEach((s, i) => s.addEventListener('click', () => { idx = i; render(); }));
  tabs.forEach(t => t.addEventListener('click', () => { const n = +t.dataset.cloud; if (+steps[idx].dataset.c !== n) idx = n === 1 ? 0 : 2; render(); }));
  render();
})();

/* ---------- Promociones: carrusel + lightbox ---------- */
const lb = (function lightbox() {
  const box = $('#lightbox'); if (!box) return { open() {} };
  const img = $('#lbImg'), cap = $('#lbCap'), cta = $('#lbCta'), close = $('#lbClose'), prev = $('#lbPrev'), next = $('#lbNext');
  const items = $$('.pcard').map(li => ({ src: $('img', li).getAttribute('src'), alt: $('img', li).alt, label: $('span', li).textContent }));
  let i = 0, opener = null;
  function load(k, anim, origin) {
    i = (k + items.length) % items.length;
    const it = items[i];
    img.src = it.src; img.alt = it.alt; cap.textContent = `${it.label} · ${i + 1}/${items.length}`;
    bindWA(cta, `Hola Sergio, me interesa la promo "${it.label}". ¿Me das más información?`);
    if (anim && !reduce) {
      requestAnimationFrame(() => {
        const to = img.getBoundingClientRect();
        if (origin && to.width) {
          const fr = origin.getBoundingClientRect();
          const sx = fr.width / to.width, sy = fr.height / to.height;
          img.animate([{ transform: `translate(${fr.left + fr.width / 2 - (to.left + to.width / 2)}px,${fr.top + fr.height / 2 - (to.top + to.height / 2)}px) scale(${sx},${sy})`, opacity: .5 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' });
        } else img.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 350, easing: 'ease-out' });
      });
    }
  }
  function open(k, el) {
    opener = el || document.activeElement;
    box.hidden = false; document.body.style.overflow = 'hidden';
    const thumb = el && el.matches('button[data-open]') ? $('img', el) : null;
    load(k, true, thumb);
    close.focus();
  }
  function shut() { box.hidden = true; document.body.style.overflow = ''; if (opener && opener.focus) opener.focus(); }
  close.addEventListener('click', shut);
  prev.addEventListener('click', () => load(i - 1, true));
  next.addEventListener('click', () => load(i + 1, true));
  box.addEventListener('click', e => { if (e.target === box) shut(); });
  document.addEventListener('keydown', e => {
    if (box.hidden) return;
    if (e.key === 'Escape') shut();
    else if (e.key === 'ArrowLeft') load(i - 1, true);
    else if (e.key === 'ArrowRight') load(i + 1, true);
    else if (e.key === 'Tab') {
      const f = [close, prev, next, cta].filter(x => x.offsetParent !== null), k = f.indexOf(document.activeElement);
      if (e.shiftKey && k <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && k === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });
  let sx = 0;
  $('.lb-fig', box).addEventListener('pointerdown', e => { sx = e.clientX; });
  $('.lb-fig', box).addEventListener('pointerup', e => { const d = e.clientX - sx; if (Math.abs(d) > 50) load(i + (d < 0 ? 1 : -1), true); });
  cta.addEventListener('click', () => { if (hasWA) setTimeout(shut, 200); });
  $$('button[data-open]').forEach(b => b.addEventListener('click', () => open(+b.dataset.open, b)));
  $$('[data-flyer]').forEach(b => b.addEventListener('click', () => open(+b.dataset.flyer, b)));
  return { open };
})();

(function promos() {
  const sec = $('#promos'), track = $('#track'); if (!sec || !track) return;
  const cards = $$('.pcard', track);
  let pinned = false, dist = 0;
  function setup() {
    const want = innerWidth >= 1024 && !reduce;
    if (want) {
      sec.classList.add('is-pinned'); track.style.transform = '';
      dist = Math.max(0, track.scrollWidth - innerWidth + innerWidth * .08);
      sec.style.height = (innerHeight + dist) + 'px'; pinned = true;
    } else {
      sec.classList.remove('is-pinned'); sec.style.height = ''; track.style.transform = ''; pinned = false;
      cards.forEach(c => { c.style.transform = ''; });
    }
  }
  setup();
  window.addEventListener('resize', setup);
  window.addEventListener('load', () => setTimeout(setup, 300));
  tickers.push(() => {
    if (!pinned) return;
    const r = sec.getBoundingClientRect(); if (r.bottom < -100 || r.top > S.vh + 100) return;
    const p = progress(sec);
    track.style.transform = `translate3d(${(-p * dist).toFixed(1)}px,0,0)`;
    cards.forEach(c => {
      const cr = c.getBoundingClientRect(), d = clamp((cr.left + cr.width / 2 - S.vw / 2) / (S.vw / 2), -1.5, 1.5);
      c.style.transform = `rotateY(${(-d * 18).toFixed(2)}deg) scale(${(1 - .1 * Math.min(1, Math.abs(d))).toFixed(3)})`;
    });
  });
  if (fine) cards.forEach(c => {
    const im = $('img', c);
    c.addEventListener('pointermove', e => { if (pinned) return; const r = c.getBoundingClientRect(); im.style.transform = `perspective(700px) rotateY(${(((e.clientX - r.left) / r.width - .5) * 12).toFixed(1)}deg) rotateX(${(-((e.clientY - r.top) / r.height - .5) * 10).toFixed(1)}deg) translateY(-6px)`; });
    c.addEventListener('pointerleave', () => { im.style.transform = ''; });
  });
})();

/* ---------- Línea de tiempo ---------- */
(function timeline() {
  const tl = $('#timeline'), draw = $('#tlDraw'); if (!tl || !draw) return;
  const items = $$('.tl', tl);
  if (reduce) { draw.style.strokeDashoffset = 0; items.forEach(i => i.classList.add('lit')); return; }
  tickers.push(() => {
    const r = tl.getBoundingClientRect(); if (r.bottom < -100 || r.top > S.vh + 100) return;
    const p = clamp((S.vh * .6 - r.top) / r.height);
    draw.style.strokeDashoffset = (1 - p).toFixed(4);
    items.forEach(it => it.classList.toggle('lit', it.getBoundingClientRect().top < S.vh * .62));
  });
  setTimeout(() => { if (!items.some(i => i.classList.contains('lit')) && tl.getBoundingClientRect().top < S.vh) items[0].classList.add('lit'); }, 2500);
})();

/* ---------- FAQ animado ---------- */
$$('.faq-list details').forEach(d => {
  $('summary', d).addEventListener('click', e => {
    e.preventDefault();
    if (d.open && d.classList.contains('on')) { d.classList.remove('on'); setTimeout(() => { d.open = false; }, reduce ? 0 : 460); }
    else { d.open = true; requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('on'))); }
  });
});

/* ---------- Formularios → WhatsApp ---------- */
(function forms() {
  const cov = $('#covForm'), ct = $('#ctForm');
  if (cov) cov.addEventListener('submit', e => {
    e.preventDefault();
    const col = $('#covCol').value.trim();
    if (!col) { $('#covCol').focus(); $('#covCol').placeholder = 'Escribe tu colonia o zona'; return; }
    openWA(`Hola Sergio, quiero revisar la cobertura en mi colonia: ${col}. (Zona: Tijuana, Rosarito o playas)`);
  });
  if (ct) ct.addEventListener('submit', e => {
    e.preventDefault();
    const nombre = $('#fNombre'), field = nombre.closest('.field'), err = $('.err', field);
    if (!nombre.value.trim()) { field.classList.add('bad'); err.textContent = 'Dime tu nombre para atenderte mejor.'; nombre.focus(); return; }
    field.classList.remove('bad'); err.textContent = '';
    const para = (ct.querySelector('input[name="para"]:checked') || {}).value || 'Mi casa';
    const lines = ['Hola Sergio, vi tu página y quiero mi cotización.', `Nombre: ${nombre.value.trim()}`, `Es para: ${para}`, `Velocidad: ${$('#fVel').value}`];
    const col = $('#fCol').value.trim(), msg = $('#fMsg').value.trim();
    if (col) lines.push(`Colonia o zona: ${col}`);
    if (msg) lines.push(`Mensaje: ${msg}`);
    openWA(lines.join('\n'));
  });
})();

/* ---------- Botón flotante: etiqueta ---------- */
(function waLabel() {
  const f = $('#waFloat'); if (!f) return;
  setTimeout(() => { f.classList.add('show'); setTimeout(() => f.classList.remove('show'), 5000); }, 6000);
})();

/* ---------- Bucle principal ---------- */
function frame() {
  S.y = window.scrollY;
  const prev = S.sm;
  S.sm += (S.y - S.sm) * (reduce ? 1 : .085);
  if (Math.abs(S.y - S.sm) < .05) S.sm = S.y;
  S.vel = S.sm - prev;
  for (let i = 0; i < tickers.length; i++) tickers[i](S);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

let rzT;
window.addEventListener('resize', () => {
  S.vh = innerHeight; S.vw = innerWidth;
  clearTimeout(rzT);
  rzT = setTimeout(() => { heroField.resize(); ctaField.resize(); }, 200);
});
})();
