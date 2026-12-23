// fx.js — motion and navigation extras shared by every page. Reads the DOM only; the pages' own render code is untouched.
(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MAC = /Mac|iPhone|iPad/.test(navigator.platform || '');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  if (!reduce) root.classList.add('fx');

  // ---- scroll progress bar, back-to-top button, banner parallax ----
  const prog = document.createElement('div');
  prog.id = 'fxprog'; prog.setAttribute('aria-hidden', 'true');
  const top = document.createElement('button');
  top.className = 'totop'; top.type = 'button'; top.setAttribute('aria-label', 'Back to top'); top.textContent = '↑';
  top.onclick = () => scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  document.body.append(prog, top);
  const bn = $('.banner canvas');
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const y = scrollY, max = root.scrollHeight - innerHeight;
    prog.style.setProperty('--p', max > 0 ? Math.min(1, y / max).toFixed(4) : 0);
    top.classList.toggle('show', y > 640);
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  // ---- spotlight that follows the pointer on cards and the search box ----
  addEventListener('pointermove', (e) => {
    const t = e.target.closest && e.target.closest('.card,.search');
    if (!t) return;
    const r = t.getBoundingClientRect();
    t.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    t.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }, { passive: true });

  // ---- switchers: one mark slides from the old choice to the new one ----
  // [bar, chosen item, shape, class of the mark]. A line sits under the item; a box covers it.
  const SWITCHERS = [
    ['.tabs', 'button.on,a.on', 'line', 'ind'],
    ['.th-tabs', 'a.on', 'line', 'ind'],
    ['.seg', 'button[aria-pressed="true"]', 'box', 'thumb'],
    ['.years', 'button[aria-pressed="true"]', 'box', 'yr'],
    ['.crumbs', 'a.ic.on', 'box', 'ring'],
  ];
  const place = (bar) => {
    const [sel, line] = bar._sw, ind = bar._ind, on = $(sel, bar);
    // (not isConnected: a bar removed from the page would move its mark forever)
    if (ind.parentNode !== bar) bar.prepend(ind);
    if (!on) { ind.style.opacity = '0'; bar._on = null; return; }
    // A hidden bar is measured again when it shows, and the mark appears in place.
    if (!on.offsetWidth) { bar._on = null; return; }
    const x = on.offsetLeft, y = line ? on.offsetTop + on.offsetHeight - 1 : on.offsetTop, w = on.offsetWidth, h = line ? 1 : on.offsetHeight;
    const sig = `${x},${y},${w},${h}`;
    if (bar._on === on && bar._sig === sig) return;
    // Only a change of choice slides; resizes, late fonts and counts just follow.
    const changed = bar._on !== on, slide = !reduce && !!bar._on && changed;
    ind.classList.toggle('slide', slide);
    ind.style.opacity = '';
    ind.style.width = w + 'px';
    ind.style.height = h + 'px';
    ind.style.transform = `translate(${x}px,${y}px)`;
    if (!line) ind.style.borderRadius = getComputedStyle(on).borderRadius;
    bar._on = on; bar._sig = sig;
    // Keep the choice visible in a row that scrolls sideways.
    if (changed && bar.scrollWidth > bar.clientWidth + 1) {
      const left = Math.min(x - 16, Math.max(bar.scrollLeft, x + w + 16 - bar.clientWidth));
      bar.scrollTo({ left, behavior: slide ? 'smooth' : 'instant' });
    }
  };
  const setupSwitchers = () => SWITCHERS.forEach(([bar, sel, shape, cls]) => $$(bar + ':not(.fx-sw)').forEach((el) => {
    el.classList.add('fx-sw');
    const ind = document.createElement('i'); ind.className = 'sw-ind ' + cls; ind.setAttribute('aria-hidden', 'true');
    el._sw = [sel, shape === 'line']; el._ind = ind; el.prepend(ind);
    const upd = () => place(el);
    new ResizeObserver(upd).observe(el);
    new MutationObserver(upd).observe(el, { attributes: true, attributeFilter: ['class', 'aria-pressed', 'hidden'], childList: true, subtree: true });
    document.fonts && document.fonts.ready.then(upd);
    upd();
  }));

  // ---- switched content: the old view leaves, the new one arrives ----
  const css = getComputedStyle(root);
  const EASE = css.getPropertyValue('--ease').trim() || 'ease';
  const MOVE = (parseFloat(css.getPropertyValue('--move')) || .3) * 1000;
  let quiet = false;
  // key: what identifies the switcher. els: what changes. render: swaps the content.
  // A second choice made while leaving replaces the first; only the latest is drawn.
  window.swapView = (key, els, render) => {
    if (reduce || !key) return render();
    const pick = () => [].concat(typeof els === 'function' ? els() : els).filter((el) => el && el.offsetParent);
    const my = key._turn = (key._turn || 0) + 1;
    const out = key._out || (key._out = pick().map((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: MOVE / 3, easing: 'ease-in', fill: 'forwards' })));
    Promise.all(out.map((a) => a.finished)).then(() => {
      if (my !== key._turn) return;
      key._out = null;
      // The whole block fades in as one, so its rows skip the scroll reveal.
      quiet = true;
      render();
      out.forEach((a) => a.cancel());
      pick().forEach((el) => el.animate([{ opacity: 0, translate: '0 6px' }, { opacity: 1, translate: '0 0' }], { duration: MOVE, easing: EASE }));
      setTimeout(() => { quiet = false; });
    }).catch(() => { key._out = null; render(); });
  };

  // ---- reveal-on-scroll, count-up, bar growth ----
  const REVEAL = '.stat,.heatcard,.search,section.blk>h2,.two>div,.card,.repo,.item,.empty,.crumbs a.ic,.rhead,.md';
  const fmt = (n, comma) => (comma ? n.toLocaleString() : String(n));
  const countUp = (el) => {
    const m = /^(\d[\d,]*)(\.\d+)?(\s[^\d]*)?$/.exec(el.textContent.trim());
    if (!m || m[2]) return;
    const comma = m[1].includes(','), end = +m[1].replace(/,/g, ''), tail = m[3] || '';
    if (end < 10) return;
    const t0 = performance.now(), dur = Math.min(1100, 500 + Math.log10(end) * 150);
    let last = el.textContent;
    const step = (now) => {
      if (el.textContent !== last) return; // the page re-rendered this node meanwhile
      const k = Math.min(1, (now - t0) / dur), v = Math.round(end * (1 - Math.pow(2, -10 * k)) / (1 - Math.pow(2, -10)));
      last = fmt(k < 1 ? v : end, comma) + tail;
      el.textContent = last;
      if (k < 1) requestAnimationFrame(step);
    };
    el.textContent = fmt(0, comma) + tail;
    last = el.textContent;
    requestAnimationFrame(step);
  };
  const io = reduce ? null : new IntersectionObserver((entries) => {
    let i = 0;
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target, k = el._fx;
      io.unobserve(el);
      if (k === 'rv') {
        el.style.setProperty('--rd', Math.min(i++, 8) * 45 + 'ms');
        el.classList.add('in');
        el.addEventListener('animationend', (ev) => {
          if (ev.target !== el) return;
          el.classList.remove('rv', 'in'); el.style.removeProperty('--rd');
        }, { once: false });
      } else if (k === 'go') el.classList.add('go');
      else if (k === 'num') countUp(el);
    }
  }, { rootMargin: '0px 0px -5% 0px', threshold: 0.05 });
  const seen = new WeakSet(), heatDone = new WeakSet();
  const watch = (el, k) => { if (seen.has(el)) return; seen.add(el); el._fx = k; if (k === 'rv') el.classList.add('rv'); io.observe(el); };
  const scan = () => {
    setupSwitchers();
    if (reduce) return;
    $$(REVEAL).forEach((el) => (quiet ? seen.add(el) : watch(el, 'rv')));
    $$('.bars,.stack').forEach((el) => {
      if (!seen.has(el)) { [...el.children].forEach((c, i) => c.style.setProperty('--i', i)); watch(el, 'go'); }
    });
    $$('.num').forEach((el) => { if (el.textContent.trim()) watch(el, 'num'); });
    const cells = $('#cells'), first = cells && cells.firstElementChild;
    if (first && !heatDone.has(first)) {
      heatDone.add(first);
      [...cells.children].forEach((c, i) => { c.style.animationDelay = (Math.floor(i / 7) * 7 + (i % 7) * 12) + 'ms'; });
    }
  };
  new MutationObserver((ms) => {
    if (ms.some((m) => { const t = m.target.nodeType === 1 ? m.target : m.target.parentElement; return !(t && t.closest('#tip,#cmdk,.num,.tz,#tzp')); })) scan();
  }).observe(document.body, { childList: true, subtree: true });
  scan();

  // ---- command palette (Ctrl/Cmd+K or "/") ----
  const kbtn = document.createElement('button');
  kbtn.className = 'kbtn'; kbtn.type = 'button'; kbtn.setAttribute('aria-label', 'Open command palette');
  kbtn.innerHTML = `Jump <kbd>${MAC ? '⌘' : 'Ctrl'} K</kbd>`;
  const ov = document.createElement('div');
  ov.id = 'cmdk'; ov.setAttribute('aria-hidden', 'true');
  ov.innerHTML = '<div class="cm-panel" role="dialog" aria-modal="true" aria-label="Command palette"><input class="cm-in" placeholder="Jump to a tab, account, repository…" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="cm-list" aria-autocomplete="list"><div class="cm-list" id="cm-list" role="listbox"></div><div class="cm-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></div></div>';
  document.body.append(kbtn, ov);
  const inp = $('.cm-in', ov), list = $('.cm-list', ov);
  let items = [], shown = [], sel = 0, prevFocus = null;

  const collect = () => {
    const out = [];
    $$('#ptabs a[data-p]').forEach((b) => out.push({ g: 'Tabs', t: b.textContent.trim(), h: '', run: () => b.click() }));
    $$('#crumbs a').forEach((a) => out.push({ g: 'Accounts', t: a.getAttribute('title') || a.getAttribute('aria-label') || a.pathname, h: a.pathname === '/' ? 'Profile' : 'Organization', run: () => a.click() }));
    const gh = $('#link');
    if (gh && gh.href && !gh.href.endsWith('#')) out.push({ g: 'Links', t: 'Open on GitHub', h: gh.textContent.trim(), run: () => window.open(gh.href, '_blank', 'noopener') });
    const go = (href) => () => { const a = document.createElement('a'); a.href = href; document.body.append(a); a.click(); a.remove(); };
    const hints = { contribution: 'Other people’s repositories', pr: 'Opened by Lapius7', issue: 'Opened by Lapius7' };
    // The tab row on screen already offers these.
    if (!ROUTES.viewOf(location.pathname)) Object.entries(ROUTES.views).forEach(([k, v]) => out.push({ g: 'Pages', t: v.name, h: hints[k], run: go(v.path) }));
    out.push({ g: 'Actions', t: 'Toggle theme', h: 'Light / dark', run: () => { const b = $('#theme'); b && b.click(); } });
    out.push({ g: 'Actions', t: 'Scroll to top', h: '', run: () => top.click() });
    $$('#rtabs a').forEach((a) => out.push({ g: 'Pages', t: a.firstChild.textContent.trim(), h: 'This repository', run: () => a.click() }));
    $$('#years button').forEach((b) => out.push({ g: 'Heatmap', t: 'Show ' + b.textContent.trim(), h: 'Contributions', run: () => b.click() }));
    $$('#repos a.repo').forEach((a) => {
      const n = $('.rn', a); if (n) out.push({ g: 'Repositories', t: n.firstChild.textContent.trim(), h: ($('.rd', a) || {}).textContent || '', run: () => a.click() });
    });
    return out;
  };
  const score = (it, q) => {
    const t = it.t.toLowerCase();
    if (t === q) return 0;
    if (t.startsWith(q)) return 1;
    const i = t.indexOf(q);
    if (i >= 0) return 2 + i / 100;
    if ((it.h || '').toLowerCase().includes(q)) return 4;
    let p = 0; for (const ch of q) { p = t.indexOf(ch, p); if (p < 0) return -1; p++; }
    return 5;
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const draw = () => {
    const q = inp.value.trim().toLowerCase();
    shown = (q ? items.map((it) => [score(it, q), it]).filter((x) => x[0] >= 0).sort((a, b) => a[0] - b[0]).map((x) => x[1]) : items).slice(0, 40);
    sel = Math.min(sel, Math.max(0, shown.length - 1));
    let g = '';
    list.innerHTML = shown.length ? shown.map((it, i) => {
      const head = it.g !== g ? `<div class="cm-g">${esc(it.g)}</div>` : ''; g = it.g;
      return `${head}<div class="cm-i" role="option" id="cm-${i}" data-i="${i}" aria-selected="${i === sel}"><span class="cm-t">${esc(it.t)}</span><span class="cm-h">${esc((it.h || '').slice(0, 60))}</span></div>`;
    }).join('') : '<div class="cm-e">No matches</div>';
    inp.setAttribute('aria-activedescendant', shown.length ? 'cm-' + sel : '');
  };
  const mark = () => {
    $$('.cm-i', list).forEach((el, i) => el.setAttribute('aria-selected', i === sel));
    inp.setAttribute('aria-activedescendant', 'cm-' + sel);
    const el = $('#cm-' + sel, list); if (el) el.scrollIntoView({ block: 'nearest' });
  };
  const open = () => {
    if (ov.classList.contains('open')) return;
    prevFocus = document.activeElement; items = collect(); inp.value = ''; sel = 0; draw();
    ov.classList.add('open'); ov.setAttribute('aria-hidden', 'false'); inp.focus();
  };
  const close = () => {
    ov.classList.remove('open'); ov.setAttribute('aria-hidden', 'true');
    if (prevFocus && prevFocus.focus) prevFocus.focus();
  };
  const run = (i) => { const it = shown[i]; if (!it) return; close(); setTimeout(it.run, 60); };
  kbtn.onclick = open;
  inp.oninput = () => { sel = 0; draw(); };
  list.onclick = (e) => { const el = e.target.closest('.cm-i'); if (el) run(+el.dataset.i); };
  list.onpointermove = (e) => { const el = e.target.closest('.cm-i'); if (el && +el.dataset.i !== sel) { sel = +el.dataset.i; mark(); } };
  ov.addEventListener('pointerdown', (e) => { if (e.target === ov) close(); });
  addEventListener('keydown', (e) => {
    const isOpen = ov.classList.contains('open');
    if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); isOpen ? close() : open(); return; }
    if (!isOpen) {
      const tag = (e.target.tagName || '').toLowerCase();
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !['input', 'textarea', 'select'].includes(tag) && !e.target.isContentEditable) { e.preventDefault(); open(); }
      return;
    }
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); if (shown.length) { sel = (sel + 1) % shown.length; mark(); } }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (shown.length) { sel = (sel - 1 + shown.length) % shown.length; mark(); } }
    else if (e.key === 'Enter') { e.preventDefault(); run(sel); }
    else if (e.key === 'Tab') e.preventDefault();
  });
})();
