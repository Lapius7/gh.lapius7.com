// router.js — client-side navigation: swaps <main> and the page script instead of reloading.
// Loaded after common.js and the page's inline <script type="text/page">, before fx.js.
(() => {
  const PANE = '(?:overview|work|activity|repos|gists|sourcebin)';
  const kindOf = (p) => {
    if (p === '/' || new RegExp('^/' + PANE + '/?$').test(p)) return 'index';
    if (ROUTES.viewOf(p)) return 'contrib';
    if (/^\/(?:(?:other-)?repos|org\/[^/]+\/repos)\/[^/]+/.test(p)) return 'repo';
    if (/^\/gists\/[0-9a-fA-F]+\/?$/.test(p)) return 'gist';
    if (/^\/(followers|following|stars)\/?$/.test(p)) return 'list';
    if (new RegExp('^/org/[A-Za-z0-9-]+(?:/' + PANE + ')?/?$').test(p)) return 'org';
    return '';
  };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- run page scripts in a private scope so they can be re-executed and torn down ----
  let ctl = null, gen = 0;
  window.SPA_PAGE = null;
  const run = (code) => {
    if (ctl) ctl.abort();
    ctl = new AbortController();
    const my = ++gen, signal = ctl.signal;
    const live = () => my === gen;
    const add = (t, fn, o) => window.addEventListener(t, fn, { ...(typeof o === 'object' && o ? o : { capture: !!o }), signal });
    // Late async work from a page we already left must not touch the new page.
    const $s = (id) => (live() ? document.getElementById(id) : document.createElement('div'));
    const doc = new Proxy(document, {
      get(t, k) {
        if (k === 'body' && !live()) return document.createElement('body');
        const v = t[k];
        return typeof v === 'function' ? v.bind(t) : v;
      },
      set(t, k, v) { if (live()) t[k] = v; return true; },
    });
    new Function('addEventListener', '$', 'document', code)(add, $s, doc);
  };

  // ---- fetching pages ----
  const cache = new Map();
  const getPage = (url) => {
    const hit = cache.get(url);
    if (hit && Date.now() - hit.t < 20000) return hit.p;
    const p = fetch(url, { headers: { Accept: 'text/html' } }).then((r) => {
      if (!r.ok || !(r.headers.get('content-type') || '').includes('text/html')) throw new Error('nav');
      return r.text();
    });
    cache.set(url, { t: Date.now(), p });
    p.catch(() => cache.delete(url));
    return p;
  };

  const syncHead = (doc) => {
    document.title = doc.title;
    doc.head.querySelectorAll('meta[name]:not([name="theme-color"]),meta[property]').forEach((m) => {
      const key = m.hasAttribute('name') ? 'name' : 'property', val = m.getAttribute(key);
      let cur = [...document.head.querySelectorAll('meta')].find((x) => x.getAttribute(key) === val);
      if (!cur) { cur = document.createElement('meta'); cur.setAttribute(key, val); document.head.append(cur); }
      cur.setAttribute('content', m.getAttribute('content') || '');
    });
    document.head.querySelectorAll('style[data-spa]').forEach((s) => s.remove());
    doc.head.querySelectorAll('style').forEach((s) => { const c = s.cloneNode(true); c.dataset.spa = '1'; document.head.append(c); });
  };

  let token = 0;
  // Profile and organization pages share one header, so moving between them rewrites it in place.
  const family = (k) => k === 'index' || k === 'org';
  const dataUrl = (u, doc) => {
    if (kindOf(u.pathname) === 'org') return '/api/org?name=' + encodeURIComponent(u.pathname.split('/')[2]);
    return '/api/stats?period=' + (doc.getElementById('period')?.value || 'today');
  };

  // Back and forward: return to where the reader was, once the page is tall enough again.
  // Reloads keep the browser's own restoring.
  history.scrollRestoration = 'manual';
  addEventListener('pagehide', () => { history.scrollRestoration = 'auto'; });
  addEventListener('pageshow', () => { history.scrollRestoration = 'manual'; });
  const pushState = history.pushState.bind(history);
  history.pushState = (state, title, url) => { history.replaceState({ ...history.state, y: scrollY }, ''); pushState(state, title, url); };
  let restoring = 0;
  const restore = (y) => {
    const my = ++restoring, until = performance.now() + 4000;
    const stop = () => { restoring++; };
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((t) => addEventListener(t, stop, { once: true, passive: true }));
    const step = () => {
      if (my !== restoring) return;
      const max = document.documentElement.scrollHeight - innerHeight;
      if (max >= y || performance.now() > until) scrollTo({ top: y, behavior: 'instant' });
      else requestAnimationFrame(step);
    };
    step();
  };

  const swap = async (url, push, y) => {
    const t = ++token;
    let html;
    try { html = await getPage(url); } catch { location.assign(url); return; }
    if (t !== token) return;
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const main = doc.querySelector('main.wrap');
    if (!main) { location.assign(url); return; }
    const u = new URL(url, location.href);
    const oldCrumbs = document.querySelector('main.wrap #crumbs');
    const shared = !!oldCrumbs && family(kindOf(u.pathname)) && !!main.querySelector('#crumbs');
    if (shared) {
      // Keep the old view on screen until the data is here, so nothing flashes.
      await api(dataUrl(u, doc)).catch(() => {});
      if (t !== token) return;
    }
    if (shared && window.swapView && !reduce) {
      const gone = [...document.querySelectorAll('main.wrap .profile, main.wrap #app > :not(.ptabs)')].filter((el) => el.offsetParent);
      await Promise.all(gone.map((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 100, easing: 'ease-in', fill: 'forwards' }).finished)).catch(() => {});
      if (t !== token) return;
    }
    if (push) history.pushState(null, '', url);
    window.SPA_PAGE = null;
    syncHead(doc);
    document.body.classList.toggle('loading', doc.body.classList.contains('loading'));
    if (doc.getElementById('tip') && !document.getElementById('tip')) document.body.prepend(doc.getElementById('tip').cloneNode(true));
    const cur = document.querySelector('main.wrap'), next = document.importNode(main, true);
    if (shared) {
      next.querySelector('#crumbs').replaceWith(oldCrumbs);
      // Between organizations the tab row is the same one, so it stays too.
      const oldTabs = cur.querySelector('#ptabs'), newTabs = next.querySelector('#ptabs');
      if (oldTabs && newTabs && oldTabs.getAttribute('aria-label') === newTabs.getAttribute('aria-label')) newTabs.replaceWith(oldTabs);
      next.querySelectorAll('.profile > *, .ptabs, .tabs').forEach((el) => { el.dataset.h = '1'; });
      next.style.minHeight = cur.offsetHeight + 'px';
    } else if (!reduce) next.classList.add('spa-in');
    cur.replaceWith(next);
    if (!shared) scrollTo({ top: 0, behavior: 'instant' });
    document.querySelector('#cmdk.open')?.dispatchEvent(new PointerEvent('pointerdown'));
    doc.querySelectorAll('script:not([src])').forEach((s) => { if (s.type === 'text/page') run(s.textContent); });
    if (y != null) restore(y);
    else if (shared) setTimeout(() => { next.style.minHeight = ''; }, 600);
  };

  const internal = (a) => {
    if (!a || !a.href || a.target === '_blank' || a.hasAttribute('download')) return null;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || !kindOf(u.pathname)) return null;
    return u;
  };
  const same = (u) => u.pathname === location.pathname && u.search === location.search;

  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const u = internal(e.target.closest && e.target.closest('a[href]'));
    if (!u || (same(u) && u.hash)) return;
    e.preventDefault();
    if (same(u)) return;
    const pg = window.SPA_PAGE;
    restoring++;
    if (pg && pg.owns(u.pathname)) { token++; pg.nav(u.pathname + u.search + u.hash); return; }
    // Mark the chosen account right away; its data may still be on the way.
    const crumb = e.target.closest('#crumbs a');
    if (crumb) crumb.parentNode.querySelectorAll('a').forEach((a) => a.classList.toggle('on', a === crumb));
    swap(u.href, true);
  });

  // Warm the next page while the pointer is over a link.
  const warm = (e) => {
    const u = internal(e.target.closest && e.target.closest('a[href]'));
    if (u && !same(u) && !(window.SPA_PAGE && window.SPA_PAGE.owns(u.pathname))) getPage(u.href).catch(() => {});
  };
  document.addEventListener('pointerover', warm, { passive: true });
  document.addEventListener('touchstart', warm, { passive: true });

  // Registered before the page's own popstate handlers, so a page that can't handle the URL is replaced first.
  addEventListener('popstate', (e) => {
    const pg = window.SPA_PAGE, y = e.state?.y;
    // The page on screen handles this URL itself, so a swap still loading for another URL must be dropped.
    if (pg && pg.owns(location.pathname)) { token++; if (y != null) restore(y); return; }
    e.stopImmediatePropagation();
    swap(location.href, false, y);
  });

  // ---- boot: run the initial page script through the same sandbox ----
  document.head.querySelectorAll('style').forEach((s) => { s.dataset.spa = '1'; });
  document.querySelectorAll('script[type="text/page"]').forEach((s) => run(s.textContent));
})();
