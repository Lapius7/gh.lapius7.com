document.querySelectorAll('.wave').forEach((w) => {
  w.innerHTML = Array.from({ length: 70 }, (_, k) => `<i style="animation-delay:${(k % 14) * 70 + Math.floor(k / 14) * 40}ms"></i>`).join('');
});
const $ = (id) => document.getElementById(id);
// GitHub links to a repository, pull request, issue or commit open the in-site page. The server sends the
// repositories it does not show (not Lapius7's, an org's or an involved one) on to GitHub.
const repoAttr = (url, orgs = []) => {
  const m = /^https:\/\/github\.com\/([\w-]+)\/([\w.-]+)(\/(?:pull|issues)\/\d+|\/commit\/[0-9a-f]{7,40})?\/?(?:#[\w-]*)?$/.exec(url || '');
  const owner = m && m[1].toLowerCase(), sub = (m && m[3]) || '';
  if (m && owner === 'lapius7') return `href="/repos/${esc(m[2] + sub)}"`;
  if (m && orgs.some((o) => o.login.toLowerCase() === owner)) return `href="/org/${esc(`${m[1]}/repos/${m[2]}${sub}`)}"`;
  if (m) return `href="/other-repos/${esc(`${m[1]}/${m[2]}${sub}`)}"`;
  return `href="${esc(url || '#')}" target="_blank" rel="noopener"`;
};
// Fork / archived / template marks for repository names. Icons: GitHub Octicons (MIT).
const KINDS = [
  ['isFork', 'Fork', 'M5 5.372v.878c0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75v-.878a2.25 2.25 0 1 1 1.5 0v.878a2.25 2.25 0 0 1-2.25 2.25h-1.5v2.128a2.251 2.251 0 1 1-1.5 0V8.5h-1.5A2.25 2.25 0 0 1 3.5 6.25v-.878a2.25 2.25 0 1 1 1.5 0ZM5 3.25a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Zm6.75.75a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm-3 8.75a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Z'],
  ['isArchived', 'Archived', 'M0 2.75C0 1.784.784 1 1.75 1h12.5c.966 0 1.75.784 1.75 1.75v1.5A1.75 1.75 0 0 1 14.25 6H1.75A1.75 1.75 0 0 1 0 4.25ZM1.75 7a.75.75 0 0 1 .75.75v5.5c0 .138.112.25.25.25h10.5a.25.25 0 0 0 .25-.25v-5.5a.75.75 0 0 1 1.5 0v5.5A1.75 1.75 0 0 1 13.25 15H2.75A1.75 1.75 0 0 1 1 13.25v-5.5A.75.75 0 0 1 1.75 7Zm0-4.5a.25.25 0 0 0-.25.25v1.5c0 .138.112.25.25.25h12.5a.25.25 0 0 0 .25-.25v-1.5a.25.25 0 0 0-.25-.25ZM6.25 8h3.5a.75.75 0 0 1 0 1.5h-3.5a.75.75 0 0 1 0-1.5Z'],
  ['isTemplate', 'Template', 'M13.25 8a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-.75a.75.75 0 0 1 0-1.5h.75v-.25a.75.75 0 0 1 .75-.75ZM5 12.25a.25.25 0 0 1 .25-.25h3.5a.25.25 0 0 1 .25.25v3.25a.25.25 0 0 1-.4.2l-1.45-1.087a.249.249 0 0 0-.3 0L5.4 15.7a.25.25 0 0 1-.4-.2ZM2.75 8a.75.75 0 0 1 .75.75v.268c.083-.012.166-.018.25-.018h.5a.75.75 0 0 1 0 1.5h-.5a.25.25 0 0 0-.25.25v.75c0 .28.114.532.3.714a.75.75 0 1 1-1.05 1.072A2.495 2.495 0 0 1 2 11.5V8.75A.75.75 0 0 1 2.75 8ZM11 .75a.75.75 0 0 1 .75-.75h1.5a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0V1.5h-.75A.75.75 0 0 1 11 .75Zm-5 0A.75.75 0 0 1 6.75 0h2.5a.75.75 0 0 1 0 1.5h-2.5A.75.75 0 0 1 6 .75Zm0 9A.75.75 0 0 1 6.75 9h2.5a.75.75 0 0 1 0 1.5h-2.5A.75.75 0 0 1 6 9.75ZM4.992.662a.75.75 0 0 1-.636.848c-.436.063-.783.41-.846.846a.751.751 0 0 1-1.485-.212A2.501 2.501 0 0 1 4.144.025a.75.75 0 0 1 .848.637ZM2.75 4a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0v-1.5A.75.75 0 0 1 2.75 4Zm10.5 0a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0v-1.5a.75.75 0 0 1 .75-.75Z'],
];
const kinds = (r) => KINDS.filter(([k]) => r[k]).map(([, label, d]) => `<i class="kind" role="img" aria-label="${label}" title="${label}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg></i>`).join('');
// Star count shown beside the name in lists; nothing for zero.
const starCount = (v) => (v ? `<span class="rstars" role="img" aria-label="${v} star${v > 1 ? 's' : ''}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Zm0 2.445L6.615 5.5a.75.75 0 0 1-.564.41l-3.097.45 2.24 2.184a.75.75 0 0 1 .216.664l-.528 3.084 2.769-1.456a.75.75 0 0 1 .698 0l2.77 1.456-.53-3.084a.75.75 0 0 1 .216-.664l2.24-2.183-3.096-.45a.75.75 0 0 1-.564-.41L8 2.694Z"/></svg>${v.toLocaleString('en-US')}</span>` : '');
const forkedFrom = (r) => (r.isFork && r.parent ? `<div class="kfrom">forked from ${esc(r.parent)}</div>` : '');

const WD = ['Sundays','Mondays','Tuesdays','Wednesdays','Thursdays','Fridays','Saturdays'];
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
// Keep the current scroll position valid while the content of `el` is being replaced.
const keepScroll = (el) => { el.style.minHeight = scrollY > 0 ? Math.max(0, innerHeight - el.getBoundingClientRect().top) + 'px' : ''; };
// JSON responses kept across in-site page changes (two minutes), so coming back to a view is instant.
const apiCache = new Map();
const api = (u) => {
  const hit = apiCache.get(u);
  if (hit && Date.now() - hit.t < 120000) return hit.p;
  const p = fetch(u).catch(() => { throw 0; }).then((r) => { if (!r.ok) throw r.status; return r.json().catch(() => { throw 502; }); });
  apiCache.set(u, { t: Date.now(), p });
  p.catch(() => apiCache.delete(u));
  return p;
};
// Account icons: redrawn only when the set changes, so switching between accounts leaves them in place.
const drawCrumbs = (el, items, login) => {
  const sig = items.map((x) => x.href).join();
  if (el.dataset.sig !== sig) {
    el.dataset.sig = sig;
    el.innerHTML = items.map((x) => `<a class="ic ${x.org ? 'org' : ''}" href="${esc(x.href)}" title="${esc(x.login)}" aria-label="${esc(x.login)}"><img src="${esc(x.avatarUrl)}" alt=""></a>`).join('');
  }
  el.querySelectorAll('a').forEach((a) => {
    const on = a.title.toLowerCase() === login.toLowerCase();
    a.classList.toggle('on', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// ---- clock: the header time and the sky follow the chosen IANA time zone, or the visitor's own ----
const TZ = (() => {
  // Time is read once at load, then advanced with the monotonic clock (no polling of Date).
  const T0 = Date.now(), P0 = performance.now();
  const now = () => T0 + (performance.now() - P0);
  const local = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } })();
  const fmts = new Map();
  // Minutes east of UTC at instant `ms`, daylight saving included. Throws on an unknown zone.
  const offsetAt = (zone, ms = now()) => {
    if (!zone) return -new Date(ms).getTimezoneOffset();
    let f = fmts.get(zone);
    if (!f) fmts.set(zone, f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }));
    const q = {};
    for (const a of f.formatToParts(ms)) q[a.type] = +a.value;
    return Math.round((Date.UTC(q.year, q.month - 1, q.day, q.hour % 24, q.minute, q.second) - Math.floor(ms / 1000) * 1000) / 60000);
  };
  const clamp = (v) => Math.min(1, Math.max(0, v));
  // Sun elevation as a sine of the hour (sunrise ~6, sunset ~18); daylight and glow are smooth functions of it.
  const phaseOf = (h) => {
    const el = Math.sin(Math.PI * (h - 6) / 12), t = clamp((el + 0.3) / 0.7);
    return { k: t * t * (3 - 2 * t), warm: Math.exp(-Math.pow(el / 0.3, 2)), name: el > 0.45 ? 'Day' : el > -0.3 ? (((h % 24) + 24) % 24 < 12 ? 'Dawn' : 'Dusk') : 'Night' };
  };
  const hourAt = (off, ms = now()) => (((ms / 3600000 + off / 60) % 24) + 24) % 24;
  const utc = (off) => { const a = Math.abs(off); return 'UTC' + (off < 0 ? '−' : '+') + Math.floor(a / 60) + (a % 60 ? ':' + String(a % 60).padStart(2, '0') : ''); };
  const read = () => {
    try { const v = JSON.parse(localStorage.getItem('tz')); if (v && v.z) { offsetAt(v.z); return { z: v.z, n: String(v.n || '') }; } } catch {}
    return null;
  };
  let pick = read(), anim = null, raf = 0;
  const subs = new Set();
  const emit = () => subs.forEach((f) => f());
  const target = () => offsetAt(pick && pick.z);
  // The offset on screen: eased from the previous zone to the new one so digits and sky flow instead of jumping.
  const shown = () => {
    if (!anim) return target();
    const t = clamp((performance.now() - anim.t) / anim.d), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2;
    return anim.from + (target() - anim.from) * e;
  };
  const step = () => {
    if (anim && performance.now() - anim.t >= anim.d) anim = null;
    emit();
    if (anim) raf = requestAnimationFrame(step);
  };
  const apply = (next) => {
    const from = shown();
    pick = next;
    cancelAnimationFrame(raf);
    const gap = Math.abs(target() - from);
    anim = gap && !matchMedia('(prefers-reduced-motion: reduce)').matches ? { from, t: performance.now(), d: Math.min(2000, 900 + gap) } : null;
    step();
  };
  const set = (z, n) => {
    const next = z ? { z, n: n || '' } : null;
    try { if (next) localStorage.setItem('tz', JSON.stringify(next)); else localStorage.removeItem('tz'); } catch {}
    apply(next);
  };
  addEventListener('storage', (e) => { if (e.key === 'tz' || e.key === null) apply(read()); });
  const tick = () => { if (!anim) emit(); setTimeout(tick, 60000 - (now() % 60000) + 20); };
  setTimeout(tick, 60000 - (now() % 60000) + 20);
  return { now, local, offsetAt, phaseOf, hourAt, utc, set, shown, target, get pick() { return pick; }, moving: () => !!anim, on: (f) => { subs.add(f); return () => subs.delete(f); } };
})();
// ---- banner: a halftone dot sky with soft drifting clouds; the cursor leaves a glowing wake ----
const banner = (() => {
  const CELL = 7;
  const THEMES = {
    dark: {
      sky: [[0, [8, 12, 34]], [0.4, [20, 28, 74]], [0.75, [52, 42, 102]], [1, [104, 66, 124]]],
      cloud: [186, 178, 236], warm: [255, 188, 168], shade: [26, 30, 78], rim: [236, 232, 255],
      glow: [196, 208, 255], glowAt: [0.82, 0.2], glowA: 0.2, glowR: 240, star: 1, accent: [255, 196, 226],
    },
    light: {
      sky: [[0, [112, 190, 242]], [0.45, [164, 214, 246]], [0.8, [222, 238, 250]], [1, [252, 244, 236]]],
      cloud: [255, 255, 255], warm: [255, 226, 206], shade: [150, 178, 214], rim: [255, 255, 255],
      glow: [255, 250, 236], glowAt: [0.14, 0.18], glowA: 0.45, glowR: 280, star: 0, accent: [255, 176, 138],
    },
  };
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const smooth = (e0, e1, v) => { const t = clamp((v - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
  const hash = (x, y) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
  const vnoise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi;
    const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
  };
  const fbm = (x, y) => vnoise(x, y) * 0.55 + vnoise(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + vnoise(x * 4.3 + 1, y * 4.3 + 9) * 0.15;
  const sample = (stops, v) => {
    for (let i = 1; i < stops.length; i++) if (v <= stops[i][0]) return mix(stops[i - 1][1], stops[i][1], (v - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
    return stops[stops.length - 1][1];
  };
  // Sky follows the clock above: night -> dawn -> day -> dusk, blended from the two palettes.
  const hourNow = () => TZ.hourAt(TZ.shown());
  const mixAny = (a, b, k) => typeof a === 'number' ? a + (b - a) * k : typeof a === 'boolean' ? (k < 0.5 ? a : b)
    : Array.isArray(a) && Array.isArray(a[0]) ? a.map((st, i) => [st[0], mix(st[1], b[i][1], k)]) : mix(a, b, k);
  const themeNow = () => {
    const { k, warm } = TZ.phaseOf(hourNow()), T = {};
    for (const key of Object.keys(THEMES.dark)) T[key] = mixAny(THEMES.dark[key], THEMES.light[key], k);
    if (warm > 0.01) {
      const tint = [255, 150, 108];
      T.sky = T.sky.map(([p, c]) => [p, mix(c, tint, warm * 0.4 * p)]);
      T.glow = mix(T.glow, tint, warm * 0.7);
    }
    return T;
  };
  // Clock chip in the banner corner; pressing it opens the time zone picker (tzpick.js, loaded on demand).
  const tzChip = (host) => {
    if (!host || host.querySelector('.tz')) return;
    const el = document.createElement('button'); el.type = 'button'; el.className = 'tz'; el.setAttribute('aria-haspopup', 'dialog'); el.setAttribute('aria-expanded', 'false');
    el.innerHTML = '<i class="tz-dot"></i><b></b><span></span><svg viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4"/></svg>';
    host.appendChild(el);
    const [dot, time, info] = el.children;
    const abbr = (zone) => { try { const v = new Intl.DateTimeFormat('en-US', { timeZone: zone || undefined, timeZoneName: 'short' }).formatToParts(TZ.now()).find((p) => p.type === 'timeZoneName').value; return /^(GMT|UTC)/.test(v) ? '' : v; } catch { return ''; } };
    let key = '', head = '', failed = false;
    const paint = () => {
      const p = TZ.pick, off = TZ.shown(), to = TZ.target(), ms = TZ.now(), d = new Date(ms + off * 60000);
      const ph = TZ.phaseOf(TZ.hourAt(off, ms));
      const days = Math.floor((ms + off * 60000) / 864e5) - Math.floor((ms + TZ.offsetAt('', ms) * 60000) / 864e5);
      const hm = d.toISOString().slice(11, 16);
      // The name, abbreviation and UTC label belong to the destination; time, phase and date flow towards it.
      const narrow = innerWidth <= 640, k = (p ? p.z + p.n : '') + to + innerWidth;
      if (k !== key) { key = k; const a = narrow ? '' : abbr(p && p.z); head = [p && p.n, a, TZ.utc(to)].filter(Boolean).join(' · '); }
      const text = failed ? 'Couldn’t load. Try again' : head + ' · ' + ph.name + (p && days ? ' · ' + (days > 0 ? '+' : '−') + Math.abs(days) + 'd' : '');
      if (time.textContent !== hm) time.textContent = hm;
      if (info.textContent !== text) info.textContent = text;
      // On narrow screens the city gives way, so the offset and the phase of day stay readable.
      if (narrow && p && p.n && info.scrollWidth > info.clientWidth) info.textContent = text.slice(p.n.length + 3);
      if (dot.dataset.p !== ph.name) dot.dataset.p = ph.name;
      if (!TZ.moving()) el.setAttribute('aria-label', `${hm} ${head}, ${ph.name}. Change time zone`);
    };
    TZ.on(paint); paint(); new ResizeObserver(paint).observe(el); matchMedia('(max-width: 640px)').addEventListener('change', paint);
    const script = (src) => new Promise((ok, no) => { const t = document.createElement('script'); t.src = src; t.async = false; t.onload = ok; t.onerror = () => { t.remove(); no(); }; document.head.append(t); });
    let loading = null;
    const load = () => loading || (loading = Promise.all([script('/tz-data.js?v=20261224loc1'), script('/tzpick.js?v=20261224loc1')]).catch((e) => { loading = null; throw e; }));
    ['pointerenter', 'focus', 'touchstart'].forEach((t) => el.addEventListener(t, () => load().catch(() => {}), { passive: true }));
    // Fetched while the page is idle, so the first click opens without waiting.
    (window.requestIdleCallback || ((f) => setTimeout(f, 1200)))(() => load().catch(() => {}));
    el.onclick = () => { el.setAttribute('aria-busy', 'true'); load().then(() => { failed = false; paint(); window.tzPicker(el); }, () => { failed = true; paint(); }).finally(() => el.removeAttribute('aria-busy')); };
  };
  const WAKE_R = 5, DECAY = 0.95;

  let raf = 0, stop = () => {};
  return function banner() {
    stop();
    const el = document.querySelector('.banner'), c = $('bn'), ctx = c && c.getContext('2d');
    if (!el || !ctx) return;
    tzChip(el);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, cols = 0, rows = 0, last = 0, dens = new Float32Array(0), wake = new Float32Array(0);
    const fit = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = c.clientWidth; h = c.clientHeight;
      if (!w || !h) return false;
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(w / CELL); rows = Math.ceil(h / CELL);
      dens = new Float32Array(cols * rows); wake = new Float32Array(cols * rows);
      return true;
    };
    const draw = (now) => {
      const t = now / 1000, T = themeNow();
      // Backdrop gradient and a soft sun/moon glow.
      const g = ctx.createLinearGradient(0, 0, 0, h);
      T.sky.forEach(([p, col]) => g.addColorStop(p, rgb(col)));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      const gx = T.glowAt[0] * w, gy = T.glowAt[1] * h, gg = ctx.createRadialGradient(gx, gy, 0, gx, gy, T.glowR);
      gg.addColorStop(0, rgb(T.glow, T.glowA)); gg.addColorStop(1, rgb(T.glow, 0));
      ctx.fillStyle = gg; ctx.fillRect(0, 0, w, h);
      // Cloud density per cell: slow drift, a fine wisp layer on top.
      for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
        const n = fbm(q * 0.04 - t * 0.08, r * 0.085 + 3), wisp = fbm(q * 0.09 - t * 2.6 * 0.09, r * 0.26 + 11);
        dens[r * cols + q] = clamp(smooth(0.4, 0.7, n) * (0.7 + 0.6 * wisp));
      }
      for (let r = 0; r < rows; r++) {
        const vy = r / rows, base = sample(T.sky, vy);
        for (let q = 0; q < cols; q++) {
          const i = r * cols + q, d = dens[i], e = wake[i];
          const below = r + 1 < rows ? dens[i + cols] : d, above = r > 0 ? dens[i - cols] : d;
          const x = q * CELL + CELL / 2, y = r * CELL + CELL / 2, hs = hash(q, r);
          let rad, col, alpha;
          if (d > 0.04) {
            // Cloud: larger, lighter dots; lit rim on top edges, cooler shade underneath.
            let cc = mix(T.cloud, T.warm, vy * 0.55);
            cc = mix(cc, T.rim, clamp((d - below) * 3.5) * 0.6);
            cc = mix(cc, T.shade, clamp((d - above) * 3) * 0.4);
            col = mix(base, cc, 0.5 + 0.5 * d); rad = 0.7 + d * 2.7; alpha = 0.5 + d * 0.5;
          } else {
            col = mix(base, [255, 255, 255], 0.22); rad = 0.55 + hs * 0.5 + (1 - vy) * 0.35; alpha = 0.45;
            if (T.star > 0.02 && hs > 0.982 - (1 - vy) * 0.012) {
              const tw = 0.5 + 0.5 * Math.sin(t * (1 + hs * 3) + hs * 40);
              col = mix(col, [235, 240, 255], T.star); rad += (0.9 + tw * 0.9 - rad) * T.star; alpha += (0.35 + tw * 0.65 - alpha) * T.star;
            }
          }
          if (e > 0.01) { col = mix(col, T.accent, clamp(e) * 0.85); rad += e * 2.2; alpha = Math.min(1, alpha + e * 0.5); }
          ctx.fillStyle = rgb(col, alpha);
          ctx.beginPath(); ctx.arc(x, y, Math.min(rad, CELL / 2 + 0.3), 0, 6.2832); ctx.fill();
        }
      }
      for (let i = 0; i < wake.length; i++) wake[i] *= DECAY;
    };
    const loop = (now) => { raf = requestAnimationFrame(loop); if (now - last < 33) return; last = now; draw(now); };

    // Cursor wake: each step adds energy around the pointer, which swells and tints the nearby dots, then fades.
    let pq = -1, pr = -1;
    const splat = (q, r) => {
      for (let dr = -WAKE_R; dr <= WAKE_R; dr++) for (let dq = -WAKE_R; dq <= WAKE_R; dq++) {
        const qq = q + dq, rr = r + dr;
        if (qq < 0 || rr < 0 || qq >= cols || rr >= rows) continue;
        const k = 1 - Math.hypot(dq, dr) / (WAKE_R + 0.5);
        if (k > 0) wake[rr * cols + qq] = Math.min(1.3, wake[rr * cols + qq] + k * k * 0.4);
      }
    };
    const move = (e) => {
      const b = c.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
      if (x < 0 || y < 0 || x >= b.width || y >= b.height) { pq = pr = -1; return; }
      const q = Math.floor(x / CELL), r = Math.floor(y / CELL);
      if (pq < 0) { pq = q; pr = r; }
      const steps = Math.max(Math.abs(q - pq), Math.abs(r - pr), 1);
      for (let i = 1; i <= steps; i++) splat(Math.round(pq + (q - pq) * i / steps), Math.round(pr + (r - pr) * i / steps));
      pq = q; pr = r;
    };
    const leave = () => { pq = pr = -1; };
    // Without the animation loop the sky still has to follow a newly chosen zone.
    const unsub = still ? TZ.on(() => { if (w) draw(performance.now()); }) : () => {};
    const ro = new ResizeObserver(() => { if (fit()) draw(performance.now()); });
    ro.observe(c);
    if (fit()) draw(performance.now());
    if (!still) { raf = requestAnimationFrame(loop); addEventListener('pointermove', move, { passive: true }); document.addEventListener('pointerleave', leave); }
    stop = () => { unsub(); cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('pointermove', move); document.removeEventListener('pointerleave', leave); };
  };
})();

const ago = (iso) => { const m = (Date.now() - new Date(iso)) / 6e4; return m < 60 ? `${Math.max(1,Math.round(m))}m ago` : m < 1440 ? `${Math.round(m/60)}h ago` : `${Math.round(m/1440)}d ago`; };

// keep the browser / installed-app title bar in step with the theme
const chrome = () => { const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(); };
$('theme').onclick = (e) => {
  const root = document.documentElement, btn = $('theme');
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  const apply = () => {
    root.dataset.theme = next; root.style.colorScheme = next;
    try { localStorage.setItem('theme', next); } catch {}
    banner(); chrome();
  };
  btn.classList.toggle('spin');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || reduce) {
    root.classList.add('fade'); apply(); setTimeout(() => root.classList.remove('fade'), 450); return;
  }
  const r = btn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const rad = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(apply).ready.then(() =>
    root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${rad}px at ${x}px ${y}px)`] },
      { duration: 650, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' }));
};
try { const t = localStorage.getItem('theme'); if (t) { document.documentElement.dataset.theme = t; document.documentElement.style.colorScheme = t; } } catch {}
chrome(); banner();
